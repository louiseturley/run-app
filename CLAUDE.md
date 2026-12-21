# Run app — project brief

A personal running planner and tracker for one person (Louise), built as a home-screen web app (PWA) for iPhone. It runs her 16-week 5K plan, pulls her runs from Garmin through intervals.icu, judges each session against the plan, adapts the plan with fixed rules, and shows progress.

Read this file at the start of every session. The other sources of truth:

| File | What it holds |
|---|---|
| `data/plan.json` | The 16 weeks: dates, phases, every session with its pace band, default days, shoes |
| `docs/rules.md` | Every rule: inputs, adaptation (section 1), judging (2), improvement (3), limits (4). All numbers live here |
| `designs/screens/*.html` | Final screen designs (HTML + inline styles). Match them closely |
| `designs/README.md` | Which design file is which screen and state, plus design rules |

If code and `docs/rules.md` disagree, the doc wins. When a rule changes, update the doc and the code together.

## Key facts

- Plan: Mon 21 Dec 2026 to race day, Sat 10 or Sun 11 Apr 2027 (not yet decided; keep both options). Goal 23:00 for 5K. Current PB 23:49 (15 Dec 2026).
- Timezone: Pacific/Auckland. Weeks run Monday to Sunday.
- Units: km, min/km, bpm. Paces are stored as seconds per km (4:36 = 276).
- Shoes: Adidas Adizero Evo SL for quality sessions; ASICS Superblast 3 for easy and long runs.
- Single user. No sign-up flow, no social features, no App Store.

## Stack

