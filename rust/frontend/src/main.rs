mod api;
mod components;
mod library;
mod media;
mod pages;
mod state;
mod sync;

use leptos::prelude::*;
use leptos_router::{
    components::{Route, Router, Routes},
    path,
};

use components::layout::Shell;

#[component]
fn App() -> impl IntoView {
    let store = state::provide_store();
    let auth = api::provide_auth();
    sync::provide_sync(store, auth);
    view! {
        <Router>
            <Shell>
                <Routes fallback=|| view! { <pages::NotFound/> }>
                    <Route path=path!("/") view=pages::today::Today/>
                    <Route path=path!("/yoga") view=pages::yoga::Yoga/>
                    <Route path=path!("/routine") view=pages::routine::Routine/>
                    <Route path=path!("/explore") view=pages::explore::Explore/>
                    <Route path=path!("/workout") view=pages::workout::Workout/>
                    <Route path=path!("/coach") view=pages::coach::Coach/>
                    <Route path=path!("/progress") view=pages::progress::Progress/>
                    <Route path=path!("/profile") view=pages::profile::ProfilePage/>
                </Routes>
            </Shell>
        </Router>
    }
}

fn main() {
    console_error_panic_hook::set_once();
    mount_to_body(App);
}
