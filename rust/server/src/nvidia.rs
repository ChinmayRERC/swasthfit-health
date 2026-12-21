//! Server-side client for the NVIDIA OpenAI-compatible API. Keys never leave
//! the server. Several keys are rotated, and a rate-limited key is skipped.

use std::{
    sync::atomic::{AtomicUsize, Ordering},
    time::Duration,
};

use serde_json::{json, Value};

use crate::error::{AppError, AppResult};

const BASE: &str = "https://integrate.api.nvidia.com/v1/chat/completions";

pub struct Nvidia {
    http: reqwest::Client,
    keys: Vec<String>,
    next: AtomicUsize,
    pub chat_model: String,
    pub vision_model: String,
}

impl Nvidia {
    pub fn new(http: reqwest::Client, keys: Vec<String>, chat_model: String, vision_model: String) -> Option<Self> {
        (!keys.is_empty()).then(|| Nvidia { http, keys, next: AtomicUsize::new(0), chat_model, vision_model })
    }

    pub async fn complete(&self, model: &str, messages: Value, max_tokens: u32, temperature: f32) -> AppResult<String> {
        let body = json!({
            "model": model,
            "messages": messages,
            "max_tokens": max_tokens,
            "temperature": temperature,
            "stream": false,
        });
        let start = self.next.fetch_add(1, Ordering::Relaxed);
        let mut last_err = String::from("no keys");
        for i in 0..self.keys.len() {
            let key = &self.keys[(start + i) % self.keys.len()];
            let res = self
                .http
                .post(BASE)
                .bearer_auth(key)
                .timeout(Duration::from_secs(45))
                .json(&body)
                .send()
                .await;
            match res {
                Ok(r) if r.status().is_success() => {
                    let v: Value = r.json().await?;
                    return v["choices"][0]["message"]["content"]
                        .as_str()
                        .map(|s| s.trim().to_string())
                        .filter(|s| !s.is_empty())
                        .ok_or_else(|| AppError::Upstream("empty completion".into()));
                }
                Ok(r) if r.status().as_u16() == 429 || r.status().is_server_error() => {
                    last_err = format!("nvidia status {}", r.status());
                    continue;
                }
                Ok(r) => return Err(AppError::Upstream(format!("nvidia status {}", r.status()))),
                Err(e) => last_err = e.without_url().to_string(),
            }
        }
        Err(AppError::Upstream(last_err))
    }
}
