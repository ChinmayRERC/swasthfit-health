<div align="center">

<img src="public/icon-192.png" width="88" alt="SwasthFit app icon" />

# SwasthFit

**A private AI fitness coach for Indian homes.**<br/>
Log food from a photo, follow animated workouts and yoga, and let your phone camera count your reps.

[**Open the app**](https://swasthfit-health.vercel.app)

![React 19](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white) ![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6?logo=typescript&logoColor=white) ![Vite 7](https://img.shields.io/badge/Vite-7-646cff?logo=vite&logoColor=white) ![Supabase](https://img.shields.io/badge/Supabase-Auth%20%7C%20Postgres%20%7C%20Edge-3ecf8e?logo=supabase&logoColor=white) ![MediaPipe](https://img.shields.io/badge/MediaPipe-Pose-0f9d58?logo=google&logoColor=white) ![PWA](https://img.shields.io/badge/PWA-offline-5a0fc8?logo=pwa&logoColor=white) ![Android](https://img.shields.io/badge/Android-Capacitor-3ddc84?logo=android&logoColor=white)

<img src="docs/screenshots/hero.webp" alt="SwasthFit on three phones: the Routines week, the Today dashboard and the Vision Coach" width="100%" />

</div>

## What you can do

<table>
  <tr>
    <td align="center" width="25%"><img src="docs/screenshots/today.webp" width="210" alt="Today dashboard" /><br/><b>See your day</b><br/><sub>Calories left, protein, carbs and fat, water, steps, sleep and weight, with today's workout up top.</sub></td>
    <td align="center" width="25%"><img src="docs/screenshots/food.webp" width="210" alt="Food logger" /><br/><b>Log food from a photo</b><br/><sub>Snap your plate. The AI knows dosa, dal and a katori; you check the numbers before saving.</sub></td>
    <td align="center" width="25%"><img src="docs/screenshots/vision.webp" width="210" alt="Vision Coach" /><br/><b>Camera rep counter</b><br/><sub>Counts reps and times holds for any exercise or pose, even side-on. Video never leaves your phone.</sub></td>
    <td align="center" width="25%"><img src="docs/screenshots/routines.webp" width="210" alt="Routines week" /><br/><b>Plan your week</b><br/><sub>Tap a day to see what you did and what's next. Start, use the camera, or log it.</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/planner.webp" width="210" alt="AI week planner" /><br/><b>AI week planner</b><br/><sub>Tap your goal, days and time. NVIDIA's model builds a week from the app's own exercises.</sub></td>
    <td align="center"><img src="docs/screenshots/yoga.webp" width="210" alt="Yoga library" /><br/><b>128 animated yoga poses</b><br/><sub>Asanas and pranayama, including the AYUSH Common Yoga Protocol. Filter by family, level and muscle.</sub></td>
    <td align="center"><img src="docs/screenshots/library.webp" width="210" alt="Muscle map" /><br/><b>1,500 exercises</b><br/><sub>Animated moves for every muscle. Tap the body map, male or female, to find them.</sub></td>
    <td align="center"><img src="docs/screenshots/exercise.webp" width="210" alt="Exercise detail" /><br/><b>Learn each move</b><br/><sub>Steps, the muscles it works, calories, safety notes and a guided timer.</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/progress.webp" width="210" alt="Progress" /><br/><b>Track progress</b><br/><sub>WHO weekly activity minutes, strength days, BMI, weight and steps.</sub></td>
    <td align="center"><img src="docs/screenshots/coach.webp" width="210" alt="AI Coach" /><br/><b>Talk to your coach</b><br/><sub>Hands-free voice or chat: "log 2 idli", "watch my squats", "how did I sleep?"</sub></td>
    <td colspan="2" valign="middle">

**Made for real life in India**
- Indian foods and portions first: roti, rice, dal, sabzi, idli, dosa, katori and glass sizes.
- Home workouts with a mat, a wall and a chair; dumbbells and a band are optional.
- Works offline once opened, installs like an app, and runs on Android.
- Free to use. Sign-in is optional and only syncs your data between devices.

</td>
  </tr>
</table>

<p align="center"><img src="docs/screenshots/desktop.webp" width="92%" alt="SwasthFit Today dashboard on a laptop" /></p>

## Private by default

- 📱 **Your data stays on your device**: Everything is saved in the browser first. Signing in syncs it through Supabase, and Row-Level Security keeps each person's rows to themselves.
- 🎥 **The camera never uploads**: Pose tracking runs on the phone with MediaPipe. Only the optional one-frame AI form check sends a picture.
- 🔑 **No keys in the app**: Gemini and NVIDIA keys live only in Supabase Edge Function secrets. AI calls need sign-in and have a daily limit per person.
- 🩺 **Guidance, not diagnosis**: The app gives general fitness and nutrition guidance and points to a doctor for pain, illness or pregnancy.

## How it's built

| Part | What it uses |
|---|---|
| App | React 19, TypeScript, Vite 7, installable PWA with offline cache (vite-plugin-pwa) |
| Data | Local-first store in the browser, record-by-record sync to Supabase Postgres with Row-Level Security |
| Camera coach | MediaPipe Pose Landmarker on the device; rep counting and hold timing for any exercise, side-on |
| AI | Google Gemini Live (voice and chat coach), Gemini Flash (form check, backup), NVIDIA Nemotron (food photos, week planner), all behind Supabase Edge Functions |
| Content | ExerciseDB library (1,500 exercises), plus our own 3D animations for 128 yoga poses and 54 home Basics (`tools/yoga`) |
| Hosting | Vercel (web), Supabase (auth, database, functions), Capacitor (Android) |

## Run it locally

```bash
git clone https://github.com/ChinmayRERC/swasthfit-health.git
cd swasthfit-health
npm install
cp .env.example .env.local   # Supabase URL and publishable key
npm run dev      # http://localhost:5173
npm test         # self-checks (store, sync, pose, library, planner…)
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

## Folders and owners

| Folder | What goes there | Owner |
|---|---|---|
| `src/types/index.ts` | Shared data shapes | Chinmay (change only after telling the team) |
| `src/lib/store.ts` | Local-first storage used by every module | Chinmay |
| `src/pages/` | One file per screen | Each member, for their own module |
| `src/components/` | UI pieces used by 2+ pages | Whoever needs it first |
| `src/lib/` | Logic with no UI (pose engine, sync, exercise data) | Module owner |
| `supabase/functions/` | Edge Functions: agent, ai-planner, food-recognize, coach-vision, live-token, meals-store, userid-signup | Nikhil |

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
- Each signed-in user gets a daily allowance per AI function (coach 200, week planner 20, form check 120, food photo 60, voice sessions 40), counted in the `ai_usage` table. Change them in `supabase/functions/_shared/http.ts` (`DAILY`).
- AI functions answer browsers only from the live site, its Vercel previews, the Android app and localhost. To allow another site, set the Edge Function secret `ALLOWED_ORIGINS` (comma-separated origins).
- After merging: apply the migration (`supabase db push`) and redeploy the functions (`supabase functions deploy`).

---

<p align="center"><sub>VTU Mini Project (BCS586) · Dept. of CSE, VTU Center for UG &amp; PG Studies, Mysuru<br/>SwasthFit gives general wellness guidance, not medical advice.</sub></p>
