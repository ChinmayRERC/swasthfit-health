pub mod coach;
pub mod explore;
pub mod profile;
pub mod progress;
pub mod routine;
pub mod today;
pub mod workout;
pub mod yoga;

use leptos::prelude::*;
use leptos_router::components::A;

#[component]
pub fn NotFound() -> impl IntoView {
    view! {
        <section class="card">
            <h2>"Page not found"</h2>
            <A href="/" attr:class="link">"Back to Today"</A>
        </section>
    }
}
