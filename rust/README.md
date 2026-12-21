# Chinnu HealthAI — Rust edition

A rebuild of Chinnu HealthAI in Rust: an **Axum** server and a **Leptos** web app
(compiled to WebAssembly), sharing one set of API types. Same idea as before:
food, movement, recovery, yoga and an AI coach, local-first, with optional
Supabase sign-in and cloud backup.

```
rust healthify/
├── Cargo.toml              workspace
├── shared/                 types used by both server and browser (API structs, limits, food table)
├── server/                 Axum API + static host (replaces server.js and the Supabase edge functions)
│   └── src/{main,auth,ratelimit,security,nvidia,supabase,config,error}.rs, routes/
├── frontend/               Leptos CSR app built with Trunk
│   ├── index.html, Trunk.toml, assets/style.css
│   └── src/{main,state,api,library}.rs, components/, pages/
├── supabase/migrations/    schema with per-user RLS
├── Dockerfile, render.yaml
└── .env.example
```

## Why Leptos

Leptos uses fine-grained signals and a JSX-like `view!` macro, so it is the
closest match to the React code it replaces, and its client-side mode builds
with Trunk into one small wasm file (about 0.9 MB, ~370 KB gzipped, versus the
3.6 MB JS bundle the audit flagged). Dioxus is a good choice when you also want
native desktop/mobile from the same code; for a web-first app Leptos is simpler.

## Run it locally

