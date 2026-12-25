# Stress test: many people using SwasthFit at once

This folder runs SwasthFit's backend on this computer and puts hundreds of simulated people on it at the same time.
They sign in, sync their food, water and workouts, and use the AI features. **Nothing here touches the live
project**: the scripts refuse any address other than the local one. The AI providers (Gemini, NVIDIA) are swapped
for a fake server that answers after about 1.5 s, so no quota is used.

Run on 26 Dec 2026 against `main` at 4fdc75a. Results are in `results/` (one JSON file per test). Findings 1, 2
and 5 were then fixed on branch `chinmay/sync-scale-fixes` and checked again: see [After the fixes](#after-the-fixes).

## How to run it

Needs Docker Desktop running. The first start downloads the Supabase images (about 3 GB).

```bash
tools/stress/setup.sh                      # start the local backend (Postgres, Auth, REST API, Edge Functions)
node tools/stress/fake-ai.mjs &            # fake Gemini/NVIDIA on port 8787
node tools/stress/load.mjs users 1000      # 1,000 throwaway accounts on the local backend
node tools/stress/load.mjs signin 50,200,500,1000
node tools/stress/load.mjs sync 50,100,200,400,800 30
node tools/stress/load.mjs flood 400 20
node tools/stress/load.mjs ai 10,50,100,200      # run twice: the first run includes cold starts
node tools/stress/load.mjs limits
node tools/stress/load.mjs bigpull 1500
node --experimental-strip-types --no-warnings tools/stress/realsync.ts
node tools/stress/load.mjs aithrottle 15
deno run --allow-env tools/stress/airetry.ts   # AI calls per refused photo, providers faked; no Docker needed
tools/stress/setup.sh stop                 # stop and delete the local backend
```

## What was simulated

- **The same requests as the app.** Sync sends what `src/lib/sync.ts` sends: an app open reads all 5 tables
  (`select('data, updated_at')`), and each change upserts one row. The AI calls go through the real Edge Functions,
  which check sign-in and count each call against the daily limit.
- **Very busy people.** Each simulated person opens the app, then does something every 1 to 3 seconds:
  - save a meal (35%)
  - save the day's water and steps (30%)
  - save a workout (10%)
  - re-open the app (15%)
  - delete a meal (5%)
  - change their profile (5%)

  That is about 27 actions a minute. A real person with the app open does perhaps 1 or 2, so **one simulated person
  stands in for roughly 15 to 25 real people** with the app open. That ratio is an assumption, not a measurement.
- **Machine:** this Mac, with Docker given 15 CPU cores and 7.7 GB of memory. Supabase's free plan runs on a much
  smaller server, so the numbers below are an upper bound for the code and database design, **not** what the
  free plan can carry.
- **Connections:** macOS accepts only 128 new connections at once on Docker's ports. Opening 500 at the same
  instant failed on the test machine itself: 136 of 500 failed, even for a plain health check. So the test sends
  at most 100 requests at a time over reused connections, and the time spent waiting for a slot counts in the
  measured times. Real users connect from their own phones through Supabase's load balancers.

## Results

### Sign-in rush (everyone taps "Sign in" at the same moment)

| People | Failed | Median wait | Slowest | All signed in after |
|---:|---:|---:|---:|---:|
| 50 | 0 | 0.23 s | 0.26 s | 0.3 s |
| 200 | 0 | 0.51 s | 0.77 s | 0.8 s |
| 500 | 0 | 1.05 s | 1.88 s | 1.9 s |
| 1,000 | 0 | 1.92 s | 3.61 s | 3.6 s |

About 270 sign-ins a second. Password checking is deliberately slow (bcrypt), so this is the auth server's limit. 60 new accounts created at once also all worked.

### Syncing (people using the app at the same time for 30 s)

An "action" is one save (1 request) or one app open (5 requests, one per table).

| People | Actions/s | Requests/s | Failed | Save: 95% / 99% within | App open: 95% / 99% within |
|---:|---:|---:|---:|---:|---:|
| 50 | 22 | 40 | 0 | 8 / 9 ms | 18 / 24 ms |
| 100 | 46 | 86 | 0 | 7 / 8 ms | 18 / 22 ms |
| 200 | 91 | 165 | 0 | 5 / 6 ms | 15 / 18 ms |
| 400 | 183 | 333 | 0 | 4 / 6 ms | 14 / 16 ms |
| 800 | 364 | 663 | 0 | 2 / 4 ms | 14 / 19 ms |

At 800 people the servers were mostly idle: REST API 17% of one core, database 14%, gateway 9%
(`results/docker-stats-800-people.txt`).

**No pauses (the ceiling):** 400 people acting back to back reached **1,026 actions a second (1,708 requests a
second)** with no failures. Saves took about 0.25 s and app opens about 1.2 s, mostly waiting for one of the 100
connection slots. The REST API layer (PostgREST) was the bottleneck at about 9 cores; the database used 41% of a
core (`results/docker-stats-no-pauses.txt`).

**Nothing lost or leaked:**
- After the runs, every one of the 10,650 successful writes from 800 people was in the database exactly as last
  written. A second check of 9,709 writes after the no-pause run also found none missing or wrong.
- 150 attempts to read, change, add or delete another person's meals, day logs, profile or AI usage were all
  blocked by row-level security.

### AI features (fake AI answers in about 1.5 s, ±50%)

| Burst at the same moment | Failed | Median | Slowest |
|---|---:|---:|---:|
| 10 food photos | 0 | 1.8 s | 2.3 s |
| 50 food photos | 0 | 1.6 s | 2.4 s |
| 100 food photos | 0 | 1.9 s | 2.6 s |
| 200 food photos | 0 | 2.3 s | 4.5 s |
| 100 AI form checks | 0 | 1.7 s | 2.5 s |
| 100 voice-coach tokens | 0 | 1.7 s | 2.4 s |

The functions add about 0.1 to 0.8 s on top of the AI's own time.

**Cold starts:** on the very first run, when no function had started yet (`results/ai-cold.json`):
- The first food photos took up to 20 s.
- 85 of 100 voice-coach tokens failed with "worker did not respond in time": 100 copies started at once, each
  loading the Google library.

This is the local runtime fetching libraries on first use. The hosted platform bundles them at deploy, so this
says little about the live site, but the first users after a quiet spell will see slower answers.

**Daily limit under pressure:** one person sent 80 food photos at the same moment against a limit of 60. Exactly 60
were answered and 20 were refused with "You've reached today's limit". The database counted 80. The counter doesn't
lose counts when calls arrive together.

**When the shared AI key runs out:** with the fake AI allowing only 15 calls a minute (an example value, not
Google's real limit), 50 food photos gave:
- 15 answers
- 35 friendly messages, "Food recognition has reached its free limit for now. Please try again in a minute.",
  within 3 s

Nothing crashed. But each refused photo made **4 calls** to the providers (NVIDIA once, then Gemini three times), so
the retries add load to a key that is already at its limit.

### A long-time user (1,500 meals in the cloud)

| | Result |
|---|---|
| Rows the app receives when it reads all meals | **1,000** of 1,500 (233 KB) |
| New phone, using the app's real sync code | gets **1,000** meals; the other 500 never arrive |
| Old phone that has all 1,500, on each app open | marks **500** meals as changed and uploads them again, every time |

## Findings

1. **Bug: sync stops at 1,000 rows per table.** `pullWith` in `src/lib/sync.ts` reads each table without paging,
   and Supabase's REST API returns at most 1,000 rows. The hosted default is the same as local.
   - Someone logging 5 meals a day passes 1,000 meals in about 200 days. Deleted meals count too, because they stay
     as deletion markers.
   - After that, a new phone silently misses older meals, and every old phone re-uploads hundreds of meals each
     time the app opens.
   - **Fix:** read in pages with `.range()`, or better, only read rows changed since the last sync
     (`updated_at` newer than the last pull).
2. **Data transfer will hit the free plan before servers do.** Every app open downloads all of a person's rows
   again: about 233 KB per 1,000 rows, before any compression.
   - The free plan includes 5 GB of data out a month.
   - Example: 1,000 people with six months of history (about 1,000 rows each) opening the app 3 times a day would
     use about 0.7 GB a day.
   - Reading only changed rows (the fix above) solves this too.
3. **Database size is fine for a long while.** A saved meal takes about 430 bytes; a day log or workout about 350
   to 400 bytes. That's about 2.2 KB per person per day. The free plan's 500 MB would last about 7 months at
   1,000 daily users, or about 6 years at 100.
4. **Sign-ins from one network are limited by Supabase, not by the app.** On the hosted platform, password sign-ins
   and token refreshes share a per-network-address allowance: a burst of 30, then 1,800 an hour (one every 2 s),
   per Supabase's docs.
   - A class of 60 signing in together on one college Wi-Fi: about 30 get in at once. The rest see "too many
     requests" and get in over the next minute or so as they retry.
   - The local auth server doesn't apply these limits, so this was not measured here.
   - The allowance can be raised under Authentication → Rate Limits in the Supabase dashboard.
5. **The shared AI key is the real ceiling for AI features.** Every user's food photos, form checks and voice
   sessions use the same Gemini and NVIDIA keys. Per-user daily limits stop one person from using it all up, but
   not many people together.
   - When the key is throttled, users get a clear message and nothing breaks.
   - Fewer retries on a 429 would avoid making it worse.
6. **The code and database design hold up.** At 800 very busy simulated people (very roughly 12,000 to 20,000 real
   people with the app open):
   - No failures, no lost writes, no data leaks between users.
   - 99% of requests answered within 24 ms, on a backend that was mostly idle.
   - The ceiling on this Mac was about 1,000 actions a second, limited by the REST API layer.

## After the fixes

**Sync (findings 1 and 2).** A new database column, `changed_at`, is stamped by the database on every save
(migration `20261226010000_sync_changed_at.sql`). `pullWith` now:
- reads in pages of 1,000, so every row arrives;
- after the first full read, asks only for rows the database changed since the last pull. The device's own
  `updated_at` can't be used for that: an edit made offline is uploaded later with its earlier time;
- re-reads the last 30 s once after new changes, so a save still in progress during a pull isn't missed;
- spots records this device never sent (no change stamp) without needing the whole cloud copy;
- still works, with full paged reads, if the migration hasn't been applied yet.

Signing out resets this, so the next sign-in reads everything once and sends what the cloud lacks, as before.

The same long-time user with the app's real sync code (`results/realsync.json`, `results/realsync-before.json`).
All 1,500 meals were re-saved in one burst just before, the worst case for the 30 s re-read:

| | Before | After |
|---|---|---|
| New phone gets | 1,000 of 1,500 meals | **all 1,500** |
| Old phone re-uploads, each open | 500 meals | **0** |
| Old phone downloads, 1st open after the update | 258 KB (and still misses 500) | 482 KB (a full read, once) |
| 2nd open, right after the burst | 258 KB | 482 KB (the 30 s re-read) |
| Later opens | 258 KB, every time | **0.3 KB** |
| An open after another phone saved one meal | | 0.7 KB, and the meal arrives |

Example from finding 2, redone: 1,000 people opening the app 3 times a day now download a few MB a day, not 0.7 GB.

**AI retries on a rate limit (finding 5).** In `supabase/functions/_shared/gemini.ts` and `nvidia.ts`, a 429 now
skips the repeat try of the same model, and that model rests for Google's suggested retry delay (5 to 60 s, else
20 s), per running function copy. Overloads (500, 502, 503, 504, timeouts) still get all three Gemini tries.
`results/airetry.json`, with the providers faked:

| | Before | After |
|---|---|---|
| AI calls for the first refused food photo | 4 (NVIDIA, FLASH, FLASH, BACKUP) | **3** (NVIDIA, FLASH, BACKUP), 0.3 s |
| Next photo during the rest | 4 | **0**: the "free limit" message at once |
| After the rest | | tries again, and answers |
| Google overloaded (503) | FLASH, FLASH, BACKUP | unchanged |

End to end on the local backend, 50 people sending a food photo at once with the fake AI allowing 15 calls a minute
(`results/aithrottle.json`, `results/aithrottle-before.json`):

| | Before | After |
|---|---|---|
| First wave: answered / friendly message | 15 / 35, within 2.7 s | 15 / 35, within 2.2 s |
| AI calls per refused photo | 4.0 | **2.1** (several copies were already mid-call when the first 429 came back) |
| Second wave, 5 s later: AI calls | about 200 | **0**: 50 friendly messages within 0.2 s |

**Sign-ins from one network (finding 4)** are a Supabase setting, not app code. In the Supabase dashboard, open
**Authentication → Rate Limits**. The limit for **token refreshes** also covers password, Google and GitHub sign-ins
(default 150 per 5 minutes per network address, after a burst of 30 that can't be changed). For a class of 60
signing in together on one Wi-Fi, 30 get in at once either way. At the default the other 30 trickle in over a
minute; at 600 they get in within about 15 s. The **sign-ups and sign-ins** limit covers new accounts and email
codes.

## Not covered

- **Supabase's free-plan server:** its capacity wasn't measured, because load testing the live project was ruled
  out. It is much smaller than this Mac.
- **The website itself:** static files on Vercel's CDN.
- **Things that run on each phone:** camera pose tracking, voice audio (it goes phone ↔ Google directly), and
  storage.
- **Google's real rate limits** for the Gemini and NVIDIA keys.
