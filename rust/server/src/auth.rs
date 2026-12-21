//! Supabase JWT verification. User identity comes only from a verified token,
//! never from a `userId` in the body or query string (audit S3 / C3).

use std::time::{Duration, Instant};

use axum::{extract::FromRequestParts, http::request::Parts};
use jsonwebtoken::{decode, decode_header, jwk::JwkSet, Algorithm, DecodingKey, Validation};
use serde::Deserialize;
use tokio::sync::RwLock;

use crate::{error::AppError, AppState};

#[derive(Debug, Deserialize)]
struct Claims {
    sub: String,
    #[serde(default)]
    role: Option<String>,
}

pub struct JwtVerifier {
    issuer: String,
    jwks_url: String,
    hs_secret: Option<DecodingKey>,
    http: reqwest::Client,
    jwks: RwLock<Option<(Instant, JwkSet)>>,
    last_refresh: RwLock<Option<Instant>>,
}

const JWKS_TTL: Duration = Duration::from_secs(600);
const JWKS_MIN_REFRESH: Duration = Duration::from_secs(30);

impl JwtVerifier {
    pub fn new(supabase_url: &str, hs_secret: Option<&str>, http: reqwest::Client) -> Self {
        JwtVerifier {
            issuer: format!("{supabase_url}/auth/v1"),
            jwks_url: format!("{supabase_url}/auth/v1/.well-known/jwks.json"),
            hs_secret: hs_secret.map(|s| DecodingKey::from_secret(s.as_bytes())),
            http,
            jwks: RwLock::new(None),
            last_refresh: RwLock::new(None),
        }
    }

    async fn refresh_jwks(&self) -> Result<(), AppError> {
        {
            let last = self.last_refresh.read().await;
            if last.is_some_and(|t| t.elapsed() < JWKS_MIN_REFRESH) {
                return Ok(());
            }
        }
        *self.last_refresh.write().await = Some(Instant::now());
        let set: JwkSet = self
            .http
            .get(&self.jwks_url)
            .timeout(Duration::from_secs(5))
            .send()
            .await?
            .error_for_status()?
            .json()
            .await?;
        *self.jwks.write().await = Some((Instant::now(), set));
        Ok(())
    }

    async fn key_for(&self, kid: &str) -> Result<DecodingKey, AppError> {
        for attempt in 0..2 {
            {
                let cache = self.jwks.read().await;
                if let Some((at, set)) = cache.as_ref() {
                    if attempt > 0 || at.elapsed() < JWKS_TTL {
                        if let Some(jwk) = set.find(kid) {
                            return DecodingKey::from_jwk(jwk).map_err(|_| AppError::Unauthorized);
                        }
                    }
                }
            }
            if attempt == 0 {
                self.refresh_jwks().await?;
            }
        }
        Err(AppError::Unauthorized)
    }

    /// Returns the user id (`sub`) of a valid, unexpired, user-audience token.
    pub async fn verify(&self, token: &str) -> Result<String, AppError> {
        let header = decode_header(token).map_err(|_| AppError::Unauthorized)?;
        // The key is chosen by algorithm family, so an HS256 token can never be
        // checked against a public key (no algorithm confusion).
        let key = match header.alg {
            Algorithm::HS256 => self.hs_secret.clone().ok_or(AppError::Unauthorized)?,
            Algorithm::ES256 | Algorithm::RS256 => {
                let kid = header.kid.as_deref().ok_or(AppError::Unauthorized)?;
                self.key_for(kid).await?
            }
            _ => return Err(AppError::Unauthorized),
        };
        let mut v = Validation::new(header.alg);
        v.set_audience(&["authenticated"]);
        v.set_issuer(&[&self.issuer]);
        v.set_required_spec_claims(&["exp", "sub", "aud", "iss"]);
        v.leeway = 30;
        let data = decode::<Claims>(token, &key, &v).map_err(|_| AppError::Unauthorized)?;
        if data.claims.role.as_deref() != Some("authenticated") || !looks_like_uuid(&data.claims.sub) {
            return Err(AppError::Unauthorized);
        }
        Ok(data.claims.sub)
    }
}