Needs Rust (https://rustup.rs) and Trunk.

```bash
rustup target add wasm32-unknown-unknown
cargo install trunk --locked        # or download a release binary

cp .env.example .env                # fill in what you have; everything is optional
(cd frontend && trunk build --release)
cargo run --release -p server       # http://localhost:10000
```

For live reload while editing the UI, run the server in one terminal and
`cd frontend && trunk serve` in another (http://localhost:8080, proxies /api to :10000).

Tests: `cargo test` (JWT checks, rate-limit IP parsing, CSP hashing, input validation, AI reply parsing).

Without Supabase or NVIDIA keys the app still works fully on the device;
sign-in, cloud backup and AI features show "not available".

## Supabase setup

1. Run `supabase/migrations/20261212_secure_schema.sql` in the SQL editor. It
   replaces the old allow-all policy, drops the stored food photos column and
   locks both tables to `auth.uid() = user_id`.
2. Auth → URL configuration: add your site URL and `<site>/profile` as a redirect URL.
3. Set `SUPABASE_URL` and `SUPABASE_ANON_KEY`. If your project still uses the
   legacy HS256 JWT secret, also set `SUPABASE_JWT_SECRET`; projects on the new
   signing keys are verified through the JWKS endpoint automatically.
4. `SUPABASE_SERVICE_ROLE_KEY` is optional and used only to delete the caller's
   own auth account from "Delete my data".

### Staying signed in, Google sign-in and cloud sync

- The Supabase session (access + refresh token) is kept in localStorage and
  refreshed a few minutes before it expires, on app start and every minute while
  open. Tabs share one session, so they never race on a rotated refresh token.
  The session is only dropped when Supabase rejects the refresh token, never on
  a network error. "Sign out" revokes the refresh token with Supabase.
- "Continue with Google" uses Supabase OAuth with PKCE: the browser goes to
  `<supabase>/auth/v1/authorize?provider=google&code_challenge=...`, comes back
  to `/profile?code=...`, and the code is exchanged for a session.
- When signed in, all app data (profile, meals, water, steps, sleep, weight,
  workouts, routine, coach chat) is saved automatically to the user's
  `health_state` row 1.5 s after each change, and the cloud copy is loaded on
  app start and when the tab comes back to the foreground. Logged meals are also
  written to the `meals` table. localStorage stays as the offline cache.

To turn on Google (dashboard only, once):

1. Google Cloud Console → APIs & Services → Credentials → Create OAuth client ID
   (Web application). Authorized redirect URI:
   `https://<project-ref>.supabase.co/auth/v1/callback`.
2. Supabase → Authentication → Sign In / Providers → Google: enable, paste the
   client ID and secret.
3. Supabase → Authentication → URL Configuration: Site URL = your deployed URL;
   Redirect URLs: `https://<your-site>/**` and `http://localhost:8080/**`.
4. Leave refresh-token rotation on, and keep "time-box user sessions" and
   "inactivity timeout" off (Sessions settings) so users stay signed in.

## Deploy (Render)

`render.yaml` uses the Dockerfile. Set the secret env vars in the Render
dashboard, and set `ALLOWED_ORIGINS` to your site, e.g.
`https://chinnu-healthai-rust.onrender.com`. `TRUSTED_PROXY_HOPS=1` makes rate
limits use the real client IP behind Render's proxy.

## API

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | /api/health | – | `{status, supabase, ai}` |
| GET | /api/config | – | public Supabase URL + anon key only |
| GET | /api/food-search?q= | – | built-in food table |
| POST | /api/agent | user | AI coach chat |
| POST | /api/food-recognize | user | photo → nutrition estimate (photo not stored) |
| POST | /api/coach-vision | user | one frame → one form cue |
| GET/POST | /api/meals (alias /api/meals-store) | user | the caller's meals |
| GET/PUT | /api/state | user | cloud backup of app state |
| POST | /api/export-user-data | user | everything stored for the caller |
| POST | /api/delete-user-data | user | body `{"confirm":"DELETE"}` |

## Audit fixes built in

| Audit item | How this version handles it |
|---|---|
| C3 / S3 IDOR, userId from client | No user id is ever read from the body or query. `AuthUser` verifies the Supabase JWT (signature, `exp`, `aud=authenticated`, issuer, role) and uses `sub`. |
| C1 / S1 allow-all RLS | Migration enables and forces RLS with `auth.uid() = user_id` on every table. The server calls PostgREST with the user's own token, so RLS applies; the service key is not used for data. |
| C2 / S2 open AI endpoints | Sign-in required; 10 AI calls/min per user plus 100 API calls/min per IP; CORS limited to `ALLOWED_ORIGINS` (never `*`); 2 MB body limit; image type and size checked. |
| S6 TLS off for DB | No direct DB connection. All outbound calls use rustls with certificate verification and HTTPS only. |
| S5 CSP / headers | Strict CSP (scripts only from self + the hashed Trunk loader, no `unsafe-inline` scripts), HSTS, nosniff, frame-ancestors none, COOP/CORP. |
| B3 microphone blocked | `Permissions-Policy: camera=(self), microphone=(self)`. |
| IQ3 error leakage | One error type; clients get short generic messages, details go to server logs. |
| Source maps in prod | None are produced; release builds strip debug info and symbols. |
| S4 key type | Server refuses to start if `SUPABASE_SERVICE_ROLE_KEY` is an `sbp_` personal token. Secrets live in env vars only. |
| S8 prompt injection | Safety rules live only in the system prompt; user context is JSON-encoded and labelled as data. |
| S9 audit logs | Structured JSON logs record user id + action for every AI call and data read/write/delete. |
| S10 food photos | Photos are sent for one estimate and never stored. |
| Legal | Medical disclaimer and privacy summary on the Profile page; export and delete for GDPR/DPDP. |

## Not ported yet

- **On-device pose tracking** (MediaPipe landmarks, ONNX/YOLO equipment check, automatic rep counting).
  The camera coach currently sends a single frame on tap for an AI cue. MediaPipe can be added back
  later through a small JS module called from Rust with `wasm-bindgen`.
- **Voice input/output** for the coach.
- **Muscle body-map illustration** on Explore (replaced by body-area filter chips).
- **Exercise photos and videos** (the old library's 876 exercises and media were not in the files shared; this ships 32 text exercises and 12 yoga poses).
- **Offline/PWA service worker**, and OAuth (Google/GitHub) sign-in; magic-link email sign-in works.
