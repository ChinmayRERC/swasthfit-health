//! Simple stroke icons drawn for this app (24x24 grid).

use leptos::prelude::*;

fn path(name: &str) -> &'static str {
    match name {
        "home" => "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
        "yoga" => "M12 4a2 2 0 1 0 0 .01M12 8v6M6 10l6 2 6-2M8 20l4-6 4 6",
        "calendar" => "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h3M13 14h3M8 17h3",
        "search" => "M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14zM16.5 16.5L21 21",
        "dumbbell" => "M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10",
        "bot" => "M5 9h14v10H5zM12 5v4M9 14h.01M15 14h.01M3 13v3M21 13v3",
        "activity" => "M3 12h4l3-8 4 16 3-8h4",
        "user" => "M12 4a4 4 0 1 0 0 8a4 4 0 0 0 0-8zM4 21c1-4 4-6 8-6s7 2 8 6",
        "sparkle" => "M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z",
        "plus" => "M12 5v14M5 12h14",
        "play" => "M7 4l13 8-13 8z",
        "arrow" => "M5 12h14M13 6l6 6-6 6",
        "flame" => "M12 3c3 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-5 3-7 1 2 2 3 3 3 0-3-1-5 0-7z",
        "drop" => "M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z",
        "foot" => "M9 4c2 0 3 2 3 5s-1 5-3 5-3-2-3-5 1-5 3-5zM15 12c2 0 3 2 3 4s-1 4-3 4-3-2-3-4 1-4 3-4z",
        "moon" => "M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z",
        "scale" => "M4 6h16v14H4zM9 10a3 3 0 0 1 6 0M12 10l1-1",
        "camera" => "M4 8h4l2-3h4l2 3h4v11H4zM12 10a3 3 0 1 0 0 6a3 3 0 0 0 0-6z",
        "cloud-off" => "M3 3l18 18M7 18h10a4 4 0 0 0 1-7.9M6.5 9.5A4 4 0 0 0 7 18M10 6a6 6 0 0 1 7 3",
        "cloud" => "M7 18h10a4 4 0 0 0 0-8 6 6 0 0 0-11.6 1.5A3.5 3.5 0 0 0 7 18z",
        "check" => "M5 12l5 5 9-10",
        "film" => "M4 5h16v14H4zM8 5v14M16 5v14M4 9h4M4 15h4M16 9h4M16 15h4",
        "x" => "M6 6l12 12M18 6L6 18",
        "send" => "M4 12l16-8-6 16-2-6z",
        "heart" => "M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10zM8 12h2l1-2 2 4 1-2h2",
        _ => "M12 12h.01",
    }
}

#[component]
pub fn Icon(#[prop(into)] name: String, #[prop(default = 20)] size: u32) -> impl IntoView {
    view! {
        <svg class="icon" width=size height=size viewBox="0 0 24 24" fill="none" stroke="currentColor"
            stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d=path(&name)/>
        </svg>
    }
}
