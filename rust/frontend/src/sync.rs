//! Automatic cloud sync. When signed in, every change is saved to the user's
//! row in Supabase (`health_state`, protected by row-level security) a moment
//! after it happens, and the cloud copy is loaded when the app opens or comes
//! back to the foreground. localStorage stays as the offline cache, so the app
//! still works without a connection and catches up later.

use std::cell::RefCell;

use gloo_storage::{LocalStorage, Storage};
use gloo_timers::callback::Timeout;
use leptos::{prelude::*, task::spawn_local};
use serde::{Deserialize, Serialize};

use crate::{
    api::{self, Auth},
    state::{AppData, Store},
};

const META_KEY: &str = "chinnu.sync.v1";
const BACKUP_KEY: &str = "chinnu.state.backup.v1";
const PUSH_DELAY_MS: u32 = 1500;

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
struct Meta {
    /// Account the local data belongs to.
    owner: Option<String>,
    /// Hash of the data last confirmed equal to the cloud copy.
    synced_hash: u64,
    /// Local data changed since the last successful sync.
    dirty: bool,
    /// When the local data last changed (ms since epoch).
    changed_ms: f64,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum SyncStatus {
    Off,
    Syncing,
    Synced,
    Offline,
}

#[derive(Clone, Copy)]
pub struct Sync {
    pub status: RwSignal<SyncStatus>,
    pub last_error: RwSignal<Option<String>>,
    store: Store,
    auth: Auth,
}

thread_local! {
    static PENDING: RefCell<Option<Timeout>> = const { RefCell::new(None) };
}

fn meta() -> Meta {
    LocalStorage::get(META_KEY).unwrap_or_default()
}

fn save_meta(m: &Meta) {
    let _ = LocalStorage::set(META_KEY, m);
}

/// FNV-1a over the JSON form; BTreeMaps keep it stable.
fn hash(data: &AppData) -> u64 {
    let json = serde_json::to_string(data).unwrap_or_default();
    json.bytes().fold(0xcbf29ce484222325u64, |h, b| (h ^ b as u64).wrapping_mul(0x100000001b3))
}

fn has_content(d: &AppData) -> bool {
    d.profile.is_some() || !d.meals.is_empty() || !d.workouts.is_empty() || !d.weights.is_empty() || !d.water.is_empty() || !d.chat.is_empty()
}

pub fn provide_sync(store: Store, auth: Auth) -> Sync {
    let sync = Sync { status: RwSignal::new(SyncStatus::Off), last_error: RwSignal::new(None), store, auth };

    // Any local change: note it and schedule an upload.
    Effect::new(move |_| {
        let h = store.0.with(hash);
        let mut m = meta();
        if h != m.synced_hash {
            m.dirty = true;
            m.changed_ms = js_sys::Date::now();
            save_meta(&m);
            if auth.signed_in() {
                sync.schedule_push();
            }
        }
    });

    // Signed in (now, or already when the app opened): pull/merge with the cloud.
    Effect::new(move |prev: Option<Option<String>>| {
        let uid = auth.user_id();
        if uid.is_some() && prev.as_ref() != Some(&uid) {
            spawn_local(async move { sync.reconcile().await });
        }
        if uid.is_none() {
            sync.status.set(SyncStatus::Off);
        }
        uid
    });

    // Back in the foreground: pick up changes made on another device.
    let handle = window_event_listener(leptos::ev::visibilitychange, move |_| {
        let visible = web_sys::window().and_then(|w| w.document()).map(|d| d.visibility_state() == web_sys::VisibilityState::Visible).unwrap_or(false);
        if visible && auth.signed_in() {
            spawn_local(async move { sync.reconcile().await });
        }
    });
    std::mem::forget(handle);

    provide_context(sync);
    sync
}

pub fn use_sync() -> Sync {
    expect_context::<Sync>()
}

impl Sync {
    fn schedule_push(self) {
        let t = Timeout::new(PUSH_DELAY_MS, move || spawn_local(async move { self.push().await }));
        // Dropping the old Timeout cancels it (debounce).
        PENDING.with(|p| *p.borrow_mut() = Some(t));
    }

