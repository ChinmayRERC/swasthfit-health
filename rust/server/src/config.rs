//! All configuration comes from environment variables. No secret has a default
//! and none is ever sent to the browser.

use std::env;

#[derive(Clone, Debug)]
pub struct Config {
    pub port: u16,
    pub dist_dir: String,
    pub allowed_origins: Vec<String>,
    pub trusted_proxy_hops: usize,
    pub supabase_url: Option<String>,
    pub supabase_anon_key: Option<String>,
    pub supabase_jwt_secret: Option<String>,
    pub supabase_service_role_key: Option<String>,
    pub nvidia_keys: Vec<String>,
    pub nvidia_chat_model: String,
    pub nvidia_vision_model: String,
}

/// Values copied unchanged from .env.example ("your-project", "your_anon_key", ...)
/// count as unset, so the app says the feature is off instead of failing later.
fn is_placeholder(v: &str) -> bool {
    let l = v.to_ascii_lowercase();
    l.contains("your-project") || l.starts_with("your_") || l.starts_with("your-") || l == "changeme"
}

fn var(name: &str) -> Option<String> {
    let v = env::var(name).ok().map(|v| v.trim().trim_matches('"').to_string()).filter(|v| !v.is_empty())?;
    if is_placeholder(&v) {
        tracing::warn!("{name} still has the example placeholder value; treating it as unset");
        return None;
    }
    Some(v)
}

impl Config {
    pub fn from_env() -> Result<Self, String> {
        let supabase_url = var("SUPABASE_URL").or_else(|| var("VITE_SUPABASE_URL")).map(|u| u.trim_end_matches('/').to_string());
        if let Some(u) = &supabase_url {
            let local = u.starts_with("http://localhost") || u.starts_with("http://127.0.0.1");
            if !u.starts_with("https://") && !local {
                return Err("SUPABASE_URL must use https://".into());
            }
        }
        let service_key = var("SUPABASE_SERVICE_ROLE_KEY");
        if let Some(k) = &service_key {
            if k.starts_with("sbp_") {
                // Audit S4: an sbp_ value is an account-wide personal access token, not a project key.
                return Err("SUPABASE_SERVICE_ROLE_KEY looks like a personal access token (sbp_). Use the project service_role / sb_secret_ key and rotate the sbp_ token.".into());
            }
        }
        let allowed_origins = var("ALLOWED_ORIGINS")
            .unwrap_or_default()
            .split(',')
            .map(|s| s.trim().trim_end_matches('/').to_string())
            .filter(|s| !s.is_empty() && s != "*")
            .collect();
        Ok(Config {
            port: var("PORT").and_then(|p| p.parse().ok()).unwrap_or(10000),
            dist_dir: var("DIST_DIR").unwrap_or_else(|| "frontend/dist".into()),
            allowed_origins,
            trusted_proxy_hops: var("TRUSTED_PROXY_HOPS").and_then(|v| v.parse().ok()).unwrap_or(0),
            supabase_url,
            supabase_anon_key: var("SUPABASE_ANON_KEY").or_else(|| var("VITE_SUPABASE_ANON_KEY")),
            supabase_jwt_secret: var("SUPABASE_JWT_SECRET"),
            supabase_service_role_key: service_key,
            nvidia_keys: ["NVIDIA_API_KEY", "NVIDIA_API_KEY_1", "NVIDIA_API_KEY_2"].iter().filter_map(|k| var(k)).collect(),
            nvidia_chat_model: var("NVIDIA_CHAT_MODEL").unwrap_or_else(|| "meta/llama-3.1-70b-instruct".into()),
            nvidia_vision_model: var("NVIDIA_VISION_MODEL").unwrap_or_else(|| "nvidia/nemotron-nano-12b-v2-vl".into()),
        })
    }
}
