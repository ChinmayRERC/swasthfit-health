use axum::{
    extract::{Query, State},
    Json,
};
use serde::Deserialize;
use shared::{HealthResponse, OwnedFoodItem, PublicConfig};

use crate::AppState;

pub async fn health(State(st): State<AppState>) -> Json<HealthResponse> {
    Json(HealthResponse { status: "ok".into(), supabase: st.supabase.is_some(), ai: st.nvidia.is_some() })
}

/// Only public values: the Supabase URL and anon key are designed to be in the browser.
pub async fn public_config(State(st): State<AppState>) -> Json<PublicConfig> {
    Json(PublicConfig {
        supabase_url: st.supabase.as_ref().map(|s| s.url.clone()),
        supabase_anon_key: st.supabase.as_ref().map(|s| s.anon_key.clone()),
    })
}

#[derive(Deserialize)]
pub struct SearchQuery {
    #[serde(default)]
    q: String,
}

pub async fn food_search(Query(q): Query<SearchQuery>) -> Json<Vec<OwnedFoodItem>> {
    let query: String = q.q.chars().take(60).collect();
    Json(shared::foods::search(&query, 20).into_iter().map(OwnedFoodItem::from).collect())
}
