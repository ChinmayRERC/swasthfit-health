//! Guided workout player with rest timer, plus the camera coach.
//!
//! On-device pose tracking (MediaPipe / ONNX rep counting in the old app) is
//! not ported yet: the camera coach here sends one frame on request to
//! /api/coach-vision for a single spoken-style cue.

use std::time::Duration;

use leptos::{prelude::*, task::spawn_local};
use shared::{CoachVisionRequest, CoachVisionResponse};
use wasm_bindgen::{JsCast, JsValue};
use wasm_bindgen_futures::JsFuture;

use crate::{
    api::{self, use_auth},
    components::{exercise_media::MediaViewer, icons::Icon},
    library::{self, Exercise},
    state::{self, use_store, WorkoutLog},
};

#[component]
pub fn Workout() -> impl IntoView {
    let store = use_store();
    let plan: Vec<Exercise> = store.0.with_untracked(|d| d.plan_for(state::weekday())).iter().filter_map(|id| library::exercise(id)).copied().collect();
    let plan = StoredValue::new(plan);
    let idx = RwSignal::new(0usize);
    let set_no = RwSignal::new(1u32);
    let rest = RwSignal::new(0u32);
    let running = RwSignal::new(false);
    let done = RwSignal::new(false);
    let started_at = StoredValue::new(0.0f64);

    // Rest countdown.
    if let Ok(handle) = set_interval_with_handle(
        move || {
            if rest.get_untracked() > 0 {
                rest.update(|r| *r -= 1);
            }
        },
        Duration::from_secs(1),
    ) {
        on_cleanup(move || handle.clear());
    }

    let current = move || plan.with_value(|p| p.get(idx.get()).copied());
    let finish = move || {
        let minutes = ((js_sys::Date::now() - started_at.get_value()) / 60_000.0).round().max(1.0) as u32;
        let names = plan.with_value(|p| p.iter().map(|e| e.name.to_string()).collect::<Vec<_>>());
        store.0.update(|d| d.workouts.push(WorkoutLog { date: state::today(), title: format!("{} session", state::DAY_NAMES[state::weekday() as usize]), exercises: names, minutes }));
        running.set(false);
        done.set(true);
    };
    let complete_set = move |_| {
        let Some(e) = current() else { return };
        if set_no.get_untracked() < e.sets {
            set_no.update(|s| *s += 1);
            rest.set(60);
        } else if idx.get_untracked() + 1 < plan.with_value(|p| p.len()) {
            idx.update(|i| *i += 1);
            set_no.set(1);
            rest.set(90);
        } else {
            finish();
        }
    };

    view! {
        <section class="workout-grid">
            <div class="card">
                <p class="eyebrow">{format!("{} PLAN", state::DAY_NAMES[state::weekday() as usize].to_uppercase())}</p>
                <h2>"Today's session"</h2>
                <ol class="plan-list thumbs">
                    {plan.with_value(|p| p.iter().enumerate().map(|(i, e)| view! {
                        <li class=move || { if running.get() && idx.get() == i { "current" } else if (running.get() && idx.get() > i) || done.get() { "done" } else { "" } }>
                            {match crate::media::media(e.id) {
                                Some(m) => view! { <img src=m.thumb() alt="" loading="lazy"/> }.into_any(),
                                None => view! { <span class="thumb-empty"><Icon name="dumbbell" size=20/></span> }.into_any(),
                            }}
                            <div><strong>{e.name}</strong><small class="muted">{format!("{}×{} · {}", e.sets, e.reps, e.equipment)}</small></div>
                        </li>
                    }).collect_view())}
                </ol>
                {move || plan.with_value(|p| p.is_empty()).then(|| view! { <p class="muted">"No exercises match your equipment. Add some on Explore or Routine."</p> })}
            </div>

            <div class="card dark player">
                {move || if done.get() {
                    view! { <div class="player-done"><h2>"Nice work."</h2><p>"Session saved to Progress."</p></div> }.into_any()
                } else if !running.get() {
                    view! {
                        <div class="player-start">
                            <h2>"Ready when you are"</h2>
                            <p class="muted">"Warm up for 3-5 minutes first. Stop if anything hurts."</p>
                            <button class="btn primary" disabled=move || plan.with_value(|p| p.is_empty())
                                on:click=move |_| { started_at.set_value(js_sys::Date::now()); running.set(true) }>
                                <Icon name="play"/>"Start workout"
                            </button>
                        </div>
                    }.into_any()
                } else {
                    view! {
                        <div class="player-live">
                            {move || current().map(|e| view! {
                                <MediaViewer id=e.id name=e.name dark=true/>
                                <p class="eyebrow blue">{format!("EXERCISE {} OF {}", idx.get() + 1, plan.with_value(|p| p.len()))}</p>
                                <h2>{e.name}</h2>
                                <p class="big">{move || format!("Set {} of {} · {}", set_no.get(), e.sets, e.reps)}</p>
                                <ul class="cues">{e.cues.iter().map(|c| view! { <li>{*c}</li> }).collect_view()}</ul>
                            })}
                            <Show when=move || { rest.get() > 0 }>
                                <p class="rest">{move || format!("Rest {}s", rest.get())}</p>
                                <button class="btn ghost-dark small" on:click=move |_| rest.set(0)>"Skip rest"</button>
                            </Show>
                            <button class="btn primary" on:click=complete_set><Icon name="check"/>"Set done"</button>
                        </div>
                    }.into_any()
                }}
            </div>
        </section>
        <CameraCoach exercise=Signal::derive(move || current().map(|e| e.name.to_string()).unwrap_or_else(|| "Bodyweight Squat".into()))/>
    }
}

