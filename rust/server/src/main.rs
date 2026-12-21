//! Chinnu HealthAI server: Axum API + static host for the Leptos frontend.

mod auth;
mod config;
mod error;
mod nvidia;
mod ratelimit;
mod routes;
mod security;
mod supabase;

use std::{net::SocketAddr, sync::Arc, time::Duration};

use axum::{
    extract::DefaultBodyLimit,
    http::{header, HeaderValue, Method},
    middleware,
    routing::{get, post},
    Router,
};
use tower_http::{
    cors::{AllowOrigin, CorsLayer},
    services::{ServeDir, ServeFile},
    set_header::SetResponseHeaderLayer,
    trace::TraceLayer,
};
use tracing_subscriber::EnvFilter;

use crate::{auth::JwtVerifier, config::Config, nvidia::Nvidia, ratelimit::Limits, supabase::Supabase};

#[derive(Clone)]
pub struct AppState {
    pub supabase: Option<Arc<Supabase>>,
    pub verifier: Option<Arc<JwtVerifier>>,
    pub nvidia: Option<Arc<Nvidia>>,
    pub limits: Arc<Limits>,
}

fn api_router(state: AppState) -> Router {
    let image_routes = Router::new()
        .route("/api/food-recognize", post(routes::ai::food_recognize))
        .route("/api/coach-vision", post(routes::ai::coach_vision))
        // Images get a little more room than the 2 MB default.
        .layer(DefaultBodyLimit::max(2 * 1024 * 1024));

    Router::new()
        .route("/api/health", get(routes::meta::health))
        .route("/api/config", get(routes::meta::public_config))
        .route("/api/food-search", get(routes::meta::food_search))
        .route("/api/agent", post(routes::ai::agent))
        .route("/api/meals", get(routes::data::list_meals).post(routes::data::add_meal))
        // Old path kept so existing clients keep working.
        .route("/api/meals-store", get(routes::data::list_meals).post(routes::data::add_meal))
        .route("/api/state", get(routes::data::get_state).put(routes::data::put_state))
        .route("/api/export-user-data", post(routes::data::export_user_data))
        .route("/api/delete-user-data", post(routes::data::delete_user_data))
        .layer(DefaultBodyLimit::max(shared::limits::STATE_MAX_BYTES + 16 * 1024))
        .merge(image_routes)
        .fallback(|| async { error::AppError::BadRequest("Unknown API route") })
        .route_layer(middleware::from_fn_with_state(state.clone(), ratelimit::ip_limit))
        .with_state(state)
}

/// Trunk's hashed files never change, so they can be cached forever. Everything
/// else (index.html and the SPA fallback) must be revalidated, otherwise the
/// browser keeps an old page together with its old Content-Security-Policy.
fn static_cache_headers<B>(mut res: axum::http::Response<B>) -> axum::http::Response<B> {
    let is_html = res
        .headers()
        .get(header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .is_some_and(|v| v.starts_with("text/html"));
    let value = if is_html || !res.status().is_success() { "no-cache" } else { "public, max-age=31536000, immutable" };
    res.headers_mut().insert(header::CACHE_CONTROL, HeaderValue::from_static(value));
    res
}

fn cors(cfg: &Config) -> CorsLayer {
    let origins: Vec<HeaderValue> = cfg.allowed_origins.iter().filter_map(|o| o.parse().ok()).collect();
    CorsLayer::new()
        .allow_origin(AllowOrigin::list(origins))
        .allow_methods([Method::GET, Method::POST, Method::PUT])
        .allow_headers([header::AUTHORIZATION, header::CONTENT_TYPE])
        .max_age(Duration::from_secs(600))
}

#[tokio::main]
async fn main() {
    let _ = dotenvy::dotenv();
    tracing_subscriber::fmt()
        .with_env_filter(EnvFilter::try_from_default_env().unwrap_or_else(|_| EnvFilter::new("info")))
        .json()
        .init();

    let cfg = match Config::from_env() {
        Ok(c) => c,
        Err(e) => {
            tracing::error!("config error: {e}");
            std::process::exit(1);
        }
    };

    let http = reqwest::Client::builder()
        .https_only(!cfg.supabase_url.as_deref().is_some_and(|u| u.starts_with("http://")))
        .connect_timeout(Duration::from_secs(5))
        .user_agent("chinnu-healthai-server")
        .build()
        .expect("http client");

    let supabase = match (&cfg.supabase_url, &cfg.supabase_anon_key) {
        (Some(url), Some(anon)) => Some(Arc::new(Supabase::new(http.clone(), url.clone(), anon.clone(), cfg.supabase_service_role_key.clone()))),
        _ => {
            tracing::warn!("SUPABASE_URL / SUPABASE_ANON_KEY not set: sign-in and cloud sync are off");
            None
        }
    };
    let verifier = cfg
        .supabase_url
        .as_ref()
        .map(|u| Arc::new(JwtVerifier::new(u, cfg.supabase_jwt_secret.as_deref(), http.clone())));
    let nvidia = Nvidia::new(http.clone(), cfg.nvidia_keys.clone(), cfg.nvidia_chat_model.clone(), cfg.nvidia_vision_model.clone()).map(Arc::new);
    if nvidia.is_none() {
        tracing::warn!("no NVIDIA_API_KEY set: AI coach, food photo and camera cues are off");
    }
    if cfg.allowed_origins.is_empty() {
        tracing::warn!("ALLOWED_ORIGINS is empty: cross-origin browser calls are refused (same-origin still works)");
    }

    let state = AppState { supabase, verifier, nvidia, limits: Limits::new(cfg.trusted_proxy_hops) };

    // Static frontend with SPA fallback; precompressed files are used when present.
    let index = format!("{}/index.html", cfg.dist_dir);
    let index_html = std::fs::read_to_string(&index).unwrap_or_else(|_| {
        tracing::warn!("{index} not found: build the frontend with `trunk build --release` in frontend/");
        String::new()
    });
    let script_hashes = security::inline_script_hashes(&index_html);
    let statics = ServeDir::new(&cfg.dist_dir)
        .precompressed_gzip()
        .precompressed_br()
        .fallback(ServeFile::new(&index));

    let statics = tower::ServiceBuilder::new().map_response(static_cache_headers).service(statics);
    let api = api_router(state).layer(SetResponseHeaderLayer::overriding(header::CACHE_CONTROL, HeaderValue::from_static("no-store")));
    let mut app = api.fallback_service(statics).layer(cors(&cfg)).layer(TraceLayer::new_for_http());
    for (name, value) in security::headers(&script_hashes, cfg.supabase_url.as_deref()) {
        app = app.layer(SetResponseHeaderLayer::overriding(name, value));
    }

    let addr = SocketAddr::from(([0, 0, 0, 0], cfg.port));
    let listener = tokio::net::TcpListener::bind(addr).await.expect("bind");
    tracing::info!("listening on {addr}");
    axum::serve(listener, app.into_make_service_with_connect_info::<SocketAddr>())
        .with_graceful_shutdown(async {
            let _ = tokio::signal::ctrl_c().await;
        })
        .await
        .expect("server");
}
