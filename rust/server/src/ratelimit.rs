//! Rate limits (audit S2 / C2): every /api call is limited per client IP, and
//! the paid AI endpoints are additionally limited per signed-in user.

use std::{
    net::{IpAddr, SocketAddr},
    num::NonZeroU32,
    sync::Arc,
    time::Duration,
};

use axum::{
    extract::{ConnectInfo, Request, State},
    http::HeaderMap,
    middleware::Next,
    response::{IntoResponse, Response},
};
use governor::{DefaultKeyedRateLimiter, Quota, RateLimiter};

use crate::{error::AppError, AppState};

pub struct Limits {
    pub ip: DefaultKeyedRateLimiter<IpAddr>,
    pub ai_user: DefaultKeyedRateLimiter<String>,
    pub proxy_hops: usize,
}

fn per_minute(n: u32) -> Quota {
    Quota::per_minute(NonZeroU32::new(n).expect("non-zero"))
}

impl Limits {
    pub fn new(proxy_hops: usize) -> Arc<Self> {
        let limits = Arc::new(Limits {
            ip: RateLimiter::keyed(per_minute(100)),
            ai_user: RateLimiter::keyed(per_minute(10)),
            proxy_hops,
        });
        // Drop idle keys so memory stays bounded.
        let l = limits.clone();
        tokio::spawn(async move {
            let mut tick = tokio::time::interval(Duration::from_secs(60));
            loop {
                tick.tick().await;
                l.ip.retain_recent();
                l.ai_user.retain_recent();
            }
        });
        limits
    }

    pub fn check_ai(&self, user_id: &str) -> Result<(), AppError> {
        self.ai_user.check_key(&user_id.to_string()).map_err(|_| AppError::TooManyRequests)
    }
}

/// The client address. With `TRUSTED_PROXY_HOPS=n`, take the n-th entry from
/// the right of X-Forwarded-For (entries left of that can be forged by the client).
pub fn client_ip(headers: &HeaderMap, peer: SocketAddr, hops: usize) -> IpAddr {
    if hops == 0 {
        return peer.ip();
    }
    let xff: Vec<&str> = headers
        .get_all("x-forwarded-for")
        .iter()
        .filter_map(|v| v.to_str().ok())
        .flat_map(|v| v.split(','))
        .map(str::trim)
        .collect();
    xff.len()
        .checked_sub(hops)
        .and_then(|i| xff.get(i))
        .and_then(|s| s.parse().ok())
        .unwrap_or(peer.ip())
}

pub async fn ip_limit(
    State(state): State<AppState>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    req: Request,
    next: Next,
) -> Response {
    let ip = client_ip(req.headers(), peer, state.limits.proxy_hops);
    if state.limits.ip.check_key(&ip).is_err() {
        return AppError::TooManyRequests.into_response();
    }
    next.run(req).await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn xff_uses_rightmost_trusted_hop() {
        let peer: SocketAddr = "10.0.0.1:5000".parse().unwrap();
        let mut h = HeaderMap::new();
        h.insert("x-forwarded-for", "1.1.1.1, 203.0.113.7".parse().unwrap());
        assert_eq!(client_ip(&h, peer, 0), peer.ip());
        assert_eq!(client_ip(&h, peer, 1), "203.0.113.7".parse::<IpAddr>().unwrap());
        assert_eq!(client_ip(&h, peer, 5), peer.ip());
    }
}
