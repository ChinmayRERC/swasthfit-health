use leptos::prelude::*;
use leptos_router::hooks::use_query_map;

use crate::{
    components::{exercise_media::{ExerciseThumb, MediaViewer}, icons::Icon, layout::Modal},
    library::{self, Exercise, EQUIPMENT, EXERCISES, MUSCLES},
    state::{self, use_store},
};

#[component]
pub fn Explore() -> impl IntoView {
    let store = use_store();
    let query = RwSignal::new(String::new());
    let muscle = RwSignal::new(None::<&'static str>);
    let equipment = RwSignal::new(None::<&'static str>);
    let params = use_query_map();
    let selected = RwSignal::new(params.with_untracked(|p| p.get("e")).and_then(|id| library::exercise(&id)).copied());

    let matches = move || {
        let q = query.get().to_lowercase();
        let m = muscle.get();
        let eq = equipment.get();
        EXERCISES
            .iter()
            .filter(|e| q.is_empty() || e.name.to_lowercase().contains(&q) || e.muscle.to_lowercase().contains(&q))
            .filter(|e| m.is_none_or(|m| e.muscle == m))
            .filter(|e| eq.is_none_or(|x| e.equipment == x))
            .copied()
            .collect::<Vec<_>>()
    };
    let camera_count = EXERCISES.iter().filter(|e| e.camera).count();

    let add_today = move |e: Exercise| {
        let wd = state::weekday();
        store.0.update(|d| {
            let mut plan = d.plan_for(wd);
            if !plan.iter().any(|x| x == e.id) {
                plan.push(e.id.to_string());
            }
            d.routine.insert(wd, plan);
        });
        selected.set(None);
    };

    view! {
        <section class="explore-grid">
            <div class="card explore-hero">
                <p class="eyebrow"><Icon name="sparkle" size=16/>"THE MOVEMENT LIBRARY"</p>
                <h1>"Find a movement"<br/><span class="accent">"that fits your day."</span></h1>
                <p class="muted">{format!("{} exercises with simple instructions and equipment filters. Search or tap a body area.", EXERCISES.len())}</p>
                <div class="search-box big">
                    <Icon name="search"/>
                    <input type="search" placeholder="Search exercise or muscle" prop:value=move || query.get() on:input=move |ev| query.set(event_target_value(&ev))/>
                </div>
                <div class="counts">
                    <span><b>{move || matches().len()}</b>" matching exercises"</span>
                    <span><b>{camera_count}</b>" camera-guided"</span>
                </div>
            </div>
            <div class="card dark body-filter">
                <p class="eyebrow">"BODY AREA"</p>
                <div class="chips">
                    <button class=move || if muscle.get().is_none() { "chip active" } else { "chip" } on:click=move |_| muscle.set(None)>"All"</button>
                    {MUSCLES.iter().map(|m| {
                        let m = *m;
                        view! { <button class=move || if muscle.get() == Some(m) { "chip active" } else { "chip" } on:click=move |_| muscle.set(Some(m))>{m}</button> }
                    }).collect_view()}
                </div>
                <p class="eyebrow">"EQUIPMENT"</p>
                <div class="chips">
                    <button class=move || if equipment.get().is_none() { "chip active" } else { "chip" } on:click=move |_| equipment.set(None)>"Any"</button>
                    {EQUIPMENT.iter().map(|e| {
                        let e = *e;
                        view! { <button class=move || if equipment.get() == Some(e) { "chip active" } else { "chip" } on:click=move |_| equipment.set(Some(e))>{e}</button> }
                    }).collect_view()}
                </div>
                <p class="muted small">"Tap a muscle to filter"</p>
            </div>
        </section>

        <section class="ex-grid">
            <For each=matches key=|e| e.id let:e>
                <button class="card ex-card media" on:click=move |_| selected.set(Some(e))>
                    <ExerciseThumb id=e.id alt=e.name/>
                    <div class="ex-body">
                        <span class="pill">{e.muscle}</span>
                        <h4>{e.name}</h4>
                        <small class="muted">{format!("{} · {} · {}×{}", e.equipment, e.level, e.sets, e.reps)}</small>
                        {e.camera.then(|| view! { <span class="badge"><Icon name="camera" size=14/>" camera"</span> })}
                    </div>
                </button>
            </For>
        </section>

        {move || selected.get().map(|e| view! {
            <Modal title=e.name on_close=Callback::new(move |_| selected.set(None))>
                <MediaViewer id=e.id name=e.name/>
                <p class="muted">{format!("{} · {} · {}", e.muscle, e.equipment, e.level)}</p>
                <p><b>{format!("{} sets × {}", e.sets, e.reps)}</b></p>
                <ol class="cues">{e.cues.iter().map(|c| view! { <li>{*c}</li> }).collect_view()}</ol>
                <p class="muted small">"Stop if you feel sharp pain. See the medical disclaimer on the Profile page."</p>
                <button class="btn primary wide" on:click=move |_| add_today(e)>"Add to today's workout"</button>
            </Modal>
        })}
    }
}
