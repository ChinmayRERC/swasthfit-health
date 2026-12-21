//! Security headers (audit S5, B3). The CSP allows only scripts served by this
//! app: Trunk's small inline loader is allowed by its SHA-256 hash, computed
//! from the built index.html at startup, so no 'unsafe-inline' for scripts.

use axum::http::{HeaderName, HeaderValue};
use base64::Engine;
use sha2::{Digest, Sha256};

/// Hashes of every inline <script> block in the given HTML.
pub fn inline_script_hashes(html: &str) -> Vec<String> {
    let mut out = Vec::new();
    let mut rest = html;
    while let Some(open) = rest.find("<script") {
        let after_open = &rest[open..];
        let Some(tag_end) = after_open.find('>') else { break };
        let tag = &after_open[..tag_end];
        let body_start = &after_open[tag_end + 1..];
        let Some(close) = body_start.find("</script>") else { break };
        if !tag.contains("src=") {
            let body = &body_start[..close];
            if !body.trim().is_empty() {
                let digest = Sha256::digest(body.as_bytes());
                out.push(format!("'sha256-{}'", base64::engine::general_purpose::STANDARD.encode(digest)));
            }
        }
        rest = &body_start[close + 9..];
    }
    out
}

pub fn headers(script_hashes: &[String], supabase_url: Option<&str>) -> Vec<(HeaderName, HeaderValue)> {
    let connect = match supabase_url {
        Some(u) => format!("'self' {u}"),
        None => "'self'".to_string(),
    };
    let csp = format!(
        "default-src 'self'; \
         script-src 'self' 'wasm-unsafe-eval' {hashes}; \
         style-src 'self' 'unsafe-inline'; \
         img-src 'self' data: blob: https:; \
         media-src 'self' blob:; \
         font-src 'self'; \
         connect-src {connect}; \
         worker-src 'self' blob:; \
         frame-src 'none'; frame-ancestors 'none'; object-src 'none'; \
         base-uri 'self'; form-action 'self'; upgrade-insecure-requests",
        hashes = script_hashes.join(" ")
    );
    let h = |n: &'static str, v: &str| (HeaderName::from_static(n), HeaderValue::from_str(v).expect("valid header"));
    vec![
        h("content-security-policy", &csp),
        h("strict-transport-security", "max-age=31536000; includeSubDomains; preload"),
        h("x-content-type-options", "nosniff"),
        h("x-frame-options", "DENY"),
        h("referrer-policy", "strict-origin-when-cross-origin"),
        // Audit B3: microphone must be (self) or the voice coach can never work.
        h("permissions-policy", "camera=(self), microphone=(self), geolocation=(), payment=(), usb=()"),
        h("cross-origin-opener-policy", "same-origin"),
        h("cross-origin-resource-policy", "same-origin"),
    ]
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hashes_only_inline_scripts() {
        let html = r#"<script src="/a.js"></script><script type="module">import x from '/x.js';</script>"#;
        let hashes = inline_script_hashes(html);
        assert_eq!(hashes.len(), 1);
        assert!(hashes[0].starts_with("'sha256-"));
    }

    #[test]
    fn permissions_policy_allows_self_mic() {
        let hs = headers(&[], None);
        let pp = hs.iter().find(|(n, _)| n == "permissions-policy").unwrap();
        assert!(pp.1.to_str().unwrap().contains("microphone=(self)"));
    }
}
