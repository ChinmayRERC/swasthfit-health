//! Pictures, GIFs and demo videos for exercises (see `media.rs`).

use leptos::prelude::*;

use super::icons::Icon;
use crate::media::{self, Media};

/// Card thumbnail with a small tag saying what kind of motion is available.
#[component]
pub fn ExerciseThumb(id: &'static str, #[prop(into)] alt: String) -> impl IntoView {
    match media::media(id) {
        Some(m) => {
            let tag = if m.gif.is_some() {
                Some(view! { <span class="media-tag blue"><Icon name="play" size=10/>" GIF"</span> }.into_any())
            } else if m.video.is_some() {
                Some(view! { <span class="media-tag"><Icon name="film" size=12/>" VIDEO"</span> }.into_any())
            } else if m.photos.len() > 1 {
                Some(view! { <span class="media-tag">"2 FRAMES"</span> }.into_any())
            } else {
                None
            };
            view! { <div class="ex-thumb"><img src=m.thumb() alt=alt loading="lazy"/>{tag}</div> }.into_any()
        }
        None => view! { <div class="ex-thumb empty"><Icon name="dumbbell" size=34/></div> }.into_any(),
    }
}

#[derive(Clone, Copy, PartialEq)]
enum Tab {
    Motion,
    Photos,
    Video,
}

/// Motion view: the GIF, or start/end pictures that alternate, plus a video tab.
#[component]
pub fn MediaViewer(id: &'static str, #[prop(into)] name: String, #[prop(optional)] dark: bool) -> impl IntoView {
    let Some(m) = media::media(id) else {
        return ().into_any();
    };
    let m: &'static Media = m;
    let has_motion = m.gif.is_some() || m.photos.len() > 1;
    let tab = RwSignal::new(if has_motion { Tab::Motion } else { Tab::Photos });
    let name = StoredValue::new(name);
    let tab_count = usize::from(has_motion) + usize::from(!m.photos.is_empty()) + usize::from(m.video.is_some());
    let seg = move |t: Tab| move || if tab.get() == t { "seg active" } else { "seg" };

    let stage = move || match tab.get() {
        Tab::Motion => match m.gif {
            Some(g) => view! { <div class="stage"><img src=g alt=name.get_value()/></div> }.into_any(),
            None => view! {
                <div class="stage flip">
                    <img src=m.photos[0] alt=format!("{} start", name.get_value())/>
                    <img class="f2" src=m.photos.get(1).copied().unwrap_or(m.photos[0]) alt=format!("{} end", name.get_value())/>
                </div>
            }
            .into_any(),
        },
        Tab::Photos => view! {
            <div class="stage photos">{m.photos.iter().map(|p| view! { <img src=*p alt=name.get_value()/> }).collect_view()}</div>
        }
        .into_any(),
        Tab::Video => view! {
            <div class="stage video">
                <video src=m.video.unwrap_or_default() controls=true autoplay=true muted=true loop=true playsinline=true></video>
            </div>
        }
        .into_any(),
    };

    view! {
        <div class=if dark { "media-viewer dark" } else { "media-viewer" }>
            {stage}
            <div class="media-tabs" hidden=tab_count < 2>
                {has_motion.then(|| view! { <button class=seg(Tab::Motion) on:click=move |_| tab.set(Tab::Motion)><Icon name="play" size=12/>" Motion"</button> })}
                {(!m.photos.is_empty()).then(|| view! { <button class=seg(Tab::Photos) on:click=move |_| tab.set(Tab::Photos)>{format!("Photos ({})", m.photos.len())}</button> })}
                {m.video.is_some().then(|| view! { <button class=seg(Tab::Video) on:click=move |_| tab.set(Tab::Video)><Icon name="film" size=14/>" Video"</button> })}
            </div>
            <a class="credit" href=m.source target="_blank" rel="noopener noreferrer">{m.credit_line()}</a>
        </div>
    }
    .into_any()
}
