use leptos::{prelude::*, task::spawn_local};
use shared::{AgentRequest, AgentResponse, ChatMessage, ChatRole};

use crate::{
    api::{self, use_auth},
    components::icons::Icon,
    state::{self, use_store},
};

const PROMPTS: [&str; 4] = [
    "What should I eat after today's workout?",
    "Give me a 20-minute home workout",
    "How can I sleep better this week?",
    "Am I eating enough protein today?",
];

#[component]
pub fn Coach() -> impl IntoView {
    let store = use_store();
    let auth = use_auth();
    let input = RwSignal::new(String::new());
    let busy = RwSignal::new(false);
    let error = RwSignal::new(String::new());

    let send = move |text: String| {
        let text = text.trim().chars().take(shared::limits::CHAT_MAX_CHARS).collect::<String>();
        if text.is_empty() || busy.get_untracked() {
            return;
        }
        error.set(String::new());
        input.set(String::new());
        store.0.update(|d| d.chat.push(ChatMessage { role: ChatRole::User, content: text }));
        let (messages, context) = store.0.with_untracked(|d| {
            let day = state::today();
            let t = d.targets();
            let (kcal, protein) = d.eaten(&day);
            let msgs: Vec<ChatMessage> = d.chat.iter().rev().take(shared::limits::CHAT_MAX_MESSAGES).rev().cloned().collect();
            let ctx = serde_json::json!({
                "profile": d.profile.as_ref().map(|p| serde_json::json!({"age": p.age, "sex": p.sex, "height_cm": p.height_cm, "weight_kg": p.weight_kg, "goal": p.goal, "level": p.level, "equipment": p.equipment})),
                "today": {"kcal_eaten": kcal, "kcal_target": t.calories, "protein_eaten": protein, "protein_target": t.protein,
                          "water_glasses": d.water.get(&day), "steps": d.steps.get(&day), "sleep_hours": d.sleep.get(&day)},
                "planned_exercises": d.plan_for(state::weekday()),
            });
            (msgs, ctx)
        });
        busy.set(true);
        spawn_local(async move {
            let res = async {
                let token = api::ai_token(auth).await?;
                api::post_json::<_, AgentResponse>("/api/agent", &AgentRequest { messages, context }, Some(&token)).await
            }
            .await;
            busy.set(false);
            match res {
                Ok(r) => store.0.update(|d| d.chat.push(ChatMessage { role: ChatRole::Assistant, content: r.reply })),
                Err(e) => error.set(e),
            }
        });
    };

    view! {
        <section class="card coach">
            <div class="coach-head">
                <div>
                    <p class="eyebrow"><Icon name="bot" size=16/>"AI COACH"</p>
                    <h2>"Ask Chinnu anything about training, food or recovery."</h2>
                    <p class="muted small">"General wellness guidance, not medical advice. Your profile and today's totals are sent with each question. Needs sign-in."</p>
                </div>
                <button class="btn small" on:click=move |_| store.0.update(|d| d.chat.clear())>"Clear chat"</button>
            </div>
            <Show when=move || auth.ai.get() == Some(false)><p class="warn">{api::AI_OFF}</p></Show>
            <div class="chat">
                {move || store.0.with(|d| d.chat.iter().map(|m| {
                    let cls = if m.role == ChatRole::User { "bubble me" } else { "bubble" };
                    view! { <div class=cls>{m.content.clone()}</div> }
                }).collect_view())}
                <Show when=move || busy.get()><div class="bubble typing">"Thinking…"</div></Show>
            </div>
            <Show when=move || store.0.with(|d| d.chat.is_empty())>
                <div class="chips">
                    {PROMPTS.iter().map(|p| view! { <button class="chip light" on:click=move |_| send(p.to_string())>{*p}</button> }).collect_view()}
                </div>
            </Show>
            <p class="status">{move || error.get()}</p>
            <form class="chat-input" on:submit=move |ev| { ev.prevent_default(); send(input.get_untracked()) }>
                <input type="text" maxlength="2000" placeholder="Type a question" prop:value=move || input.get() on:input=move |ev| input.set(event_target_value(&ev))/>
                <button class="btn primary" type="submit" disabled=move || busy.get()><Icon name="send"/></button>
            </form>
        </section>
    }
}
