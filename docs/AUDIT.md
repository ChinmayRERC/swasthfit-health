# SwasthFit audit (25 Dec 2026)

Baseline on `main` (6797f5b): `npm ci`, `npm test` (9 suites) and `npm run build` all passed. The one build warning was the 1,068 kB main JavaScript file.

## Fixed in this change (highest impact first)

| # | Problem | Impact | Fix |
|---|---|---|---|
| 1 | Signing out left data on the device, and the next account to sign in merged it into its own cloud copy. | **Privacy**: one person's meals, workouts and weight uploaded to someone else's account. | The device records which account its data belongs to (`swasthfit:meta.owner`). A different account clears the device first. |
| 2 | Sync deleted any cloud row the uploading device didn't have, and uploaded every record with the current time. | Data loss: an offline addition on phone A was deleted when phone B uploaded. Deletions came back from other devices. An old copy overwrote newer edits. | Per-record change times, dirty tracking and tombstones. The conflict policy (newest edit per record wins) is documented in `src/lib/sync.ts`. |
| 3 | Upload failures were only logged to the console. | Silent data loss when offline or Supabase was down. | Retry with backoff (2 s to 60 s), retry when back online, and a sync status shown next to the account. Sign-out uploads pending changes first. |
| 4 | Stored data of the wrong shape (old versions, hand edits) crashed pages; only broken JSON was handled. | Blank app. | Records are validated on read, and bad ones dropped. |
| 5 | A full or disabled storage threw out of every save. | A crash, or a silent loss. | Saves return `false` and show a banner explaining what to do. |
| 6 | Every page was in one 1,068 kB file. | Slow first load on phones. | Pages that aren't needed at start load on demand. The main file is now 668 kB. |
| 7 | `meals-store` returned deletion markers as meals. | Ghost meals for API users. | Filtered out. |

Tests added: `src/lib/sync.test.ts` uses a fake Supabase to check merging, tombstones, the conflict policy, logs and failed uploads. `src/lib/store.test.ts` now checks corrupt-shape data.

## Checked and fine
- **RLS:** all 5 user tables have RLS on, with an "own rows" policy for `authenticated`, keyed on `auth.uid()`. Rows are deleted when the user is deleted.
- **Edge functions:** every one requires a signed-in user before calling Gemini. Image size limits are in `coach-vision` and `food-recognize`, and a history size limit in `agent`. No service-role key is used; secrets are kept in Supabase secrets.
- **Frontend secrets:** only the publishable key, which is safe with RLS. `.env.local` is git-ignored.
- **Missing configuration:** without Supabase env values the app runs offline, and cloud features say they are not configured.
- **Disclaimers:** there's a medical disclaimer page, onboarding consent, and safety notes on advanced poses.

## Round 2 (branch `chinmay/hardening-2`)
| # | Problem | Fix |
|---|---|---|
| 8 | A workout in progress was lost on refresh, could not be paused, and "Exit without saving" threw away finished sets without asking | Progress is saved after every set (`src/lib/activeWorkout.ts`, this device only, offered for 12 hours). Workouts page shows "Unfinished workout: Resume / Discard". Pause stops every timer. Exit asks first when sets would be lost. |
| 9 | Export but no import | Profile → Import data merges an export file through the store (same id replaced, new added, junk skipped, changes sync). The profile is replaced only if you say so. |
| 10 | AI functions had no per-user limit and accepted calls from any website | Daily limits per user and function (`ai_usage` table + `ai_count()` in migration `20261225000000_ai_usage.sql`): coach 200, form check 120, food photo 60, voice sessions 40. CORS allow-list: the live site, its Vercel previews, the Android app and localhost (more via the `ALLOWED_ORIGINS` secret). Unexpected errors return a plain message without request details. If the migration isn't applied yet, functions log a warning and don't limit. |
| 11 | The camera stayed on in the background | Counting pauses when the app is hidden; the camera turns off after a minute away, with a message. |
| 12 | Offline and install gaps | Any page opens offline (navigation fallback), old caches are cleaned, pose-model and animation caches are capped. PNG icons (192, 512, maskable) and an Apple touch icon so Android/iOS install shows a proper icon. |
| 13 | Deletion records grew forever | Records older than 90 days that have already reached the cloud are forgotten on the device; the cloud keeps its copy. |
| 14 | The AI coach described the app wrongly (37 yoga poses, no exercise library) | `appContext.ts` and `_shared/app.ts` updated: ~1,500 exercises, 128 yoga practices, camera coach for any exercise, pause/resume. |
| 15 | Motion for people who ask for less | Site-wide `prefers-reduced-motion` rule. Icon-only buttons and form fields were checked: all have labels. |

## Not done yet (recommended next, in order)
1. **Main file:** 669 kB (199 kB gzipped). It is mostly React, React Router and the Supabase client, which are needed at start; the app's own code is about 150 kB of source. Splitting the voice engine out of the floating button would save roughly 50 kB more but touches the phone-mic fix, so it was left.
2. **Android:** verify the Capacitor build on a device (camera and microphone permissions are in `AndroidManifest.xml`).
3. **Component tests:** run the main flows in a browser (e.g. Playwright).
4. **Old cloud tombstones:** rows with `data.deleted` stay in the cloud; a scheduled cleanup could remove ones older than a year.
