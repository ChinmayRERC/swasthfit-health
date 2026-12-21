//! "Log food" dialog: search the food table, type it in, or estimate from a photo.

use leptos::{prelude::*, task::spawn_local};
use shared::{FoodEstimate, ImageRequest, MealSource, MealType, NewMeal, OwnedFoodItem};
use wasm_bindgen::JsCast;

use super::layout::Modal;
use crate::{
    api::{self, use_auth},
    state::{self, use_store, MealEntry},
};

#[derive(Clone, Copy, PartialEq)]
enum Tab {
    Search,
    Manual,
    Photo,
}

fn default_meal_type() -> MealType {
    match js_sys::Date::new_0().get_hours() {
        4..=10 => MealType::Breakfast,
        11..=15 => MealType::Lunch,
        16..=18 => MealType::Snack,
        _ => MealType::Dinner,
    }
}

#[component]
pub fn FoodLogger(on_close: Callback<()>) -> impl IntoView {
    let store = use_store();
    let auth = use_auth();
    let tab = RwSignal::new(Tab::Search);
    let meal_type = RwSignal::new(default_meal_type());
    let draft = RwSignal::new(NewMeal { meal_type: default_meal_type(), quantity: "1 serving".into(), ..Default::default() });
    let status = RwSignal::new(String::new());
    let busy = RwSignal::new(false);

    let save = move |meal: NewMeal| {
        if let Err(e) = meal.validate() {
            status.set(e.to_string());
            return;
        }
        let mt = meal_type.get_untracked();
        store.0.update(|d| {
            let id = d.new_id();
            d.meals.push(MealEntry {
                id,
                date: state::today(),
                meal_type: mt,
                name: meal.name.trim().to_string(),
                calories: meal.calories,
                protein: meal.protein,
                carbs: meal.carbs,
                fat: meal.fat,
                fiber: meal.fiber,
                quantity: meal.quantity.clone(),
                source: meal.source,
            });
        });
        // Mirror to the cloud only when signed in (opt-in sync).
        if auth.signed_in() {
            let mut cloud = meal.clone();
            cloud.meal_type = mt;
            spawn_local(async move {
                if let Ok(token) = api::access_token(auth).await {
                    let _ = api::post_json::<_, serde_json::Value>("/api/meals", &cloud, Some(&token)).await;
                }
            });
        }
        on_close.run(());
    };

    // ---- search ----
    let query = RwSignal::new(String::new());
    let results = RwSignal::new(Vec::<OwnedFoodItem>::new());
    let run_search = move || {
        let q = query.get_untracked();
        spawn_local(async move {
            let url = format!("/api/food-search?q={}", js_sys::encode_uri_component(&q));
            if let Ok(items) = api::get_json::<Vec<OwnedFoodItem>>(&url, None).await {
                results.set(items);
            }
        });
    };
    run_search();

    // ---- photo ----
    let estimate = RwSignal::new(None::<FoodEstimate>);
    let on_file = move |ev: leptos::ev::Event| {
        let input: web_sys::HtmlInputElement = ev.target().unwrap().unchecked_into();
        let Some(file) = input.files().and_then(|f| f.get(0)) else { return };
        let file = gloo_file::File::from(file);
        let mime = file.raw_mime_type();
        if file.size() > 1_000_000 {
            status.set("Please use a photo under 1 MB (most phone 'medium' sizes work).".into());
            return;
        }
        busy.set(true);
        status.set("Looking at your meal…".into());
        spawn_local(async move {
            let result = async {
                let data_url = gloo_file::futures::read_as_data_url(&file).await.map_err(|_| "Couldn't read the photo".to_string())?;
                let b64 = data_url.split_once(',').map(|(_, b)| b.to_string()).unwrap_or_default();
                let token = api::ai_token(auth).await?;
                api::post_json::<_, FoodEstimate>("/api/food-recognize", &ImageRequest { image_base64: b64, mime }, Some(&token)).await
            }
            .await;
            busy.set(false);
            match result {
                Ok(est) => {
                    status.set(String::new());
                    estimate.set(Some(est));
                }
                Err(e) => status.set(e),
            }
        });
    };

    let num_input = move |label: &'static str, get: fn(&NewMeal) -> f64, set: fn(&mut NewMeal, f64)| {
        view! {
            <label class="field small">
                <span>{label}</span>
                <input type="number" min="0" step="0.1"
                    prop:value=move || draft.with(|d| get(d).to_string())
                    on:input=move |ev| { let v = event_target_value(&ev).parse().unwrap_or(0.0); draft.update(|d| set(d, v)); }/>
            </label>
        }
    };

    view! {
        <Modal title="Log food" on_close=on_close>
            <div class="segmented">
                {[(Tab::Search, "Search"), (Tab::Manual, "Manual"), (Tab::Photo, "Photo")].into_iter().map(|(t, l)| view! {
                    <button class=move || if tab.get() == t { "seg active" } else { "seg" } on:click=move |_| { status.set(String::new()); tab.set(t) }>{l}</button>
                }).collect_view()}
            </div>
            <label class="field">
                <span>"Meal"</span>
                <select on:change=move |ev| {
                    let v = event_target_value(&ev);
                    if let Some(m) = MealType::ALL.into_iter().find(|m| m.label() == v) { meal_type.set(m) }
                }>
                    {MealType::ALL.into_iter().map(|m| view! { <option selected=move || meal_type.get() == m>{m.label()}</option> }).collect_view()}
                </select>
            </label>

            <Show when=move || tab.get() == Tab::Search>
                <div class="search-box">
                    <input type="search" placeholder="Search idli, dal, chicken…" prop:value=move || query.get()
                        on:input=move |ev| { query.set(event_target_value(&ev)); run_search(); }/>
                </div>
                <ul class="result-list">
                    <For each=move || results.get() key=|f| f.name.clone() let:item>
                        {
                            let it = item.clone();
                            view! {
                                <li>
                                    <div><strong>{item.name.clone()}</strong><small>{format!("{} · {} kcal · {} g protein", item.serving, item.calories, item.protein)}</small></div>
                                    <button class="btn small" on:click=move |_| save(NewMeal {
                                        meal_type: meal_type.get_untracked(), name: it.name.clone(), calories: it.calories, protein: it.protein,
                                        carbs: it.carbs, fat: it.fat, fiber: it.fiber, quantity: it.serving.clone(), source: MealSource::Search,
                                    })>"Add"</button>
                                </li>
                            }
                        }
                    </For>
                </ul>
            </Show>

            <Show when=move || tab.get() == Tab::Manual>
                <label class="field">
                    <span>"Food"</span>
                    <input type="text" maxlength="120" placeholder="e.g. Rajma chawal"
                        prop:value=move || draft.with(|d| d.name.clone())
                        on:input=move |ev| draft.update(|d| d.name = event_target_value(&ev))/>
                </label>
                <div class="grid-3">
                    {num_input("Calories", |d| d.calories, |d, v| d.calories = v)}
                    {num_input("Protein g", |d| d.protein, |d, v| d.protein = v)}
                    {num_input("Carbs g", |d| d.carbs, |d, v| d.carbs = v)}
                    {num_input("Fat g", |d| d.fat, |d, v| d.fat = v)}
                    {num_input("Fiber g", |d| d.fiber, |d, v| d.fiber = v)}
                </div>
                <button class="btn primary wide" on:click=move |_| { let mut m = draft.get_untracked(); m.source = MealSource::Manual; save(m) }>"Save meal"</button>
            </Show>

            <Show when=move || tab.get() == Tab::Photo>
                <p class="muted">"Take or choose a photo. It is sent to the AI service for an estimate and is not stored. Needs sign-in."</p>
                <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" on:change=on_file disabled=move || busy.get()/>
                {move || estimate.get().map(|e| {
                    let e2 = e.clone();
                    view! {
                        <div class="estimate">
                            <h4>{e.name.clone()}<small>{format!(" · {}", e.serving)}</small></h4>
                            <p>{format!("{:.0} kcal · P {:.0} g · C {:.0} g · F {:.0} g", e.calories, e.protein, e.carbs, e.fat)}</p>
                            <p class="muted">{format!("Confidence {:.0}%. {}", e.confidence * 100.0, e.notes)}</p>
                            <button class="btn primary" on:click=move |_| save(NewMeal {
                                meal_type: meal_type.get_untracked(), name: e2.name.clone(), calories: e2.calories, protein: e2.protein,
                                carbs: e2.carbs, fat: e2.fat, fiber: e2.fiber, quantity: e2.serving.chars().take(60).collect(), source: MealSource::Camera,
                            })>"Add this"</button>
                        </div>
                    }
                })}
            </Show>
            <p class="status">{move || status.get()}</p>
        </Modal>
    }
}
