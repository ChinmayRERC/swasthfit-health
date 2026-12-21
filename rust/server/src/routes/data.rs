//! User data endpoints. Identity is the verified JWT `sub`; queries run with
//! the user's own token so Postgres RLS enforces isolation, and we also filter
//! by user_id explicitly as a second guard.

use axum::{
    extract::{Query, State},
    http::StatusCode,
    Json,
};
use reqwest::Method;
use serde::Deserialize;
use serde_json::{json, Value};
use shared::{limits, DeleteRequest, NewMeal, StoredMeal};

use crate::{
    auth::AuthUser,
    error::{AppError, AppResult},
    supabase::Supabase,
    AppState,
};

const MEAL_COLUMNS: &str = "id,meal_type,name,calories,protein,carbs,fat,fiber,quantity,source,created_at";

fn sb(st: &AppState) -> AppResult<&Supabase> {
    st.supabase.as_deref().ok_or(AppError::NotConfigured)
}

async fn ok_json<T: serde::de::DeserializeOwned>(res: reqwest::Response) -> AppResult<T> {
    let status = res.status();
    if !status.is_success() {
        let body = res.text().await.unwrap_or_default();
        return Err(AppError::Upstream(format!("supabase {status}: {}", body.chars().take(300).collect::<String>())));
    }
    Ok(res.json().await?)
}

async fn ok_empty(res: reqwest::Response) -> AppResult<()> {
    let status = res.status();
    if !status.is_success() {
        let body = res.text().await.unwrap_or_default();
        return Err(AppError::Upstream(format!("supabase {status}: {}", body.chars().take(300).collect::<String>())));
    }
    Ok(())
}

#[derive(Deserialize)]
pub struct ListQuery {
    limit: Option<u32>,
}

pub async fn list_meals(State(st): State<AppState>, user: AuthUser, Query(q): Query<ListQuery>) -> AppResult<Json<Vec<StoredMeal>>> {
    let limit = q.limit.unwrap_or(100).clamp(1, 500);
    let path = format!("meals?select={MEAL_COLUMNS}&user_id=eq.{}&order=created_at.desc&limit={limit}", user.id);
    let res = sb(&st)?.rest(Method::GET, &path, &user.token).send().await?;
    Ok(Json(ok_json(res).await?))
}

pub async fn add_meal(State(st): State<AppState>, user: AuthUser, Json(meal): Json<NewMeal>) -> AppResult<(StatusCode, Json<Vec<StoredMeal>>)> {
    meal.validate().map_err(AppError::BadRequest)?;
    let mut row = serde_json::to_value(&meal).map_err(|e| AppError::Internal(e.to_string()))?;
    row["user_id"] = json!(user.id);
    row["name"] = json!(meal.name.trim());
    let res = sb(&st)?
        .rest(Method::POST, &format!("meals?select={MEAL_COLUMNS}"), &user.token)
        .header("Prefer", "return=representation")
        .json(&row)
        .send()
        .await?;
    tracing::info!(user_id = %user.id, action = "meal_insert", "data write");
    Ok((StatusCode::CREATED, Json(ok_json(res).await?)))
}

pub async fn get_state(State(st): State<AppState>, user: AuthUser) -> AppResult<Json<Value>> {
    let res = sb(&st)?
        .rest(Method::GET, &format!("health_state?select=state,updated_at&user_id=eq.{}", user.id), &user.token)
        .send()
        .await?;
    let rows: Vec<Value> = ok_json(res).await?;
    Ok(Json(rows.into_iter().next().unwrap_or(Value::Null)))
}

pub async fn put_state(State(st): State<AppState>, user: AuthUser, Json(state): Json<Value>) -> AppResult<StatusCode> {
    if !state.is_object() {
        return Err(AppError::BadRequest("State must be an object"));
    }
    if serde_json::to_vec(&state).map(|v| v.len()).unwrap_or(usize::MAX) > limits::STATE_MAX_BYTES {
        return Err(AppError::BadRequest("State is too large"));
    }
    let res = sb(&st)?
        .rest(Method::POST, "health_state?on_conflict=user_id", &user.token)
        .header("Prefer", "resolution=merge-duplicates,return=minimal")
        .json(&json!({"user_id": user.id, "state": state}))
        .send()
        .await?;
    ok_empty(res).await?;
    tracing::info!(user_id = %user.id, action = "state_upsert", "data write");
    Ok(StatusCode::NO_CONTENT)
}

/// GDPR / DPDP export of everything stored for the caller.
pub async fn export_user_data(State(st): State<AppState>, user: AuthUser) -> AppResult<Json<Value>> {
    let s = sb(&st)?;
    let meals: Vec<Value> = ok_json(
        s.rest(Method::GET, &format!("meals?select=*&user_id=eq.{}&order=created_at.asc", user.id), &user.token).send().await?,
    )
    .await?;
    let state: Vec<Value> =
        ok_json(s.rest(Method::GET, &format!("health_state?select=*&user_id=eq.{}", user.id), &user.token).send().await?).await?;
    tracing::info!(user_id = %user.id, action = "export", "data access");
    Ok(Json(json!({"user_id": user.id, "meals": meals, "health_state": state.into_iter().next()})))
}

/// Deletes the caller's rows, then (if a service key is configured) their auth account.
pub async fn delete_user_data(State(st): State<AppState>, user: AuthUser, Json(req): Json<DeleteRequest>) -> AppResult<Json<Value>> {
    if req.confirm != "DELETE" {
        return Err(AppError::BadRequest("Confirm with the word DELETE"));
    }
    let s = sb(&st)?;
    ok_empty(s.rest(Method::DELETE, &format!("meals?user_id=eq.{}", user.id), &user.token).send().await?).await?;
    ok_empty(s.rest(Method::DELETE, &format!("health_state?user_id=eq.{}", user.id), &user.token).send().await?).await?;
    let account_deleted = s.delete_auth_user(&user.id).await?;
    tracing::info!(user_id = %user.id, action = "delete_all", account_deleted, "data delete");
    Ok(Json(json!({"deleted": true, "account_deleted": account_deleted})))
}
