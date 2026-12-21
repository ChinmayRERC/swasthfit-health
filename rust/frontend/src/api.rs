//! Calls to our own server (/api/*) and to Supabase Auth.
//!
//! Sign-in stays put across browser restarts: the Supabase session (access +
//! refresh token) is kept in localStorage, refreshed in the background before it
//! expires, shared between tabs, and only dropped when Supabase itself says the
//! refresh token is no longer valid (never on a network hiccup).

use std::cell::Cell;

use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use gloo_net::http::{Request, Response};
use gloo_storage::{LocalStorage, Storage};
use leptos::prelude::*;
use serde::{de::DeserializeOwned, Deserialize, Serialize};
use sha2::{Digest, Sha256};
use shared::{ErrorBody, PublicConfig};

const SESSION_KEY: &str = "chinnu.session.v1";
const CONFIG_KEY: &str = "chinnu.config.v1";
const PKCE_KEY: &str = "chinnu.pkce.v1";
/// Refresh when less than this many seconds of the access token are left.
const REFRESH_MARGIN: f64 = 300.0;

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct Session {
    pub access_token: String,
    pub refresh_token: String,
    /// Unix seconds.
    pub expires_at: f64,
    pub email: Option<String>,
    /// Supabase user id (JWT `sub`).
    #[serde(default)]
    pub user_id: Option<String>,
}

#[derive(Clone, Copy)]
pub struct Auth {
    pub config: RwSignal<Option<PublicConfig>>,
    /// From /api/health: is an NVIDIA key configured on the server?
    pub ai: RwSignal<Option<bool>>,
    pub session: RwSignal<Option<Session>>,
    /// Sign-in error to show on the Profile page (e.g. Google was cancelled).
    pub notice: RwSignal<Option<String>>,
}

impl Auth {
    pub fn signed_in(&self) -> bool {
        self.session.with(|s| s.is_some())
    }

    pub fn user_id(&self) -> Option<String> {
        self.session.with(|s| s.as_ref().and_then(|s| s.user_id.clone()))
    }

    pub fn signin_available(&self) -> bool {
        self.config.with(|c| c.as_ref().is_some_and(|c| c.supabase_url.is_some() && c.supabase_anon_key.is_some()))
    }
}

thread_local! {
    static REFRESHING: Cell<bool> = const { Cell::new(false) };
}

pub fn provide_auth() -> Auth {
    let mut stored: Option<Session> = LocalStorage::get(SESSION_KEY).ok();
    if let Some(s) = stored.as_mut() {
        if s.user_id.is_none() {
            s.user_id = jwt_sub(&s.access_token);
        }
    }
    let auth = Auth {
        config: RwSignal::new(LocalStorage::get(CONFIG_KEY).ok()),
        ai: RwSignal::new(None),
        session: RwSignal::new(stored),
        notice: RwSignal::new(None),
    };
    Effect::new(move |_| match auth.session.get() {
        Some(s) => {
            let _ = LocalStorage::set(SESSION_KEY, s);
        }
        None => LocalStorage::delete(SESSION_KEY),
    });

    // Another tab refreshed the token or signed in/out: follow it, so two tabs
    // never race to use the same (rotated) refresh token.
    let handle = window_event_listener(leptos::ev::storage, move |ev| {
        if ev.key().as_deref() == Some(SESSION_KEY) {
            let s: Option<Session> = LocalStorage::get(SESSION_KEY).ok();
            if auth.session.get_untracked() != s {
                auth.session.set(s);
            }
        }
    });
    std::mem::forget(handle);

    // Tokens from the magic link come back in the URL fragment.
    let from_hash = session_from_hash(auth);
    let code = take_query_param("code");
    if let Some(err) = take_query_param("error_description").or_else(|| take_query_param("error")) {
        auth.notice.set(Some(format!("Sign-in didn't finish: {err}")));
    }

    leptos::task::spawn_local(async move {
        if let Ok(cfg) = get_json::<PublicConfig>("/api/config", None).await {
            let _ = LocalStorage::set(CONFIG_KEY, &cfg);
            auth.config.set(Some(cfg));
        }
        if let Some(code) = code {
            if let Err(e) = exchange_code(auth, &code).await {
                auth.notice.set(Some(e));
            }
        }
        if from_hash {
            fill_email(auth).await;
        }
        // Coming back after hours or days: refresh now rather than on first use.
        if auth.signed_in() {
            let _ = access_token(auth).await;
        }
        if let Ok(h) = get_json::<shared::HealthResponse>("/api/health", None).await {
            auth.ai.set(Some(h.ai));
        }
    });

    // Keep the access token fresh while the app is open.
    let _ = set_interval_with_handle(
        move || {
            if auth.signed_in() {
                leptos::task::spawn_local(async move {
                    let _ = access_token(auth).await;
                });
            }
        },
        std::time::Duration::from_secs(60),
    );

    provide_context(auth);
    auth
}

