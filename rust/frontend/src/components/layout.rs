use leptos::prelude::*;
use leptos_router::{components::A, hooks::use_location};

use super::icons::Icon;
use crate::{api::use_auth, state, sync::{use_sync, SyncStatus}};

const NAV: [(&str, &str, &str); 8] = [
    ("/", "Today", "home"),
    ("/yoga", "Yoga", "yoga"),
    ("/routine", "Routine", "calendar"),
    ("/explore", "Explore", "search"),
    ("/workout", "Workout", "dumbbell"),
    ("/coach", "Coach", "bot"),
    ("/progress", "Progress", "activity"),
    ("/profile", "Profile", "user"),
];

fn title_for(path: &str) -> &'static str {
    NAV.iter().find(|(p, _, _)| *p == path).map(|(_, t, _)| *t).unwrap_or("Chinnu")
}

#[component]
pub fn Shell(children: Children) -> impl IntoView {
    let location = use_location();
    let auth = use_auth();
    let store = state::use_store();
    let initial = move || {
        store.0.with(|d| d.profile.as_ref().and_then(|p| p.name.chars().next()).map(|c| c.to_uppercase().to_string()).unwrap_or("Y".into()))
    };
    let sync = use_sync();
    let synced = move || auth.signed_in();
    let label = move || match sync.status.get() {
        SyncStatus::Syncing => " Saving to cloud…",
        SyncStatus::Synced => " Saved to cloud",
        SyncStatus::Offline => " Offline, will retry",
        SyncStatus::Off => if auth.signed_in() { " Signed in" } else { " On this device" },
    };

    view! {
        <div class="app">
            <aside class="sidebar">
                <div class="brand">
                    <div class="brand-mark"><Icon name="heart" size=26/></div>
                    <div class="brand-text"><strong>"CHINNU"</strong><span>"HEALTH + MOVEMENT"</span></div>
                </div>
                <nav class="nav">
                    {NAV.iter().map(|(href, label, icon)| {
                        let href = *href;
                        let active = move || location.pathname.get() == href;
                        view! {
                            <A href=href attr:class=move || if active() { "nav-item active" } else { "nav-item" }>
                                <Icon name=*icon/>
                                <span>{*label}</span>
                                {(*label == "Coach").then(|| view! { <i class="dot"></i> })}
                            </A>
                        }
                    }).collect_view()}
                </nav>
                <div class="side-card">
                    <div class="side-card-icon"><Icon name="sparkle"/></div>
                    <h4>"Your day, in one place"</h4>
                    <p>"Food, movement, recovery, and a coach that remembers the context."</p>
                    <A href="/" attr:class="link">"See today " <Icon name="check" size=14/></A>
                </div>
                <div class="side-foot">
                    {move || if synced() {
                        view! { <span><Icon name="cloud" size=16/>{label}</span> }.into_any()
                    } else {
                        view! { <span><Icon name="cloud-off" size=16/>" On this device"</span> }.into_any()
                    }}
                </div>
            </aside>
            <main class="main">
                <header class="topbar">
                    <div class="crumb">
                        <strong>{move || title_for(&location.pathname.get()).to_uppercase()}</strong>
                        <span class="sep">"·"</span>
                        <span>{state::short_date()}</span>
                    </div>
                    <div class="top-actions">
                        <span class="sync-icon" title=move || if synced() { label().trim() } else { "Data stays on this device" }>
                            {move || if synced() { view! { <Icon name="cloud"/> }.into_any() } else { view! { <Icon name="cloud-off"/> }.into_any() }}
                        </span>
                        <A href="/profile" attr:class="avatar">{initial}</A>
                    </div>
                </header>
                <div class="content">{children()}</div>
            </main>
            <nav class="bottom-nav">
                {NAV.iter().filter(|(_, l, _)| ["Today", "Explore", "Workout", "Coach", "Profile"].contains(l)).map(|(href, label, icon)| {
                    let href = *href;
                    view! {
                        <A href=href attr:class=move || if location.pathname.get() == href { "bn-item active" } else { "bn-item" }>
                            <Icon name=*icon/><span>{*label}</span>
                        </A>
                    }
                }).collect_view()}
            </nav>
        </div>
    }
}

/// A modal dialog shell.
#[component]
pub fn Modal(#[prop(into)] title: String, on_close: Callback<()>, children: Children) -> impl IntoView {
    view! {
        <div class="modal-backdrop" on:click=move |_| on_close.run(())>
            <div class="modal" role="dialog" aria-modal="true" on:click=|ev| ev.stop_propagation()>
                <div class="modal-head">
                    <h3>{title}</h3>
                    <button class="icon-btn" aria-label="Close" on:click=move |_| on_close.run(())><Icon name="x"/></button>
                </div>
                {children()}
            </div>
        </div>
    }
}
