use std::time::Duration;

use leptos::prelude::*;

use crate::{components::icons::Icon, library::YOGA};

#[component]
pub fn Yoga() -> impl IntoView {
    // Guided flow: each pose for its hold time.
    let active = RwSignal::new(None::<usize>);
    let left = RwSignal::new(0u32);
    let paused = RwSignal::new(false);

    if let Ok(h) = set_interval_with_handle(
        move || {
            let Some(i) = active.get_untracked() else { return };
            if paused.get_untracked() {
                return;
            }
            if left.get_untracked() > 1 {
                left.update(|l| *l -= 1);
            } else if i + 1 < YOGA.len() {
                active.set(Some(i + 1));
                left.set(YOGA[i + 1].hold_secs);
            } else {
                active.set(None);
            }
        },
        Duration::from_secs(1),
    ) {
        on_cleanup(move || h.clear());
    }

    let start = move |i: usize| {
        active.set(Some(i));
        left.set(YOGA[i].hold_secs);
        paused.set(false);
    };

    view! {
        <section class="card dark yoga-player">
            {move || match active.get() {
                None => view! {
                    <div>
                        <p class="eyebrow"><Icon name="yoga" size=16/>"GUIDED FLOW"</p>
                        <h2>{format!("{} poses, about {} minutes", YOGA.len(), YOGA.iter().map(|p| p.hold_secs).sum::<u32>() / 60 + 1)}</h2>
                        <p class="muted">"Move slowly, breathe through the nose, and skip any pose that doesn't suit your body today."</p>
                        <button class="btn primary" on:click=move |_| start(0)><Icon name="play"/>"Start flow"</button>
                    </div>
                }.into_any(),
                Some(i) => {
                    let p = YOGA[i];
                    view! {
                        <div>
                            <p class="eyebrow blue">{format!("POSE {} OF {}", i + 1, YOGA.len())}</p>
                            <h2>{p.name}<small class="muted">{format!("  {}", p.sanskrit)}</small></h2>
                            <p class="timer">{move || left.get()}"s"</p>
                            <ul class="cues">{p.cues.iter().map(|c| view! { <li>{*c}</li> }).collect_view()}</ul>
                            <div class="hero-actions">
                                <button class="btn" on:click=move |_| paused.update(|v| *v = !*v)>{move || if paused.get() { "Resume" } else { "Pause" }}</button>
                                <button class="btn" on:click=move |_| if i + 1 < YOGA.len() { start(i + 1) } else { active.set(None) }>"Next pose"</button>
                                <button class="btn" on:click=move |_| active.set(None)>"End"</button>
                            </div>
                        </div>
                    }.into_any()
                }
            }}
        </section>
        <section class="ex-grid">
            {YOGA.iter().enumerate().map(|(i, p)| view! {
                <button class="card ex-card" on:click=move |_| start(i)>
                    <h4>{p.name}</h4>
                    <small class="muted">{p.sanskrit}</small>
                    <p class="small">{p.benefits}</p>
                    <p class="small muted">{format!("Hold {}s · Avoid if: {}", p.hold_secs, p.avoid_if)}</p>
                </button>
            }).collect_view()}
        </section>
    }
}