pub const SIGNIN_OFF: &str = "Sign-in isn't set up on this server yet. Put your real SUPABASE_URL and SUPABASE_ANON_KEY in .env and restart the server.";
pub const AI_OFF: &str = "AI isn't set up on this server yet. Put an NVIDIA_API_KEY in .env and restart the server.";

/// Token for an AI call, with a clear reason when the server or user isn't ready.
pub async fn ai_token(auth: Auth) -> Result<String, String> {
    if auth.ai.get_untracked() == Some(false) {
        return Err(AI_OFF.into());
    }
    if !auth.config.with_untracked(|c| c.as_ref().is_some_and(|c| c.supabase_url.is_some())) {
        return Err(SIGNIN_OFF.into());
    }
    access_token(auth).await
}

pub fn use_auth() -> Auth {
    expect_context::<Auth>()
}

fn now_secs() -> f64 {
    js_sys::Date::now() / 1000.0
}

/// The `sub` claim of a JWT, read without verifying (the server verifies).
fn jwt_sub(token: &str) -> Option<String> {
    let payload = token.split('.').nth(1)?;
    let bytes = URL_SAFE_NO_PAD.decode(payload.trim_end_matches('=')).ok()?;
    let v: serde_json::Value = serde_json::from_slice(&bytes).ok()?;
    v["sub"].as_str().map(String::from)
}

fn clean_url() {
    if let Some(w) = web_sys::window() {
        let path = w.location().pathname().unwrap_or_else(|_| "/".into());
        let _ = w.history().and_then(|h| h.replace_state_with_url(&wasm_bindgen::JsValue::NULL, "", Some(&path)));
    }
}

fn take_query_param(name: &str) -> Option<String> {
    let window = web_sys::window()?;
    let search = window.location().search().ok()?;
    let params = web_sys::UrlSearchParams::new_with_str(&search).ok()?;
    let v = params.get(name)?;
    clean_url();
    Some(v)
}

fn session_from_hash(auth: Auth) -> bool {
    let Some(window) = web_sys::window() else { return false };
    let Ok(hash) = window.location().hash() else { return false };
    let Ok(params) = web_sys::UrlSearchParams::new_with_str(hash.trim_start_matches('#')) else { return false };
    if let Some(err) = params.get("error_description") {
        clean_url();
        auth.notice.set(Some(format!("Sign-in didn't finish: {err}")));
        return false;
    }
    let Some(access) = params.get("access_token") else { return false };
    let refresh = params.get("refresh_token").unwrap_or_default();
    let expires_in: f64 = params.get("expires_in").and_then(|v| v.parse().ok()).unwrap_or(3600.0);
    // Remove tokens from the address bar and history.
    clean_url();
    let user_id = jwt_sub(&access);
    auth.session.set(Some(Session { access_token: access, refresh_token: refresh, expires_at: now_secs() + expires_in, email: None, user_id }));
    true
}

pub async fn error_message(res: Response) -> String {
    res.json::<ErrorBody>().await.map(|e| e.error).unwrap_or_else(|_| format!("Request failed ({})", res.status()))
}

pub async fn get_json<T: DeserializeOwned>(url: &str, token: Option<&str>) -> Result<T, String> {
    let mut req = Request::get(url);
    if let Some(t) = token {
        req = req.header("Authorization", &format!("Bearer {t}"));
    }
    let res = req.send().await.map_err(|_| "Network error".to_string())?;
    if !res.ok() {
        return Err(error_message(res).await);
    }
    res.json().await.map_err(|_| "Unexpected response".to_string())
}

