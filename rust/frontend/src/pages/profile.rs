use leptos::{prelude::*, task::spawn_local};
use shared::DeleteRequest;

use crate::{
    api::{self, use_auth},
    components::icons::Icon,
    library::EQUIPMENT,
    state::{use_store, AppData, Profile},
    sync::{use_sync, SyncStatus},
};

#[component]
pub fn ProfilePage() -> impl IntoView {
    let store = use_store();
    let auth = use_auth();
    let sync = use_sync();
    let form = RwSignal::new(store.0.with_untracked(|d| d.profile.clone().unwrap_or_default()));
    let saved = RwSignal::new(false);
    let email = RwSignal::new(String::new());
    let msg = RwSignal::new(String::new());
    let confirm = RwSignal::new(String::new());

    let save = move |_| {
        let mut p = form.get_untracked();
        p.name = p.name.trim().chars().take(40).collect();
        p.age = p.age.clamp(13, 100);
        p.height_cm = p.height_cm.clamp(100.0, 250.0);
        p.weight_kg = p.weight_kg.clamp(25.0, 300.0);
        form.set(p.clone());
        store.0.update(|d| d.profile = Some(p));
        saved.set(true);
    };

    let text = move |label: &'static str, get: fn(&Profile) -> String, set: fn(&mut Profile, String)| view! {
        <label class="field"><span>{label}</span>
            <input type="text" maxlength="40" prop:value=move || form.with(|f| get(f)) on:input=move |ev| { saved.set(false); form.update(|f| set(f, event_target_value(&ev))) }/>
        </label>
    };
    let number = move |label: &'static str, get: fn(&Profile) -> f64, set: fn(&mut Profile, f64)| view! {
        <label class="field"><span>{label}</span>
            <input type="number" step="0.1" prop:value=move || form.with(|f| get(f).to_string())
                on:input=move |ev| { saved.set(false); let v = event_target_value(&ev).parse().unwrap_or(0.0); form.update(|f| set(f, v)) }/>
        </label>
    };
    let choice = move |label: &'static str, opts: &'static [(&'static str, &'static str)], get: fn(&Profile) -> String, set: fn(&mut Profile, String)| view! {
        <label class="field"><span>{label}</span>
            <select on:change=move |ev| { saved.set(false); form.update(|f| set(f, event_target_value(&ev))) }>
                {opts.iter().map(|(v, l)| view! { <option value=*v selected=move || form.with(|f| get(f) == *v)>{*l}</option> }).collect_view()}
            </select>
        </label>
    };

    let run = move |fut: std::pin::Pin<Box<dyn std::future::Future<Output = Result<String, String>>>>| {
        msg.set("Working…".into());
        spawn_local(async move {
            msg.set(match fut.await {
                Ok(m) => m,
                Err(e) => e,
            })
        });
    };

    let sign_in = move |_| {
        let e = email.get_untracked().trim().to_string();
        if !e.contains('@') || e.len() > 254 {
            msg.set("Enter a valid email.".into());
            return;
        }
        run(Box::pin(async move { api::send_magic_link(auth, &e).await.map(|_| "Check your inbox for the sign-in link.".to_string()) }));
    };
    let google = move |_| {
        run(Box::pin(async move { api::sign_in_with_google(auth).await.map(|_| "Opening Google…".to_string()) }));
    };
    let sync_now = move |_| {
        run(Box::pin(async move {
            sync.reconcile().await;
            match sync.last_error.get_untracked() {
                Some(e) => Err(e),
                None => Ok("Everything is saved to the cloud.".to_string()),
            }
        }))
    };
    let sign_out = move |_| {
        run(Box::pin(async move { sync.sign_out().await.map(|_| "Signed out. Your data is safe in the cloud.".to_string()) }))
    };
    let export = move |_| {
        run(Box::pin(async move {
            let t = api::access_token(auth).await?;
            let v: serde_json::Value = api::post_json("/api/export-user-data", &serde_json::json!({}), Some(&t)).await?;
            let json = serde_json::to_string_pretty(&serde_json::json!({"cloud": v, "this_device": store.0.get_untracked()})).unwrap_or_default();
            download("chinnu-export.json", &json);
            Ok("Export downloaded.".to_string())
        }))
    };
    let delete = move |_| {
        if confirm.get_untracked() != "DELETE" {
            msg.set("Type DELETE to confirm.".into());
            return;
        }
        run(Box::pin(async move {
            if auth.signed_in() {
                let t = api::access_token(auth).await?;
                let _: serde_json::Value = api::post_json("/api/delete-user-data", &DeleteRequest { confirm: "DELETE".into() }, Some(&t)).await?;
                auth.session.set(None);
            }
            sync.reset();
            store.0.set(AppData::default());
            Ok("All your data was deleted.".to_string())
        }))
    };

    view! {
        <section class="two-col">
            <div class="card">
                <p class="eyebrow"><Icon name="user" size=16/>"PROFILE"</p>
                <h2>"About you"</h2>
                {text("Name", |p| p.name.clone(), |p, v| p.name = v)}
                <div class="grid-3">
                    {number("Age", |p| p.age as f64, |p, v| p.age = v as u32)}
                    {number("Height (cm)", |p| p.height_cm, |p, v| p.height_cm = v)}
                    {number("Weight (kg)", |p| p.weight_kg, |p, v| p.weight_kg = v)}
                </div>
                <div class="grid-3">
                    {choice("Sex (for calorie maths)", &[("male", "Male"), ("female", "Female")], |p| p.sex.clone(), |p, v| p.sex = v)}
                    {choice("Goal", &[("lose", "Lose fat"), ("maintain", "Maintain"), ("gain", "Gain muscle"), ("strength", "Get stronger")], |p| p.goal.clone(), |p, v| p.goal = v)}
                    {choice("Level", &[("Beginner", "Beginner"), ("Intermediate", "Intermediate"), ("Advanced", "Advanced")], |p| p.level.clone(), |p, v| p.level = v)}
                </div>
                <p class="field-label">"Equipment"</p>
                <div class="chips">
                    {EQUIPMENT.iter().map(|e| {
                        let e = *e;
                        let on = move || form.with(|f| f.equipment.iter().any(|x| x == e));
                        view! { <button class=move || if on() { "chip light active" } else { "chip light" } on:click=move |_| { saved.set(false); form.update(|f| if f.equipment.iter().any(|x| x == e) { f.equipment.retain(|x| x != e) } else { f.equipment.push(e.into()) }) }>{e}</button> }
                    }).collect_view()}
                </div>
                <button class="btn primary" on:click=save>{move || if saved.get() { "Saved" } else { "Save profile" }}</button>
                <p class="muted small">{move || store.0.with(|d| { let t = d.targets(); format!("Daily targets: {:.0} kcal, {:.0} g protein, 8 glasses of water.", t.calories, t.protein) })}</p>
            </div>

            <div class="card">
                <p class="eyebrow"><Icon name="cloud" size=16/>"ACCOUNT & CLOUD SYNC"</p>
                {move || if auth.signed_in() {
                    view! {
                        <h3>"You're signed in"</h3>
                        <p class="muted">{move || auth.session.with(|s| s.as_ref().and_then(|s| s.email.clone()).map(|e| format!("Signed in as {e}. ")).unwrap_or_default())}
                            "You stay signed in on this browser until you sign out. Everything you log is saved to your cloud account automatically."</p>
                        <p class="small">{move || match sync.status.get() {
                            SyncStatus::Syncing => "Saving to the cloud…".to_string(),
                            SyncStatus::Synced => "All changes saved to the cloud.".to_string(),
                            SyncStatus::Offline => format!("Not saved to the cloud yet: {}. Your data is kept on this device and will upload when you're back online.", sync.last_error.get().unwrap_or_default()),
                            SyncStatus::Off => String::new(),
                        }}</p>
                        <div class="row">
                            <button class="btn primary" on:click=sync_now>"Sync now"</button>
                            <button class="btn" on:click=sign_out>"Sign out"</button>
                        </div>
                        <button class="btn" on:click=export>"Export my data (JSON)"</button>
                    }.into_any()
                } else {
                    view! {
                        <h3>"Sign in"</h3>
                        <p class="muted">"Sign in once and stay signed in. Your data is saved to your cloud account, so it's there on every device. Also needed for the AI coach, food photos and camera cues."</p>
                        <button class="btn primary google" disabled=move || !auth.signin_available() on:click=google>"Continue with Google"</button>
                        <p class="muted small">"Or get a one-time sign-in link by email:"</p>
                        <Show when=move || auth.config.with(|c| c.is_some()) && !auth.signin_available()><p class="warn">{api::SIGNIN_OFF}</p></Show>
                        <div class="row">
                            <input type="email" placeholder="you@example.com" prop:value=move || email.get() on:input=move |ev| email.set(event_target_value(&ev))/>
                            <button class="btn" disabled=move || !auth.signin_available() on:click=sign_in>"Email me a link"</button>
                        </div>
                    }.into_any()
                }}
                <Show when=move || auth.notice.with(|n| n.is_some())><p class="warn">{move || auth.notice.get().unwrap_or_default()}</p></Show>
                <p class="status">{move || msg.get()}</p>

                <h4>"Delete everything"</h4>
                <p class="muted small">"Removes data on this device and, if signed in, your cloud data and account."</p>
                <div class="row">
                    <input type="text" placeholder="Type DELETE" prop:value=move || confirm.get() on:input=move |ev| confirm.set(event_target_value(&ev))/>
                    <button class="btn danger" on:click=delete>"Delete my data"</button>
                </div>

                <details class="legal">
                    <summary>"Medical disclaimer"</summary>
                    <p>"Chinnu gives general wellness information only. It is not a medical device and does not diagnose, treat or prevent any condition. Talk to a qualified professional before starting a new diet or exercise program, especially if you are pregnant, have a medical condition or an injury. Stop exercising and seek help if you feel chest pain, dizziness or shortness of breath."</p>
                </details>
                <details class="legal">
                    <summary>"Privacy"</summary>
                    <p>"Without an account everything stays in this browser. When you sign in, your data is saved to Supabase and protected so only your account can read it. If you use AI features, the text or single image you send is processed by NVIDIA's AI service to produce a reply and is not stored by this app. You can export or delete your data at any time above."</p>
                </details>
            </div>
        </section>
    }
}

fn download(name: &str, text: &str) {
    use wasm_bindgen::JsCast;
    let Some(doc) = web_sys::window().and_then(|w| w.document()) else { return };
    let parts = js_sys::Array::of1(&wasm_bindgen::JsValue::from_str(text));
    let Ok(blob) = web_sys::Blob::new_with_str_sequence(&parts) else { return };
    let Ok(url) = web_sys::Url::create_object_url_with_blob(&blob) else { return };
    if let Some(a) = doc.create_element("a").ok().and_then(|e| e.dyn_into::<web_sys::HtmlElement>().ok()) {
        let _ = a.set_attribute("href", &url);
        let _ = a.set_attribute("download", name);
        a.click();
    }
    let _ = web_sys::Url::revoke_object_url(&url);
}
