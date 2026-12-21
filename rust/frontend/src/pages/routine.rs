use leptos::prelude::*;

use crate::{
    components::icons::Icon,
    library::{self, EXERCISES},
    state::{self, use_store, DAY_NAMES},
};

#[component]
pub fn Routine() -> impl IntoView {
    let store = use_store();
    let day = RwSignal::new(state::weekday());
    let pick = RwSignal::new(String::new());

    let plan = move || store.0.with(|d| d.plan_for(day.get()));
    let is_custom = move || store.0.with(|d| d.routine.get(&day.get()).is_some_and(|v| !v.is_empty()));
    let set_plan = move |p: Vec<String>| store.0.update(|d| {
        d.routine.insert(day.get_untracked(), p);
    });

    view! {
        <section class="card">
            <p class="eyebrow"><Icon name="calendar" size=16/>"WEEKLY ROUTINE"</p>
            <h2>"Plan each day once, then just press start."</h2>
            <div class="segmented wrap">
                {(0..7u32).map(|i| view! {
                    <button class=move || if day.get() == i { "seg active" } else { "seg" } on:click=move |_| day.set(i)>{&DAY_NAMES[i as usize][..3]}</button>
                }).collect_view()}
            </div>
            <p class="muted small">{move || if is_custom() { "Your plan" } else { "Suggested plan (edit to make it yours)" }}</p>
            <ol class="plan-list">
                {move || plan().into_iter().enumerate().map(|(i, id)| {
                    let name = library::exercise(&id).map(|e| e.name).unwrap_or("Unknown");
                    view! {
                        <li>
                            <strong>{name}</strong>
                            <button class="icon-btn" aria-label="Remove" on:click=move |_| { let mut p = plan(); p.remove(i); set_plan(p) }><Icon name="x" size=16/></button>
                        </li>
                    }
                }).collect_view()}
            </ol>
            <div class="row">
                <select on:change=move |ev| pick.set(event_target_value(&ev))>
                    <option value="">"Add an exercise…"</option>
                    {EXERCISES.iter().map(|e| view! { <option value=e.id>{format!("{} ({})", e.name, e.muscle)}</option> }).collect_view()}
                </select>
                <button class="btn primary" on:click=move |_| {
                    let id = pick.get_untracked();
                    if library::exercise(&id).is_some() { let mut p = plan(); p.push(id); set_plan(p) }
                }><Icon name="plus"/>"Add"</button>
                <button class="btn" on:click=move |_| set_plan(vec![])>"Reset to suggestion"</button>
            </div>
        </section>
    }
}