async fn send<B: Serialize>(method: &str, url: &str, body: &B, token: Option<&str>) -> Result<Response, String> {
    let builder = match method {
        "PUT" => Request::put(url),
        _ => Request::post(url),
    };
    let builder = match token {
        Some(t) => builder.header("Authorization", &format!("Bearer {t}")),
        None => builder,
    };
    let res = builder.json(body).map_err(|_| "Bad request".to_string())?.send().await.map_err(|_| "Network error".to_string())?;
    if !res.ok() {
        return Err(error_message(res).await);
    }
    Ok(res)
}

pub async fn post_json<B: Serialize, T: DeserializeOwned>(url: &str, body: &B, token: Option<&str>) -> Result<T, String> {
    send("POST", url, body, token).await?.json().await.map_err(|_| "Unexpected response".to_string())
}

pub async fn put_json<B: Serialize>(url: &str, body: &B, token: Option<&str>) -> Result<(), String> {
    send("PUT", url, body, token).await.map(|_| ())
}

/// Supabase URL and anon key, fetching them from our server if not loaded yet.
async fn supabase(auth: Auth) -> Result<(String, String), String> {
    if auth.config.with_untracked(|c| c.is_none()) {
        if let Ok(cfg) = get_json::<PublicConfig>("/api/config", None).await {
            let _ = LocalStorage::set(CONFIG_KEY, &cfg);
            auth.config.set(Some(cfg));
        }
    }
    let cfg = auth.config.get_untracked().ok_or(SIGNIN_OFF)?;
    match (cfg.supabase_url, cfg.supabase_anon_key) {
        (Some(u), Some(k)) => Ok((u, k)),
        _ => Err(SIGNIN_OFF.into()),
    }
}

#[derive(Deserialize)]
struct TokenUser {
    id: Option<String>,
    email: Option<String>,
}

#[derive(Deserialize)]
struct TokenRes {
    access_token: String,
    refresh_token: String,
    expires_in: f64,
    user: Option<TokenUser>,
}

impl TokenRes {
    fn into_session(self, previous_email: Option<String>) -> Session {
        let user_id = self.user.as_ref().and_then(|u| u.id.clone()).or_else(|| jwt_sub(&self.access_token));
        let email = self.user.and_then(|u| u.email).or(previous_email);
        Session { access_token: self.access_token, refresh_token: self.refresh_token, expires_at: now_secs() + self.expires_in, email, user_id }
    }
}

/// A fresh access token, refreshing it with Supabase if it is about to expire.
pub async fn access_token(auth: Auth) -> Result<String, String> {
    // Only one refresh at a time (refresh tokens are single-use).
    while REFRESHING.with(Cell::get) {
        gloo_timers::future::TimeoutFuture::new(100).await;
    }
    // Another tab may have refreshed already: localStorage is the source of truth.
    let latest: Option<Session> = LocalStorage::get(SESSION_KEY).ok();
    if latest.is_some() && latest != auth.session.get_untracked() {
        auth.session.set(latest);
    }
    let session = auth.session.get_untracked().ok_or("Sign in on the Profile page to use this")?;
    if session.expires_at - now_secs() > REFRESH_MARGIN {
        return Ok(session.access_token);
    }
    REFRESHING.with(|r| r.set(true));
    let out = refresh(auth, session).await;
    REFRESHING.with(|r| r.set(false));
    out
}

async fn refresh(auth: Auth, session: Session) -> Result<String, String> {
    let (url, anon) = supabase(auth).await?;
    let res = Request::post(&format!("{url}/auth/v1/token?grant_type=refresh_token"))
        .header("apikey", &anon)
        .json(&serde_json::json!({"refresh_token": session.refresh_token}))
        .map_err(|_| "Bad request")?
        .send()
        .await
        .map_err(|_| "Network error, you're still signed in. Try again in a moment.")?;
    let status = res.status();
    if status == 400 || status == 401 || status == 403 {
        // The refresh token was revoked or expired: the session is really over.
        auth.session.set(None);
        return Err("Your session ended. Please sign in again.".into());
    }
    if !res.ok() {
        return Err("Couldn't reach Supabase, you're still signed in. Try again in a moment.".into());
    }
    let t: TokenRes = res.json().await.map_err(|_| "Unexpected response")?;
    let new = t.into_session(session.email);
    let token = new.access_token.clone();
    auth.session.set(Some(new));
    Ok(token)
}

