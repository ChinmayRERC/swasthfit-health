//! One error type for every handler. Clients only ever see a short, generic
//! message; the real cause is logged on the server (audit IQ3 / error leakage).

use axum::{
    http::StatusCode,
    response::{IntoResponse, Response},
    Json,
};
use shared::ErrorBody;

#[derive(Debug)]
pub enum AppError {
    BadRequest(&'static str),
    Unauthorized,
    TooManyRequests,
    NotConfigured,
    /// An upstream service (NVIDIA, Supabase) failed. Detail is logged, not returned.
    Upstream(String),
    Internal(String),
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        let (status, msg) = match &self {
            AppError::BadRequest(m) => (StatusCode::BAD_REQUEST, *m),
            AppError::Unauthorized => (StatusCode::UNAUTHORIZED, "Sign in to use this feature"),
            AppError::TooManyRequests => (StatusCode::TOO_MANY_REQUESTS, "Too many requests, please try again shortly"),
            AppError::NotConfigured => (StatusCode::SERVICE_UNAVAILABLE, "This feature is not available right now"),
            AppError::Upstream(detail) => {
                tracing::warn!(error = %detail, "upstream failure");
                (StatusCode::BAD_GATEWAY, "The service is busy, please try again")
            }
            AppError::Internal(detail) => {
                tracing::error!(error = %detail, "internal error");
                (StatusCode::INTERNAL_SERVER_ERROR, "Something went wrong")
            }
        };
        (status, Json(ErrorBody { error: msg.to_string() })).into_response()
    }
}

impl From<reqwest::Error> for AppError {
    fn from(e: reqwest::Error) -> Self {
        // reqwest errors can include URLs; keep them in logs only.
        AppError::Upstream(e.without_url().to_string())
    }
}

pub type AppResult<T> = Result<T, AppError>;