    fn fail(self, e: String) {
        self.status.set(SyncStatus::Offline);
        self.last_error.set(Some(e));
    }

    /// Uploads the current local data.
    pub async fn push(self) {
        let Some(uid) = self.auth.user_id() else { return };
        let mut m = meta();
        if m.owner.as_ref().is_some_and(|o| *o != uid) {
            // Local data belongs to a different account: never upload it here.
            return;
        }
        self.status.set(SyncStatus::Syncing);
        let data = self.store.0.get_untracked();
        let h = hash(&data);
        let token = match api::access_token(self.auth).await {
            Ok(t) => t,
            Err(e) => return self.fail(e),
        };
        if let Err(e) = api::put_json("/api/state", &data, Some(&token)).await {
            return self.fail(e);
        }
        m = meta();
        m.owner = Some(uid);
        m.synced_hash = h;
        m.dirty = self.store.0.with_untracked(hash) != h;
        save_meta(&m);
        self.last_error.set(None);
        self.status.set(SyncStatus::Synced);
    }

    /// Compares local and cloud copies and keeps the right one.
    pub async fn reconcile(self) {
        let Some(uid) = self.auth.user_id() else { return };
        self.status.set(SyncStatus::Syncing);
        let token = match api::access_token(self.auth).await {
            Ok(t) => t,
            Err(e) => return self.fail(e),
        };
        let row: serde_json::Value = match api::get_json("/api/state", Some(&token)).await {
            Ok(v) => v,
            Err(e) => return self.fail(e),
        };
        let m = meta();
        let same_owner = m.owner.as_deref() == Some(uid.as_str());
        let never_synced = m.owner.is_none();
        let cloud: Option<AppData> = serde_json::from_value(row["state"].clone()).ok();
        let cloud_ms = row["updated_at"].as_str().map(js_sys::Date::parse).filter(|v| v.is_finite()).unwrap_or(0.0);

        let Some(cloud) = cloud else {
            // Nothing in the cloud yet: upload what this device has, unless it
            // belongs to someone else.
            if !same_owner && !never_synced {
                self.apply(AppData::default(), &uid);
                return self.status.set(SyncStatus::Synced);
            }
            return self.push().await;
        };

        let local_newer = same_owner && m.dirty && m.changed_ms > cloud_ms;
        let first_link = never_synced && self.store.0.with_untracked(has_content) && !has_content(&cloud);
        if local_newer || first_link {
            self.push().await;
        } else {
            if never_synced && self.store.0.with_untracked(has_content) {
                // Keep a copy of what this device had before the cloud copy replaces it.
                let _ = LocalStorage::set(BACKUP_KEY, self.store.0.get_untracked());
            }
            self.apply(cloud, &uid);
            self.last_error.set(None);
            self.status.set(SyncStatus::Synced);
        }
    }

    fn apply(self, data: AppData, uid: &str) {
        save_meta(&Meta { owner: Some(uid.to_string()), synced_hash: hash(&data), dirty: false, changed_ms: js_sys::Date::now() });
        if self.store.0.with_untracked(|d| *d != data) {
            self.store.0.set(data);
        }
    }

    /// Uploads pending changes, signs out, and clears this device.
    pub async fn sign_out(self) -> Result<(), String> {
        if meta().dirty {
            self.push().await;
            if meta().dirty {
                return Err("Couldn't save your latest changes to the cloud. Check your connection and try again.".into());
            }
        }
        api::sign_out(self.auth).await;
        LocalStorage::delete(META_KEY);
        LocalStorage::delete(BACKUP_KEY);
        save_meta(&Meta { synced_hash: hash(&AppData::default()), ..Default::default() });
        self.store.0.set(AppData::default());
        Ok(())
    }

    /// Forget sync state after the account and its data were deleted.
    pub fn reset(self) {
        LocalStorage::delete(BACKUP_KEY);
        save_meta(&Meta { synced_hash: hash(&AppData::default()), ..Default::default() });
    }
}