/// Looks up the signed-in user's email (magic-link tokens don't carry it).
async fn fill_email(auth: Auth) {
    let (Ok((url, anon)), Some(s)) = (supabase(auth).await, auth.session.get_untracked()) else { return };
    let Ok(res) = Request::get(&format!("{url}/auth/v1/user")).header("apikey", &anon).header("Authorization", &format!("Bearer {}", s.access_token)).send().await
    else {
        return;
    };
    if let Ok(u) = res.json::<TokenUser>().await {
        auth.session.update(|s| {
            if let Some(s) = s {
                s.email = u.email;
                if u.id.is_some() {
                    s.user_id = u.id;
                }
            }
        });
    }
}

fn origin() -> String {
    web_sys::window().and_then(|w| w.location().origin().ok()).unwrap_or_default()
}

pub async fn send_magic_link(auth: Auth, email: &str) -> Result<(), String> {
    let (url, anon) = supabase(auth).await?;
    let redirect = js_sys::encode_uri_component(&format!("{}/profile", origin()));
    let res = Request::post(&format!("{url}/auth/v1/otp?redirect_to={redirect}"))
        .header("apikey", &anon)
        .json(&serde_json::json!({"email": email, "create_user": true}))
        .map_err(|_| "Bad request")?
        .send()
        .await
        .map_err(|_| "Couldn't reach Supabase. Check SUPABASE_URL in .env and your internet connection.")?;
    if res.ok() {
        Ok(())
    } else {
        Err("Couldn't send the link. Check the address and try again.".into())
    }
}

fn random_verifier() -> Result<String, String> {
    let mut bytes = [0u8; 32];
    web_sys::window()
        .and_then(|w| w.crypto().ok())
        .and_then(|c| c.get_random_values_with_u8_array(&mut bytes).ok())
        .ok_or("This browser can't generate a secure random value")?;
    Ok(URL_SAFE_NO_PAD.encode(bytes))
}

/// Sends the browser to Google through Supabase (OAuth with PKCE). Google
/// returns to /profile?code=..., which `provide_auth` exchanges for a session.
pub async fn sign_in_with_google(auth: Auth) -> Result<(), String> {
    let (url, _) = supabase(auth).await?;
    let verifier = random_verifier()?;
    let challenge = URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes()));
    LocalStorage::set(PKCE_KEY, &verifier).map_err(|_| "Couldn't save sign-in state in this browser")?;
    let redirect = js_sys::encode_uri_component(&format!("{}/profile", origin()));
    let target = format!("{url}/auth/v1/authorize?provider=google&redirect_to={redirect}&code_challenge={challenge}&code_challenge_method=s256");
    web_sys::window().ok_or("No window")?.location().set_href(&target).map_err(|_| "Couldn't open Google sign-in".to_string())
}

async fn exchange_code(auth: Auth, code: &str) -> Result<(), String> {
    let verifier: String = LocalStorage::get(PKCE_KEY).map_err(|_| "Sign-in expired. Press Continue with Google again.".to_string())?;
    LocalStorage::delete(PKCE_KEY);
    let (url, anon) = supabase(auth).await?;
    let res = Request::post(&format!("{url}/auth/v1/token?grant_type=pkce"))
        .header("apikey", &anon)
        .json(&serde_json::json!({"auth_code": code, "code_verifier": verifier}))
        .map_err(|_| "Bad request")?
        .send()
        .await
        .map_err(|_| "Couldn't reach Supabase to finish sign-in.")?;
    if !res.ok() {
        return Err("Google sign-in didn't finish. Please try again.".into());
    }
    let t: TokenRes = res.json().await.map_err(|_| "Unexpected response")?;
    auth.session.set(Some(t.into_session(None)));
    Ok(())
}

/// Revokes the refresh token with Supabase and forgets the session here.
pub async fn sign_out(auth: Auth) {
    if let (Ok((url, anon)), Some(s)) = (supabase(auth).await, auth.session.get_untracked()) {
        let _ = Request::post(&format!("{url}/auth/v1/logout"))
            .header("apikey", &anon)
            .header("Authorization", &format!("Bearer {}", s.access_token))
            .send()
            .await;
    }
    auth.session.set(None);
}