#[component]
fn CameraCoach(exercise: Signal<String>) -> impl IntoView {
    let auth = use_auth();
    let video = NodeRef::<leptos::html::Video>::new();
    let stream = StoredValue::new_local(None::<web_sys::MediaStream>);
    let on = RwSignal::new(false);
    let cue = RwSignal::new(String::new());
    let busy = RwSignal::new(false);

    let stop = move || {
        if let Some(s) = stream.get_value() {
            for t in s.get_tracks().iter() {
                if let Ok(track) = t.dyn_into::<web_sys::MediaStreamTrack>() {
                    track.stop();
                }
            }
        }
        stream.set_value(None);
        on.set(false);
    };
    on_cleanup(stop);

    let start = move |_| {
        spawn_local(async move {
            let result: Result<(), JsValue> = async {
                let devices = web_sys::window().ok_or("no window")?.navigator().media_devices()?;
                let c = web_sys::MediaStreamConstraints::new();
                c.set_video(&JsValue::TRUE);
                c.set_audio(&JsValue::FALSE);
                let s: web_sys::MediaStream = JsFuture::from(devices.get_user_media_with_constraints(&c)?).await?.dyn_into()?;
                if let Some(v) = video.get() {
                    v.set_src_object(Some(&s));
                    let _ = v.play();
                }
                stream.set_value(Some(s));
                Ok(())
            }
            .await;
            match result {
                Ok(()) => {
                    on.set(true);
                    cue.set("Step back so your whole body is in frame.".into());
                }
                Err(_) => cue.set("Camera permission was denied or no camera was found.".into()),
            }
        });
    };

    let ask = move |_| {
        let Some(v) = video.get() else { return };
        let doc = web_sys::window().and_then(|w| w.document());
        let Some(canvas) = doc.and_then(|d| d.create_element("canvas").ok()).and_then(|c| c.dyn_into::<web_sys::HtmlCanvasElement>().ok()) else { return };
        canvas.set_width(320);
        canvas.set_height(240);
        let Some(ctx) = canvas.get_context("2d").ok().flatten().and_then(|c| c.dyn_into::<web_sys::CanvasRenderingContext2d>().ok()) else { return };
        let _ = ctx.draw_image_with_html_video_element_and_dw_and_dh(&v, 0.0, 0.0, 320.0, 240.0);
        let Ok(url) = canvas.to_data_url_with_type_and_encoder_options("image/jpeg", &JsValue::from_f64(0.7)) else { return };
        let b64 = url.split_once(',').map(|(_, b)| b.to_string()).unwrap_or_default();
        let req = CoachVisionRequest { image_base64: b64, mime: "image/jpeg".into(), exercise: exercise.get_untracked(), last_cue: Some(cue.get_untracked()) };
        busy.set(true);
        spawn_local(async move {
            let res = async {
                let token = api::ai_token(auth).await?;
                api::post_json::<_, CoachVisionResponse>("/api/coach-vision", &req, Some(&token)).await
            }
            .await;
            busy.set(false);
            cue.set(match res {
                Ok(r) => r.cue,
                Err(e) => e,
            });
        });
    };

    view! {
        <section class="card camera">
            <div>
                <p class="eyebrow"><Icon name="camera" size=16/>"CAMERA COACH"</p>
                <h3>"Get a form cue"</h3>
                <p class="muted">"Video stays in your browser. When you tap “Check my form”, one small frame is sent to the AI service for a cue and is not stored. Needs sign-in."</p>
                <div class="hero-actions">
                    <Show when=move || !on.get() fallback=move || view! {
                        <button class="btn primary" disabled=move || busy.get() on:click=ask>{move || if busy.get() { "Looking…" } else { "Check my form" }}</button>
                        <button class="btn" on:click=move |_| stop()>"Stop camera"</button>
                    }>
                        <button class="btn primary" on:click=start><Icon name="camera"/>"Start camera"</button>
                    </Show>
                </div>
                <p class="cue">{move || cue.get()}</p>
            </div>
            <video node_ref=video class="camera-feed" autoplay=true playsinline=true muted=true></video>
        </section>
    }
}