- Next.js (App Router) + TypeScript, deployed on Vercel from GitHub. Every push to `main` deploys.
- PWA: web manifest, `display: standalone`, apple-touch-icon, works offline for viewing the plan.
- Supabase (Postgres) for all data. Sign-in is email and password (decided 20 Dec 2026: Supabase's free plan can't add a code to its emails, and magic links don't open the home-screen app). New sign-ups are turned off in Supabase.
- intervals.icu API for activities. Basic auth: username `API_KEY`, password = her API key. Athlete ID from her intervals.icu settings. Call it only from server routes; the key lives in Vercel environment variables, never in the browser. Variables: `INTERVALS_ATHLETE_ID`, `INTERVALS_API_KEY` (no `NEXT_PUBLIC_` prefix). Routes are in `src/app/api/intervals/` and only answer when the request carries Louise's Supabase sign-in.
- Rules engine: plain TypeScript functions in `src/rules/`, one file per section of `docs/rules.md`, every threshold in one `rules.config.ts`. Each rule gets table-driven tests using the examples in the doc.

## Data (Supabase tables, suggested)

- `planned_sessions`: one row per session from `plan.json`, plus its current date (after drags), adjusted reps/band (after rules), source (`plan` or `manual`), status (`planned`, `done`, `skipped`).
- `activities`: runs from intervals.icu or typed in by hand: date, distance, time, avg pace, avg/max HR, laps (JSON), source (`garmin`, `manual`), linked `planned_session_id`.
- `session_results`: verdict (`on_target`, `slightly_off`, `miss`), per-rep verdicts, fade, flags. (No RPE: removed with the per-session rules, 21 Dec 2026.)
- `gym_sessions`: name (Pull, Push, Legs, BodyPump, Pilates, or custom), date, done, `legs_heavy`, `muscles` (empty means the defaults for its name), `is_class`, `class_time`, `gym`, `room`.
- `daily_checkins`: in the schema but unused. There is no daily check-in (decided 21 Dec 2026, Louise's call), and the rules that needed fatigue, sleep, niggle, illness or football were removed from `docs/rules.md` the same day.
- `adjustments`: log of every rule that fired: rule ID, what changed, when. Not shown in the app (Louise doesn't want to see changes); included in the export.

## How syncing works

- Garmin watch, then the Garmin Connect phone app, then intervals.icu (automatic push). The app never talks to Garmin directly.
- The app checks intervals.icu when it opens and when a run's tick is tapped. A PWA can't sync in the background.
- Tick a run: show "Finding your run…", then either "Is this your run?" (distance, pace, time, rep check) or "Not on your Garmin yet" (Check again / Enter it myself).
- Manual entry asks for distance and average pace only; time is worked out.
- If a Garmin run turns up later for a day entered by hand, show the "Found on your Garmin" banner (Use Garmin run / Keep mine). There's also a "Find it on my Garmin" button on that day's details.
- No laps: show the plan with dashes in place of actual values, and a tip to run it as a watch workout or press lap. Never ask Louise to type rep paces.
- Gym ticks just mark the session done. No sheet.
- Decided while building stage 2 (20 Dec 2026): "Not this run" shows the next Garmin run that day, or "Not on your Garmin yet". "Keep mine" saves the Garmin run unlinked so it isn't offered again. Unticking a run asks first, then removes the run logged against it. The sheet has extra states not in the designs: Garmin not connected, key not accepted, offline, couldn't reach intervals.icu. Saved runs don't store a start time yet, so details say "From your Garmin" without the time.

## Decisions already made

- Tabs: Home, Plan, Activities, Progress (the first was called Today, then briefly In focus, until 21 Dec 2026). Progress was added as a fourth tab on 21 Dec 2026 (Louise's call; it reverses the earlier "no Progress tab"). Settings is the cog on Home. In Plan, the switch reads "Week" and "16 week overview" (was "All 16 weeks"); the brief still calls that screen All 16 weeks.
- Louise can drag any session to any day this week or next. Dragging is never blocked. Rules in `docs/rules.md` marked "Block" apply to what the app itself schedules or adapts, not to her manual moves.
- No hard limits on weekly km increases, and no rule against hard sessions on consecutive days (removed on purpose).
- Easy runs are judged more leniently than the running chat's draft (already updated in `docs/rules.md`).
- Weeks 3 and later are read-only in the Plan tab, because the adaptive rules may rewrite them. Past weeks are read-only and show results.
- "How you're going" text comes from the improvement metrics in section 3 of the rules. It lives at the top of the Progress tab (design 60, decided 21 Dec 2026): one word (Improving, Flat, Declining; "Settling in" before week 5) and a sentence on why, then km per week as bars in phase colours, then "The details" rows (easy runs, intervals, threshold, long runs, sessions done). The rows come from section 3 (`src/rules/improvement.ts`, worded in `src/lib/progress.ts`) and show a dash until there's something to compare; intervals compare the latest session with the one before at the same rep distance, so that row fills in from week 2. Long-run drift is worked out from the laps. Time trials count towards the status but have no row. Checkpoints, the 5K best and the trends (VO2 max, cadence and so on) were tried and left off on purpose.
- Manual sessions are tagged "Manual". There's no "Added" or "On target" pill in Activities.
- Settings (decided 20 Dec 2026) holds: the Garmin connection status, the Export for Claude button (stage 6), and sign out. Race day is not chosen in Settings yet; the app shows Sat 10 Apr.
- Gym: week 1 starts with Tue Pull and Thu Push. Later weeks start empty; Louise adds gym sessions herself. (Renamed 21 Dec 2026 from "Back & biceps" and "Shoulders, chest, triceps"; sessions saved under the old names are renamed when the app loads.)
- Gym sessions and classes (21 Dec 2026, from the "Gym day" and "Classes" rows on the design canvas, https://claude.ai/artifact/W3jkapLQahYJKPjdvHrdSz). On Home a gym session shows what it works as chips under its name, and tapping it (on Home, in This week or in Plan) opens its details (`src/app/gym/[id]`): "Working" chips with × to remove, an Add button that opens "Add to working" (tick more, or type one under "Add new"), and "Delete this gym session". Defaults: Pull is Back, Biceps, Abs; Push is Shoulders, Triceps, Chest; Legs is Quads, Hamstrings, Glutes; her own start empty (`src/lib/gym.ts`). No "Heavy on legs" switch on screen. Classes: the Add sheet has an "It's a class" tickbox, ticked for BodyPump and Pilates and hers to tick for her own. A class shows its start time and place instead of chips, on Home and on its details: gym (Howick, the default, Auckland City, Newmarket) and room (Studio 1, Studio 2, Mind Body Studio, or one she adds, which is then offered again). BodyPump starts in Studio 1, Pilates in Mind Body Studio. The time uses the phone's own time picker. On Home, a strength session with muscles picked has no "Today" or "Next up" pill (it clashed with the chips): "Today", or "Next up · Tue 22 Dec", is a line above the name, and "Gym · strength" sits under the name (canvas board "Next up · gym", picked 21 Dec 2026). Runs, classes and sessions with no muscles keep the pill.
- All 16 weeks uses the design with the phase strip (40–44), not the one without (45–49).
- Changes after stage 2 (20 Dec 2026, asked for by Louise): dragging in the week view fixed for iPhone (the held workout stays on the page as a dashed gap, and the page can't scroll mid-drag). All 16 weeks keeps its top (header, week count, phase strip, key) pinned while the weeks scroll, and opens with this week just under it. (The "How you're going" box that sat above week 1 was removed on 21 Dec 2026.) Workout details show a grey-box loading screen (`src/app/session/[id]/loading.tsx`) when they take a moment to load.
- Changes on 21 Dec 2026, asked for by Louise: swipe left or right in the week view to change week (a workout being dragged never changes the week). The week follows the finger, with the next week sliding in beside it; letting go past a quarter of the screen, or with a quick flick, moves on, otherwise it springs back. Weeks 1 and 16 only give a little at their ends. The arrows slide the same way. Weeks headed "Week 5" show only the dates under the heading. The "Tap a workout to open it…" line is gone. A grey-box loading screen shaped like Today (`src/components/AppLoading.tsx`) shows while the app first opens.
- Tap feedback (21 Dec 2026, asked for by Louise, because first taps felt broken while a screen loaded): everything tappable dims while pressed, and cards and workouts also shrink slightly (`.press` in `globals.css`). A tapped tab, and the Week / All 16 weeks switch, change straight away. Every screen has a grey-box loading screen (`src/components/Skeletons.tsx`). Once signed in, the app fetches the other screens in the background (`Shell.tsx`).
- Brighter colours (21 Dec 2026, Louise's pick from the "Brighter · Inter Tight" board on the Today design canvas, https://claude.ai/artifact/W3jkapLQahYJKPjdvHrdSz): every session colour is brighter and more saturated; layout and type unchanged. The colours live in `LOOKS` in `src/lib/session.ts` and are listed in `designs/README.md`; the design files were updated to match.
- Phones (22 Dec 2026, asked for by Louise, as her iPhone showed colours and type lighter than her desktop): on touch screens the session colours are a touch stronger and workout names on Home tickets, Plan tiles and Activities cards are weight 460 instead of 400. Both are CSS variables in `globals.css` (a `(hover: none) and (pointer: coarse)` block); `LOOKS` points at them. Desktop is unchanged.
- All 16 weeks restyle (21 Dec 2026, from the design canvas): same type as the workout details step list (semi-bold 16px names, 13px detail, 16px medium times in a column, thin 3px bars), taller rows (64px) and more space around week headings. The "How you're going" box is removed. Designs 40–44 updated to match; 45–49 are unused and were left as they were.
- Smoother switching (21 Dec 2026, asked for by Louise): the Plan top bar and Week / 16 week overview switch live in `src/app/plan/layout.tsx`, so switching views only changes what's below; the switch's white pill slides. If a view or a tab takes longer than 250ms, its grey boxes fade in (below the switch for Plan views, the whole screen for tabs, from `Shell.tsx`); a quicker screen just appears, with no boxes. The tabs and Plan views have no `loading.tsx` on purpose, because Next.js shows those at once and they flashed (21 Dec 2026). Workout details and Settings still have one.
- Workout details for a Garmin run (21 Dec 2026, asked for by Louise): a "How it went" box under the summary gives the verdict from section 2 of the rules (`src/rules/judging.ts`, worded in `src/lib/howItWent.ts`), with no coloured box (Louise asked to remove it). Rep rows have no verdict pills (removed on her ask). In the step list, the right column leads with the pace (the target) with the time under it, except time trials and the race, which lead with the time; its heading reads "You ran". The top line reads "Intervals · Evo SL" with no time on the right (it's in the stats). Jog rows show just "400m" or "2min", without "Plan", as the watch sets them. Each jog between reps has its own smaller, greyer row. Under "Heart rate" there's a small graph of heart rate over the run (ink line, no pace line or key: tried and removed 21 Dec 2026) with the reps shaded in the session tint, from intervals.icu's streams (`/api/intervals/hr`, kept on the phone once fetched); it's hidden if the trace can't be had.
- Home (21 Dec 2026): once today is done, the big card shows the next workout, gym included (a run wins when both are on the same day), with a "Next up · <day>" pill and no tick. In This week, the "Next up" pill (was "Next") sits on the same next workout. On completed workout details, rep and block paces are bold (same size) so they scan down the list.
- To open without Safari's address bar, the app must be added from Safari (Share, Add to Home Screen) and opened from that icon. The Home Screen app keeps its own sign-in, separate from Safari's.

## Build order (each stage should work on its own before moving on)

**Progress:** stage 1 is done and live at https://running-plan-app-v1.vercel.app (checked on Louise's iPhone, 20 Dec 2026). Stage 2 is live and Settings shows Garmin as connected to her real intervals.icu account (20 Dec 2026). Lap matching checked on her first real run (week 1 intervals, 21 Dec 2026): a watch workout whose warm up and cool down auto-lapped every km, with stray lap-button laps; the matching now folds in laps under 30m or 10secs and joins the laps around the reps (a test uses her real laps). Stage 3 is done (21 Dec 2026): verdicts show on workout details ("How it went") and on the Home "Complete" row ("6:06/km avg · 50:45 · reps on target", design 08). Activities cards show no verdict, by Louise's choice. Stage 4 is built (21 Dec 2026): the Progress tab fills in by itself as runs arrive, and the status word starts at week 5. The temperature and illness filters in section 3 were removed (Louise's call). Stage 5 has begun (21 Dec 2026): the weekly speed-up (rule 1.8) is built (`src/rules/adaptation.ts`, applied in `src/lib/adapt.ts`, run from `store.tsx` when the app opens, skipped in a `?date=` preview). It logs to `adjustments` and writes the faster band to `adjusted`. The first review is Sun 27 Dec. The week 6 time trial rule (1.23) is built too (22 Dec 2026, in the same files): decided once the trial is logged from Garmin; if it's slow with no cause, weeks 7 and 8 repeat 5 and 6 and week 8 retests the trial (Louise's call); the only cause checked is a fade worked out from the laps, as the app can't see the weather (Louise's call). The missed-session rules are still to build. Stage 6 is built (22 Dec 2026): Settings has an "Export for Claude" card with Copy and Save as file (the share sheet on iPhone). It gives markdown (how it's going, results with rep paces and "How it went", the change log, all 16 weeks as they now stand, gym included) with the same data as JSON at the end (`src/lib/export.ts`). Louise deploys by clicking Push origin in GitHub Desktop. Tests: `npm test` (Vitest).

1. App shell: three tabs, Home, Plan (week view with drag, add gym or run, next week, 16-week list anchored to this week), workout details, Activities. Use real data from `plan.json`. Ticks save to Supabase.
2. intervals.icu sync: athlete ID and API key as Vercel environment variables, Settings shows the connection status with a Check connection button, matching runs to planned sessions, the log-a-run sheet states, the manual fallback, found-later banner.
3. Judging (section 2): verdicts on completed details and the Home "Complete" row (Activities cards left without, 21 Dec 2026).
4. Improvement (section 3): fill in the Progress tab (status word, the sentence, the detail rows), weekly status.
5. Adaptation (section 1) and limits (section 4). Decided 21 Dec 2026: the plan adapts week by week and only gets faster. Every Sunday night, rule 1.8 checks the last two sessions of each quality type and, if both beat the target by 8 s/km or more without fading, makes that type 3 s/km faster from the week after next (so the coming week, which Louise has already looked at, never changes). Heart rate isn't used. Reps, minutes, km, easy and long runs never change. Nothing is shown in the app; the new paces just appear in the plan, and each change goes in `adjustments` for the export. The missed-session, time-trial and gym rules stay, and the week 6 trial can still ease the plan if it's slow (Louise's call), but the week 13 trial only changes the race goal, never the training. Reps faster than their band count as on target in "How it went" (no "too fast" or "ease off").
6. Export for Claude: a button in Settings that copies or downloads the plan as it now stands, recent results and the adjustment log, as markdown plus JSON, for Louise's running chat.

## Not designed yet (ask Louise before building these)

- A ticked-off gym day; missed and skipped sessions.
- App icon and name (a placeholder icon and the name "Run" are in place).

## Style

- Writing in the app is short and plain. Units with no space (600m, 8.4km, 42min, 5:24/km, 158bpm). Seconds are "secs".
- Ask Louise before adding any feature, rule or screen that isn't in this brief or the designs.
