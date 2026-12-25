# SwasthFit

Privacy-first AI fitness coach with real-time exercise form correction.
VTU Mini Project (BCS586), Dept. of CSE, VTU Center for UG & PG Studies, Mysuru.

## Setup

```bash
git clone <repo-url>
cd swasthfit
npm install
cp .env.example .env.local   # Supabase URL and publishable key
npm run dev      # http://localhost:5173
npm test         # store self-check
npm run build    # production build (PWA)
```

Needs Node.js 20 or newer.

## Android app (Capacitor)

Needs Android Studio (it installs the Android SDK and Java) and Node.js 22+.

```bash
npm run android     # builds the web app, copies it into android/, opens Android Studio
```

In Android Studio: wait for Gradle sync, then **Build → Build App Bundle(s) / APK(s) → Build APK(s)**.
The APK appears under `android/app/build/outputs/apk/debug/`. Or plug in a phone (USB debugging on) and press ▶ Run.
After any web change, run `npm run android` again (or `npx cap sync android`).

## Stack (as in the synopsis)

React 19 · TypeScript 5.8 · Vite 7 · PWA (vite-plugin-pwa) · Supabase (Auth, PostgreSQL with RLS, Deno Edge Functions) · MediaPipe Pose Landmarker Lite · Google Gemini API (Gemini 3.8 Flash for chat and photos, Gemini Live 1 for the hands-free voice coach) · Render · Capacitor.

## Folders and owners

| Folder | What goes there | Owner |
|---|---|---|
| `src/types/index.ts` | Shared data shapes | Chinmay (change only after telling the team) |
| `src/lib/store.ts` | Local-first storage used by every module | Chinmay |
| `src/pages/` | One file per screen | Each member, for their own module |
| `src/components/` | UI pieces used by 2+ pages | Whoever needs it first |
| `src/lib/` | Logic with no UI (pose engine, sync, exercise data) | Module owner |
| `supabase/functions/` | Edge Functions: agent, food-recognize, coach-vision, meals-store | Nikhil |

## Using the store

```ts
import { get, set, upsert, remove, getLog, updateLog, useStore, newId, today } from './lib/store'

// In a component: re-renders when meals change anywhere in the app
const meals = useStore('meals')

// Save a meal (add or replace by id)
upsert('meals', { id: newId(), date: today(), /* ...rest of Meal */ })

// Today's water, steps, sleep, weight
updateLog({ waterMl: getLog().waterMl + 250 })

// Profile
set('profile', profile)
```

Keys: `profile`, `meals`, `workouts`, `sessions`, `logs`. Data stays on the device; Supabase sync (after sign-in) reads and writes this same store.

## Team rules

1. Work on your own branch: `git checkout -b <your-name>/<module>`.
2. Pull `main` before you start, merge into `main` often, and never push broken builds (`npm run build` must pass).
3. Announce any change to `src/types` or `src/lib/store.ts` in the team group before merging.
4. Never put API keys in `src/`. Keys live only in Supabase Edge Function secrets.

## UI design

The screens follow the design canvas "SwasthFit app UI" (https://claude.ai/artifact/Ge1PZZVBMt7UnSmmz4D3RV). Colours, type and component styles live as CSS variables and classes in `src/index.css` (`.card`, `.hero`, `.tip`, `.chip`, `.btn-primary`, `.btn-soft`); icons in `src/components/Icon.tsx`. Use these instead of new inline colours.

## Cloud sync rules

The browser keeps the main copy. Signed-in devices sync through Supabase, one record at a time:

- The newest edit of each record wins. An edit not uploaded yet is kept until a newer cloud copy arrives.
- Deleting something sends a deletion marker, so it is removed on your other devices too.
- If someone else signs in on the same device, the earlier account's data is cleared from that device first. It is not merged.
- Failed uploads are retried, and the account panel shows whether your data is synced.

Details are in `src/lib/sync.ts`; the audit and next steps are in `docs/AUDIT.md`.

## AI usage limits and allowed websites
- Each signed-in user gets a daily allowance per AI function (coach 200, form check 120, food photo 60, voice sessions 40), counted in the `ai_usage` table. Change them in `supabase/functions/_shared/http.ts` (`DAILY`).
- AI functions answer browsers only from the live site, its Vercel previews, the Android app and localhost. To allow another site, set the Edge Function secret `ALLOWED_ORIGINS` (comma-separated origins).
- After merging: apply the migration (`supabase db push`) and redeploy the functions (`supabase functions deploy`).