fn looks_like_uuid(s: &str) -> bool {
    s.len() == 36 && s.chars().all(|c| c.is_ascii_hexdigit() || c == '-')
}

/// A signed-in user. Add this extractor to a handler to require sign-in.
pub struct AuthUser {
    pub id: String,
    /// The caller's own access token, forwarded to Supabase so Postgres RLS
    /// applies to every query (no service-role key on user data paths).
    pub token: String,
}

impl FromRequestParts<AppState> for AuthUser {
    type Rejection = AppError;

    async fn from_request_parts(parts: &mut Parts, state: &AppState) -> Result<Self, Self::Rejection> {
        let verifier = state.verifier.as_ref().ok_or(AppError::NotConfigured)?;
        let token = parts
            .headers
            .get(http::header::AUTHORIZATION)
            .and_then(|v| v.to_str().ok())
            .and_then(|v| v.strip_prefix("Bearer "))
            .map(str::trim)
            .filter(|t| !t.is_empty() && t.len() < 8192)
            .ok_or(AppError::Unauthorized)?;
        let id = verifier.verify(token).await?;
        Ok(AuthUser { id, token: token.to_string() })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use jsonwebtoken::{encode, EncodingKey, Header};
    use serde_json::json;

    fn now() -> u64 {
        std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_secs()
    }

    fn verifier() -> JwtVerifier {
        JwtVerifier::new("https://x.supabase.co", Some("test-secret"), reqwest::Client::new())
    }

    fn token(claims: serde_json::Value, secret: &str) -> String {
        encode(&Header::new(Algorithm::HS256), &claims, &EncodingKey::from_secret(secret.as_bytes())).unwrap()
    }

    const SUB: &str = "6f1c2a7e-0000-4000-8000-000000000001";

    #[tokio::test]
    async fn accepts_valid_token() {
        let t = token(json!({"sub": SUB, "aud": "authenticated", "role": "authenticated", "iss": "https://x.supabase.co/auth/v1", "exp": now() + 600}), "test-secret");
        assert_eq!(verifier().verify(&t).await.unwrap(), SUB);
    }

    #[tokio::test]
    async fn rejects_bad_tokens() {
        let v = verifier();
        let base = json!({"sub": SUB, "aud": "authenticated", "role": "authenticated", "iss": "https://x.supabase.co/auth/v1", "exp": now() + 600});
        // wrong secret
        assert!(v.verify(&token(base.clone(), "other")).await.is_err());
        // expired
        let mut c = base.clone();
        c["exp"] = json!(now() - 3600);
        assert!(v.verify(&token(c, "test-secret")).await.is_err());
        // anon role
        let mut c = base.clone();
        c["role"] = json!("anon");
        assert!(v.verify(&token(c, "test-secret")).await.is_err());
        // wrong issuer
        let mut c = base.clone();
        c["iss"] = json!("https://evil.example/auth/v1");
        assert!(v.verify(&token(c, "test-secret")).await.is_err());
        // garbage
        assert!(v.verify("not-a-jwt").await.is_err());
    }
}

#[cfg(test)]
mod jwks_tests {
    #[test]
    fn parses_supabase_es256_jwks() {
        let raw = r#"{"keys":[{"alg":"ES256","crv":"P-256","ext":true,"key_ops":["verify"],"kid":"a7aeb249-0004-401e-9c1d-02bf084b9f5b","kty":"EC","use":"sig","x":"gYApjGpw5qUUUtpmzg3tPfIUXsdAcksdzsf2Bgqiu4U","y":"-ozFnaVaaq0n8VxuG99wy32yBCgZ_42WFxDdrrLpGMM"}]}"#;
        let set: jsonwebtoken::jwk::JwkSet = serde_json::from_str(raw).unwrap();
        let jwk = set.find("a7aeb249-0004-401e-9c1d-02bf084b9f5b").unwrap();
        assert!(jsonwebtoken::DecodingKey::from_jwk(jwk).is_ok());
    }
}
