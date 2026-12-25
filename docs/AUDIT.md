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

## Not done yet (recommended next, in order)
1. **Main file:** still 668 kB. The exercise library data (1,500 entries) and the voice SDK are loaded at start because the floating voice button and Dashboard use them; load them on demand.
2. **Active workouts:** they are lost on refresh; save the workout player's state to the store.
3. **Edge functions:** add per-user rate limits (quota table or Supabase rate-limit). Use a CORS allow-list instead of `*`.
4. **Old deletion markers:** they are never purged; add a cleanup after 90 days.
5. **Data import:** export exists; add import that merges through the same sync rules.
6. **Android:** verify the Capacitor build on a device (camera and microphone permissions in `AndroidManifest.xml`).
7. **Accessibility:** a full pass for icon-only buttons, focus order and contrast.
8. **Component tests:** run them in a browser (e.g. Playwright) for the main flows.
