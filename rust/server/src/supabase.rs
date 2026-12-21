//! Talks to Supabase over HTTPS (PostgREST + Auth). User data calls are made
//! with the *user's own* access token plus the public anon key, so Postgres
//! row-level security decides what each request can see (audit S1, S3, S6).
//! There is no direct Postgres connection and so no TLS-off option.

use reqwest::{Method, RequestBuilder};

pub struct Supabase {
    pub http: reqwest::Client,
    pub url: String,
    pub anon_key: String,
    service_role_key: Option<String>,
}

impl Supabase {
    pub fn new(http: reqwest::Client, url: String, anon_key: String, service_role_key: Option<String>) -> Self {
        Supabase { http, url, anon_key, service_role_key }
    }

    /// A PostgREST request on behalf of the signed-in user.
    pub fn rest(&self, method: Method, path_and_query: &str, user_token: &str) -> RequestBuilder {
        self.http
            .request(method, format!("{}/rest/v1/{}", self.url, path_and_query))
            .header("apikey", &self.anon_key)
            .bearer_auth(user_token)
            .timeout(std::time::Duration::from_secs(15))
    }

    /// Deletes the auth account of `user_id`. The id always comes from the
    /// caller's verified token. Returns false when no service key is set.
    pub async fn delete_auth_user(&self, user_id: &str) -> Result<bool, reqwest::Error> {
        let Some(key) = &self.service_role_key else { return Ok(false) };
        self.http
            .delete(format!("{}/auth/v1/admin/users/{}", self.url, user_id))
            .header("apikey", key)
            .bearer_auth(key)
            .timeout(std::time::Duration::from_secs(15))
            .send()
            .await?
            .error_for_status()?;
        Ok(true)
    }
}
