//! Local-first app state, saved to localStorage on every change. Cloud sync is
//! an explicit, opt-in action on the Profile page.

use std::collections::BTreeMap;

use gloo_storage::{LocalStorage, Storage};
use leptos::prelude::*;
use serde::{Deserialize, Serialize};
use shared::{ChatMessage, MealSource, MealType};

const KEY: &str = "chinnu.state.v1";

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct Profile {
    pub name: String,
    pub age: u32,
    pub sex: String,
    pub height_cm: f64,
    pub weight_kg: f64,
    pub goal: String,
    pub level: String,
    pub equipment: Vec<String>,
    pub metric: bool,
}

impl Default for Profile {
    fn default() -> Self {
        Profile {
            name: String::new(),
            age: 28,
            sex: "male".into(),
            height_cm: 170.0,
            weight_kg: 70.0,
            goal: "maintain".into(),
            level: "Beginner".into(),
            equipment: vec!["bodyweight".into()],
            metric: true,
        }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct MealEntry {
    pub id: u64,
    pub date: String,
    pub meal_type: MealType,
    pub name: String,
    pub calories: f64,
    pub protein: f64,
    pub carbs: f64,
    pub fat: f64,
    pub fiber: f64,
    pub quantity: String,
    pub source: MealSource,
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
pub struct WorkoutLog {
    pub date: String,
    pub title: String,
    pub exercises: Vec<String>,
    pub minutes: u32,
}

#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq)]
pub struct AppData {
    pub profile: Option<Profile>,
    #[serde(default)]
    pub meals: Vec<MealEntry>,
    #[serde(default)]
    pub water: BTreeMap<String, u32>,
    #[serde(default)]
    pub steps: BTreeMap<String, u32>,
    #[serde(default)]
    pub sleep: BTreeMap<String, f64>,
    #[serde(default)]
    pub weights: BTreeMap<String, f64>,
    #[serde(default)]
    pub workouts: Vec<WorkoutLog>,
    /// Weekday (0 = Sunday) -> exercise ids.
    #[serde(default)]
    pub routine: BTreeMap<u32, Vec<String>>,
    #[serde(default)]
    pub chat: Vec<ChatMessage>,
    #[serde(default)]
    pub accepted_disclaimer: bool,
    #[serde(default)]
    pub next_id: u64,
}

pub struct Targets {
    pub calories: f64,
    pub protein: f64,
    pub water_glasses: u32,
    pub steps: u32,
    pub sleep_hours: f64,
}

impl AppData {
    pub fn load() -> Self {
        LocalStorage::get(KEY).unwrap_or_default()
    }

    pub fn save(&self) {
        let _ = LocalStorage::set(KEY, self);
    }

    pub fn targets(&self) -> Targets {
        let p = self.profile.clone().unwrap_or_default();
        // Mifflin-St Jeor with a light activity factor.
        let base = 10.0 * p.weight_kg + 6.25 * p.height_cm - 5.0 * p.age as f64 + if p.sex == "female" { -161.0 } else { 5.0 };
        let tdee = base * 1.4;
        let calories = match p.goal.as_str() {
            "lose" => (tdee - 400.0).max(1300.0),
            "gain" => tdee + 300.0,
            _ => tdee,
        };
        let protein = p.weight_kg * if p.goal == "strength" || p.goal == "gain" { 1.8 } else { 1.6 };
        Targets { calories: calories.round(), protein: protein.round(), water_glasses: 8, steps: 8000, sleep_hours: 8.0 }
    }

    pub fn meals_on(&self, date: &str) -> impl Iterator<Item = &MealEntry> {
        let date = date.to_string();
        self.meals.iter().filter(move |m| m.date == date)
    }

    pub fn eaten(&self, date: &str) -> (f64, f64) {
        self.meals_on(date).fold((0.0, 0.0), |(k, p), m| (k + m.calories, p + m.protein))
    }

    pub fn plan_for(&self, weekday: u32) -> Vec<String> {
        match self.routine.get(&weekday) {
            Some(v) if !v.is_empty() => v.clone(),
            _ => {
                let eq = self.profile.as_ref().map(|p| p.equipment.clone()).unwrap_or_default();
                crate::library::default_plan(&eq, weekday).into_iter().map(String::from).collect()
            }
        }
    }

    pub fn new_id(&mut self) -> u64 {
        self.next_id += 1;
        self.next_id
    }
}

/// Global store: a signal that persists itself.
#[derive(Clone, Copy)]
pub struct Store(pub RwSignal<AppData>);

pub fn provide_store() -> Store {
    let store = Store(RwSignal::new(AppData::load()));
    Effect::new(move |_| store.0.with(|d| d.save()));
    provide_context(store);
    store
}

pub fn use_store() -> Store {
    expect_context::<Store>()
}

// ---- date helpers (local time) ----

pub fn date_key(d: &js_sys::Date) -> String {
    format!("{:04}-{:02}-{:02}", d.get_full_year(), d.get_month() + 1, d.get_date())
}

pub fn today() -> String {
    date_key(&js_sys::Date::new_0())
}

pub fn weekday() -> u32 {
    js_sys::Date::new_0().get_day()
}

/// Keys for the last `n` days, oldest first.
pub fn last_days(n: u32) -> Vec<String> {
    let now = js_sys::Date::now();
    (0..n).rev().map(|i| date_key(&js_sys::Date::new(&(now - i as f64 * 86_400_000.0).into()))).collect()
}

pub const DAY_NAMES: [&str; 7] = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
pub const MONTHS: [&str; 12] = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

pub fn long_date() -> String {
    let d = js_sys::Date::new_0();
    format!("{}, {} {}", DAY_NAMES[d.get_day() as usize], MONTHS[d.get_month() as usize], d.get_date())
}

pub fn short_date() -> String {
    let d = js_sys::Date::new_0();
    format!("{}, {} {}", &DAY_NAMES[d.get_day() as usize][..3], &MONTHS[d.get_month() as usize][..3], d.get_date()).to_uppercase()
}

pub fn greeting() -> &'static str {
    match js_sys::Date::new_0().get_hours() {
        5..=11 => "Good morning.",
        12..=16 => "Good afternoon.",
        _ => "Good evening.",
    }
}
