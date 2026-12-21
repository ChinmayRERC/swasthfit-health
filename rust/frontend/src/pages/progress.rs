use leptos::prelude::*;

use crate::{
    components::icons::Icon,
    state::{last_days, use_store},
};

/// A small bar chart for the last 7 days.
#[component]
fn Bars(#[prop(into)] title: String, values: Vec<(String, f64)>, target: f64, #[prop(into)] unit: String) -> impl IntoView {
    let max = values.iter().map(|(_, v)| *v).fold(target, f64::max).max(1.0);
    let last = values.last().map(|(_, v)| *v).unwrap_or(0.0);
    view! {
        <div class="card chart">
            <div class="chart-head"><h4>{title}</h4><span class="muted">{format!("today {last:.0} {unit}")}</span></div>
            <div class="bars">
                {values.into_iter().map(|(day, v)| {
                    let h = (v / max * 100.0).clamp(2.0, 100.0);
                    view! {
                        <div class="bar-col" title=format!("{day}: {v:.1} {unit}")>
                            <div class="bar" style=format!("height:{h:.0}%")></div>
                            <small>{day[8..].to_string()}</small>
                        </div>
                    }
                }).collect_view()}
            </div>
        </div>
    }
}

#[component]
pub fn Progress() -> impl IntoView {
    let store = use_store();
    let days = last_days(7);

    let charts = move || {
        store.0.with(|d| {
            let t = d.targets();
            let series = |f: &dyn Fn(&str) -> f64| days.iter().map(|k| (k.clone(), f(k))).collect::<Vec<_>>();
            view! {
                <section class="chart-grid">
                    <Bars title="Calories" values=series(&|k| d.eaten(k).0) target=t.calories unit="kcal"/>
                    <Bars title="Protein" values=series(&|k| d.eaten(k).1) target=t.protein unit="g"/>
                    <Bars title="Water" values=series(&|k| d.water.get(k).copied().unwrap_or(0) as f64) target=t.water_glasses as f64 unit="glasses"/>
                    <Bars title="Steps" values=series(&|k| d.steps.get(k).copied().unwrap_or(0) as f64) target=t.steps as f64 unit="steps"/>
                    <Bars title="Sleep" values=series(&|k| d.sleep.get(k).copied().unwrap_or(0.0)) target=t.sleep_hours unit="h"/>
                </section>
            }
        })
    };

    let weight_line = move || {
        store.0.with(|d| {
            let pts: Vec<(String, f64)> = d.weights.iter().rev().take(30).rev().map(|(k, v)| (k.clone(), *v)).collect();
            if pts.len() < 2 {
                return view! { <p class="muted">"Log your weight on two or more days to see a trend."</p> }.into_any();
            }
            let lo = pts.iter().map(|p| p.1).fold(f64::MAX, f64::min) - 1.0;
            let hi = pts.iter().map(|p| p.1).fold(f64::MIN, f64::max) + 1.0;
            let n = (pts.len() - 1) as f64;
            let line = pts
                .iter()
                .enumerate()
                .map(|(i, (_, v))| format!("{:.1},{:.1}", i as f64 / n * 300.0, 100.0 - (v - lo) / (hi - lo) * 100.0))
                .collect::<Vec<_>>()
                .join(" ");
            view! {
                <svg class="line" viewBox="-4 -4 308 108" preserveAspectRatio="none" role="img" aria-label="Weight trend">
                    <polyline points=line fill="none" stroke="currentColor" stroke-width="2"/>
                </svg>
                <p class="muted small">{format!("{} → {} kg", pts[0].1, pts[pts.len() - 1].1)}</p>
            }
            .into_any()
        })
    };

    view! {
        <section class="card">
            <p class="eyebrow"><Icon name="activity" size=16/>"LAST 7 DAYS"</p>
            <h2>"Small steps add up."</h2>
        </section>
        {charts}
        <section class="two-col">
            <div class="card"><h4>"Weight"</h4>{weight_line}</div>
            <div class="card">
                <h4>"Workout history"</h4>
                {move || store.0.with(|d| {
                    if d.workouts.is_empty() {
                        view! { <p class="muted">"No sessions yet."</p> }.into_any()
                    } else {
                        view! { <ul class="meal-list">{d.workouts.iter().rev().take(10).map(|w| view! {
                            <li><span class="pill">{w.date.clone()}</span><strong>{w.title.clone()}</strong><span class="muted">{format!("{} exercises · {} min", w.exercises.len(), w.minutes)}</span></li>
                        }).collect_view()}</ul> }.into_any()
                    }
                })}
            </div>
        </section>
    }
}
