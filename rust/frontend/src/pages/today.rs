use leptos::prelude::*;
use leptos_router::components::A;

use crate::{
    components::{food_logger::FoodLogger, icons::Icon, layout::Modal},
    library,
    state::{self, use_store},
};

#[derive(Clone, Copy, PartialEq)]
enum Quick {
    Steps,
    Sleep,
    Weight,
}

#[component]
pub fn Today() -> impl IntoView {
    let store = use_store();
    let show_food = RwSignal::new(false);
    let quick = RwSignal::new(None::<Quick>);
    let quick_value = RwSignal::new(String::new());

    let kcal_left = move || store.0.with(|d| (d.targets().calories - d.eaten(&state::today()).0).max(0.0));
    let protein_left = move || store.0.with(|d| (d.targets().protein - d.eaten(&state::today()).1).max(0.0));
    let plan = move || store.0.with(|d| d.plan_for(state::weekday()));
    let water = move || store.0.with(|d| d.water.get(&state::today()).copied().unwrap_or(0));
    let steps = move || store.0.with(|d| d.steps.get(&state::today()).copied().unwrap_or(0));
    let sleep = move || store.0.with(|d| d.sleep.get(&state::today()).copied().unwrap_or(0.0));
    let first = move || plan().first().and_then(|id| library::exercise(id)).copied();

    let add_water = move |_| store.0.update(|d| *d.water.entry(state::today()).or_default() += 1);
    let save_quick = move |_| {
        let d7 = state::today();
        let Some(kind) = quick.get_untracked() else { return };
        let Ok(v) = quick_value.get_untracked().trim().parse::<f64>() else { return };
        if !v.is_finite() || v < 0.0 {
            return;
        }
        store.0.update(|d| match kind {
            Quick::Steps => {
                d.steps.insert(d7.clone(), v.min(100_000.0) as u32);
            }
            Quick::Sleep => {
                d.sleep.insert(d7.clone(), v.min(24.0));
            }
            Quick::Weight => {
                d.weights.insert(d7.clone(), v.clamp(20.0, 400.0));
                if let Some(p) = d.profile.as_mut() {
                    p.weight_kg = v.clamp(20.0, 400.0);
                }
            }
        });
        quick.set(None);
        quick_value.set(String::new());
    };
    let meals_today = move || store.0.with(|d| d.meals_on(&state::today()).cloned().collect::<Vec<_>>());
    let has_profile = move || store.0.with(|d| d.profile.is_some());

    view! {
        <section class="hero">
            <div class="hero-copy">
                <p class="eyebrow"><Icon name="sparkle" size=16/>{state::long_date().to_uppercase()}</p>
                <h1>{state::greeting()}<br/><span class="accent">"One good choice at a time."</span></h1>
                <p class="hero-sub">
                    {move || format!("{:.0} kcal and {:.0} g protein left. Your {}-exercise session is ready when you are.", kcal_left(), protein_left(), plan().len())}
                </p>
                <div class="hero-actions">
                    <button class="btn primary" on:click=move |_| show_food.set(true)><Icon name="plus"/>"Log food"</button>
                    <A href="/workout" attr:class="btn ghost-dark"><Icon name="play"/>"Start workout"</A>
                </div>
                <div class="hero-stats">
                    <span><Icon name="flame" size=16/><b>{move || format!("{:.0}", kcal_left())}</b>" kcal left"</span>
                    <span><Icon name="dumbbell" size=16/><b>{move || plan().len()}</b>" exercises"</span>
                    <span><Icon name="drop" size=16/><b>{water}</b>" glasses"</span>
                </div>
            </div>
            <div class="hero-media">
                {move || first().map(|e| view! {
                    <A href=format!("/explore?e={}", e.id) attr:class="movement-card">
                        <div>
                            <p class="eyebrow blue">"TODAY'S MOVEMENT"</p>
                            <h3>{e.name}</h3>
                            <small>{format!("{} · {}", e.muscle, e.equipment)}</small>
                        </div>
                        <span class="round-btn"><Icon name="arrow"/></span>
                    </A>
                })}
            </div>
        </section>

        <Show when=move || !has_profile()>
            <div class="card notice">
                <strong>"Set up your profile"</strong>
                <span>" so your calorie and protein targets fit you. "</span>
                <A href="/profile" attr:class="link">"Open profile"</A>
            </div>
        </Show>

        <section class="tiles">
            <button class="tile" on:click=move |_| show_food.set(true)>
                <span class="tile-icon green"><Icon name="flame"/></span><span class="tile-label">"Add food"</span>
                <span class="tile-value">{move || format!("{} meals", meals_today().len())}</span><Icon name="plus" size=16/>
            </button>
            <button class="tile" on:click=add_water>
                <span class="tile-icon blue"><Icon name="drop"/></span><span class="tile-label">"Water"</span>
                <span class="tile-value">{move || format!("{} / 8", water())}</span><Icon name="plus" size=16/>
            </button>
            <button class="tile" on:click=move |_| quick.set(Some(Quick::Steps))>
                <span class="tile-icon amber"><Icon name="foot"/></span><span class="tile-label">"Steps"</span>
                <span class="tile-value">{steps}</span><Icon name="plus" size=16/>
            </button>
            <button class="tile" on:click=move |_| quick.set(Some(Quick::Sleep))>
                <span class="tile-icon violet"><Icon name="moon"/></span><span class="tile-label">"Sleep"</span>
                <span class="tile-value">{move || format!("{:.1} h", sleep())}</span><Icon name="plus" size=16/>
            </button>
            <button class="tile" on:click=move |_| quick.set(Some(Quick::Weight))>
                <span class="tile-icon"><Icon name="scale"/></span><span class="tile-label">"Weight"</span>
                <span class="tile-value">{move || store.0.with(|d| d.weights.values().last().map(|w| format!("{w:.1} kg")).unwrap_or("–".into()))}</span><Icon name="plus" size=16/>
            </button>
        </section>

        <section class="card">
            <h3>"Today's meals"</h3>
            {move || {
                let meals = meals_today();
                if meals.is_empty() {
                    view! { <p class="muted">"Nothing logged yet."</p> }.into_any()
                } else {
                    view! {
                        <ul class="meal-list">
                            {meals.into_iter().map(|m| {
                                let id = m.id;
                                view! {
                                    <li>
                                        <span class="pill">{m.meal_type.label()}</span>
                                        <strong>{m.name}</strong>
                                        <span class="muted">{format!("{:.0} kcal · {:.0} g protein", m.calories, m.protein)}</span>
                                        <button class="icon-btn" aria-label="Remove" on:click=move |_| store.0.update(|d| d.meals.retain(|x| x.id != id))><Icon name="x" size=16/></button>
                                    </li>
                                }
                            }).collect_view()}
                        </ul>
                    }.into_any()
                }
            }}
        </section>

        <Show when=move || show_food.get()>
            <FoodLogger on_close=Callback::new(move |_| show_food.set(false))/>
        </Show>
        {move || quick.get().map(|k| {
            let (title, unit) = match k {
                Quick::Steps => ("Steps today", "steps"),
                Quick::Sleep => ("Sleep last night", "hours"),
                Quick::Weight => ("Weight today", "kg"),
            };
            view! {
                <Modal title=title on_close=Callback::new(move |_| quick.set(None))>
                    <label class="field"><span>{unit}</span>
                        <input type="number" min="0" step="0.1" prop:value=move || quick_value.get() on:input=move |ev| quick_value.set(event_target_value(&ev))/>
                    </label>
                    <button class="btn primary wide" on:click=save_quick>"Save"</button>
                </Modal>
            }
        })}
    }
}
