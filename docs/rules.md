# Training plan rules for the app

2026-12-20 · Louise

Exact rules for running the 16-week 5K plan (23:48 to 23:00) in code. All paces are seconds per km, and every number is a default I set, so you can tune it.

**Changes from the running chat's version (20 Dec 2026):** no hard limit on weekly km increases (old 4.5 removed) and no rule against hard sessions on consecutive days (old 4.1 removed; the rescheduling rules 1.2, 1.3 and 1.25 now only suggest a day). Easy runs are judged more leniently: on target up to 5:45/km and HR 155, miss only faster than 5:35/km or HR 161+ (fatigue trigger T3 moved to 161 to match). Removed: no quality run the day after the long run (from 4.3), and the long run's 10-minute cap over the longest run in the past 21 days (from 4.8). Long-run band corrected to 6:05 to 6:35 to match the plan. IDs are kept as they were, so 4.1 and 4.5 are simply absent.

## Inputs and definitions

Every rule below reads these fields. Paces are seconds per km (s/km): 4:36 = 276, 4:46 = 286, 5:00 = 300, 6:00 = 360.

Per session (logged after each run)

| Field | Type | Notes |
|---|---|---|
| session_type | enum | interval, threshold, tempo, goal_pace, easy, long, strides, time_trial |
| planned / actual reps, minutes, km | numbers | actual from laps |
| rep_paces[] | s/km list | one per work rep or block |
| avg_pace, avg_hr, max_hr | numbers | whole run, warm-up and cool-down excluded for quality sessions |
| rpe | 1 to 10 | my own rating of the work portion |
| temp_c | number | for the heat filter |
| notes | text | wind, hills, pain, illness |

Per day (a 20-second check-in)

| Field | Type | Notes |
|---|---|---|
| fatigue | 1 to 5 | 1 fresh, 5 wrecked |
| sleep_hours | number | self-reported, since the watch isn’t worn to sleep |
| niggle | none, mild, stop | mild = 3/10 or less and no change in stride |
| illness | none, above_neck, below_neck, fever |  |
| football_min, football_type | number, match or training |  |
| gym_legs_heavy | yes or no | squat, deadlift or lunge at effort 8/10 or more |

Status labels (used in every section)

- on_target, slightly_off, miss: the session verdict from section 2.

- skipped: not done at all.

- hard session: a quality run (Quality A or Quality B), a long run, a football match of 45 min or more, or a heavy leg gym session.

- down week: weeks 4, 8, 12 (and 15 to 16 as taper).

Dates are a calendar week, Monday to Sunday. Week 1 starts Mon 21 Dec 2026. The race is Sat 10 or Sun 11 Apr 2027 and does not move.

## 1. Adaptation rules

Rules run in the order listed after each logged session and at the Sunday-night weekly review. Where two rules conflict, the one that cuts load more wins. “Round down” means to a whole rep or whole minute. Verdicts (on_target, slightly_off, miss) come from section 2.

Missed sessions

| ID | Trigger | Action |
|---|---|---|
| 1.1 | Easy run (Run 3) skipped | Drop it. No make-up, no change next week. |
| 1.2 | Long run skipped | Reschedule once in the same Mon to Sun week, preferably on a day with no hard session the day before or after (a suggestion, never enforced). Otherwise drop it. Next week’s long run stays at its planned length, never extended. |
| 1.3 | One quality session skipped | Same rescheduling rule as 1.2. The app suggests a day away from the other quality session, but any day is allowed. If it isn’t done that week, drop it. |
| 1.4 | Both quality sessions skipped, or 1 or fewer runs done in the week | Repeat that week next week. All later weeks move back 7 days (see 1.5). |
| 1.5 | Shifts push the plan past the fixed race date | Remove weeks in this order until it fits: week 8, week 12, week 7. If still over, set the race goal from the latest time trial with the formula in 1.26 and keep the remaining weeks in order. |
| 1.6 | Days since last completed run: 0 to 3 | No change. |
| 1.6 | 4 to 7 days | Repeat the last completed week once at 100% volume. |
| 1.6 | 8 to 14 days | Next week at 80% of the last completed week’s km, quality reps minus 1, no goal-pace blocks. Then repeat the last completed week. |
| 1.6 | 15 to 28 days | Go back 2 plan weeks. Week one back: 70% volume, no quality. Week two back: 85% volume, Quality A only with reps minus 2. |
| 1.6 | More than 28 days | Restart at week 1. Run a 3.22 km time trial in week 3 to re-baseline (it replaces the week 6 trial). |

Sessions that went well or badly

A session is good if it is on_target and rpe is 7 or lower (quality) or 4 or lower (easy, long). It is bad if it is a miss, or quality with rpe 9 or higher, or quality with avg_hr above 188.

| ID | Trigger | Action |
|---|---|---|
| 1.7 | One on_target or slightly_off session | No change. Log it. |
| 1.8 | Two same-type sessions in a row are good, every rep in the faster half of the band, and last-rep fade is 3 s/km or less | Next session of that type: pace band minus 2 s/km (interval) or minus 3 s/km (threshold), both ends. Cumulative limit: minus 6 s/km (interval) and minus 9 s/km (threshold) from the plan’s original band. Never past the caps in section 4. |
| 1.9 | Two same-type sessions in a row are slightly_off or miss | Hold: next of that type repeats the same reps, minutes and band, no progression. |
| 1.10 | Three same-type sessions in a row slightly_off or miss, or two misses in a row | Reduce: next of that type has reps or minutes x0.8 (round down, minimum 3 reps or 8 minutes), and band plus 3 s/km (interval) or plus 5 s/km (threshold, goal pace). Resume the plan after one on_target. |
| 1.11 | Any bad quality session | Next quality session volume x0.75 (round down). Also ask for the daily check-in and apply 1.18 to 1.20 if fatigue is 4 or more. |
| 1.12 | Last-rep fade 6 to 10 s/km (fade defined in section 2) | Next occurrence of that session holds (1.9). |
| 1.13 | Last-rep fade more than 10 s/km | Next occurrence: reps minus 1, band plus 3 s/km. |
| 1.14 | 50% or more of reps more than 5 s/km faster than the fast end of the band | Verdict capped at slightly_off (overcooked). No progression credit. Show a “hold back” note. |

Illness

| ID | Trigger | Action |
|---|---|---|
| 1.15 | above_neck symptoms only (no fever, no chest) | Easy runs only, at most 60% of planned minutes, rpe 3 or lower, no strides. Quality sessions are skipped, not rescheduled. Resume the plan after 24 hours symptom-free. |
| 1.16 | below_neck symptoms or any fever | No running until 24 hours with no fever and symptoms clearly easing. Then apply the table below by days since the last run. |
| 1.16 | 1 to 3 days off | First run easy, 30 minutes at most. Then follow the plan, skipping what was missed. |
| 1.16 | 4 to 7 days off | First 2 runs easy, 40 minutes at most, no strides. Then apply 1.17 and repeat the last completed week. |
| 1.16 | 8 days or more | Apply 1.6 by days since last run, plus 1.17. |
| 1.17 | First quality session after any illness | Reps x0.8 (round down), bands plus 5 s/km (interval, threshold, goal pace). Progression rule 1.8 is off for 14 days. |

Fatigue and niggles

Fatigue triggers, counted over the last 7 days: T1 fatigue 4 or more on 2 days in a row; T2 sleep under 6 hours on 3 of the last 5 nights; T3 easy run with avg_hr 161 or more at pace 6:00 to 6:40 and temp under 25 C; T4 a bad quality session (1.11); T5 last-rep fade over 10 s/km; T6 two skipped sessions for tiredness.

| ID | Trigger | Action |
|---|---|---|
| 1.18 | 1 trigger | Next quality session: reps or minutes x0.75 (round down). Bands unchanged. |
| 1.19 | 2 or more triggers | Fatigue hold: next quality session becomes an easy run of 30 to 40 minutes plus 4 strides. The day after is a rest day. |
| 1.20 | Two fatigue holds in 14 days, or triggers present 2 weeks in a row | Insert an unplanned down week: km x0.7 of the last week, one quality session only (Quality A at x0.7), long run x0.8. Later weeks move back 7 days (1.5). |
| 1.21 | niggle = mild | Easy runs only for 3 days, no strides, no quality. If gone, resume. If still mild on day 4, easy only for 4 more days. |
| 1.22 | niggle = stop, or pain over 3/10, or a changed stride | No running for 2 days. If pain returns on an easy run, or lasts 5 days, pause the plan and see a physio, then apply 1.6 from the last run. For a fever that lasts more than 3 days, or chest symptoms, see a doctor. |

Time trial results

Bands are defined in section 2. Cause check = any of: temp 25 C or more, strong wind, illness in the last 7 days, sleep under 6 hours the night before, or a split difference (second half minus first half) over 8 s/km.

| ID | Trigger | Action |
|---|---|---|
| 1.23 | Week 6 time trial 14:45 or faster | Interval and threshold bands minus 3 s/km from week 7 (on top of 1.8, capped by limit 4.12). |
| 1.23 | 14:46 to 15:00 | No change. |
| 1.23 | 15:01 to 15:12 | Hold progression one week: week 7 uses 5 x 1000 m (not 6) and a 20-minute tempo (not 25). |
| 1.23 | Slower than 15:12, with a cause | No change. Log the cause. |
| 1.23 | Slower than 15:12, no cause | Weeks 7 and 8 become repeats of weeks 5 and 6. Interval and threshold bands plus 3 s/km for 2 weeks. Later weeks move back 14 days (1.5). |
| 1.24 | Week 13 5K time trial 23:15 or faster | Race goal stays 23:00. Weeks 14 and 15 goal-pace blocks at 276 s/km (4:36). |
| 1.24 | 23:16 to 23:40 | Race goal 23:00 as a stretch, plan A 23:10. Goal-pace blocks at 278 s/km (4:38). |
| 1.24 | Slower than 23:40 | Race goal 23:15. Goal-pace blocks at 279 s/km (4:39). If slower than 23:55 with no cause: goal 23:30, blocks at 282 s/km (4:42). |
| 1.25 | A time trial can’t be done in its week | Do it any day in the next 7 days, preferably with no hard session the day before or after (a suggestion, never enforced). If not done by then, drop it. If the week 13 trial is dropped, set the race goal from the week 6 trial using 1.26. |
| 1.26 | Any time trial or race of 3 km or more | Predicted 5K seconds = time x (5 / km)^1.06. Show it. It changes the race goal only through 1.24 and 1.5. Example: 14:45 over 3.22 km predicts 23:31. |

Football and gym load

Football points per week: a match of 45 minutes or more counts 2, a training of 60 minutes or more counts 1.

| ID | Trigger | Action |
|---|---|---|
| 1.27 | 0 to 1 football points in the week | No change. |
| 1.28 | 2 points | Keep Quality A. Quality B reps or minutes x0.7 (round down). Long run minus 10 minutes. |
| 1.29 | 3 or more points | Quality B becomes an easy run of 40 minutes plus 4 strides. Long run x0.8 (minimum 40 minutes). Quality A kept at x0.8 if there are 48 hours or more since the last match. |
| 1.30 | A match of 45 minutes or more in the 24 hours before a quality run | Move that run to at least 48 hours after the match. If it can’t move, convert it to an easy run. |
| 1.31 | gym_legs_heavy in the 24 hours before a quality run | That session reps minus 1 (minimum 3) or x0.8, whichever is smaller. Bands unchanged. |
| 1.32 | gym_legs_heavy in the 24 hours before the long run | Pace cap 6:35 per km (395 s/km), duration unchanged. |
| 1.33 | Hard sessions in any 7 days would reach 4 or more | Downgrade Quality B to an easy run first. If still 4, downgrade the long run by x0.8. |

## 2. Judging each session type

Work reps are read from the lap data. Warm-up (12 min) and cool-down (10 min) are never scored. Every pace is s/km.

Rep verdict (intervals, threshold blocks, goal-pace blocks)

Each work rep has a band with fast end lo and slow end hi. The on_target window is lo minus 3 to hi plus 2.

| Rep pace p | Rep verdict |
|---|---|
| lo - 3 or slower, up to hi + 2 | on_target |
| 1 to 4 s/km slower than hi + 2 | slightly_off |
| more than 4 s/km slower than hi + 2 (so above hi + 6) | miss |
| faster than lo - 3 | slightly_off (too fast). If p is below lo - 5, also set the overcooked flag (rule 1.14). |

Goal-pace blocks use lo = hi = g, where g is that week’s goal-pace target, so the on_target window is g - 3 to g + 3.

Session verdict (rep-based sessions)

Let c = reps completed divided by reps planned, and fade = last rep pace minus the average of the first two rep paces (positive means slowing).

| Verdict | Condition |
|---|---|
| on_target | c is 0.8 or more, AND at least 80% of completed reps are on_target, AND no rep is a miss, AND fade is 5 or less |
| miss | c is under 0.6, OR fewer than 50% of completed reps are on_target, OR 2 or more reps are a miss, OR fade is over 10 |
| slightly_off | anything else |

Fade classes: 5 or less = fine, 6 to 10 = caution (rule 1.12), over 10 = bad (rule 1.13). Expected effort (rpe): intervals 7 to 8, threshold 7, goal pace 7 to 8, time trial 9.

Bands by session type

| Type | Band (s/km) | Verdict rule |
|---|---|---|
| Interval, reps up to 800 m | 265 to 275 (4:25 to 4:35) | Rep and session verdict above. Recovery: 400 m easy jog, pace ignored. |
| Interval, 1000 m reps | 268 to 278 (4:28 to 4:38) | Same. |
| Interval, 1200 m reps | 270 to 280 (4:30 to 4:40) | Same. |
| Threshold blocks of 8 to 12 min | 298 to 305 (4:58 to 5:05) | Same, one rep per block. Recovery 2 min easy jog. Verdict is capped at slightly_off if avg_hr is over 185. |
| Tempo, one continuous block of 15 to 25 min | 300 to 308 (5:00 to 5:08) | One rep. on_target needs block minutes of 90% or more of planned. Under 75% of planned minutes is a miss. |
| Goal-pace blocks | g = 280 (week 9), 278 (weeks 10 and 11), 276 (weeks 14 and 15), or the value set by rule 1.24 | Window g - 3 to g + 3. Recovery 3 min easy jog (2 min in week 15). |
| Easy run | no lower pace limit | on_target: avg_pace 345 or slower (5:45) AND avg_hr 155 or lower AND minutes 90% or more of planned. slightly_off: avg_hr 156 to 160, or avg_pace 335 to 344 (5:35 to 5:44), or minutes 75% to 89%. miss: avg_hr 161 or more, or avg_pace faster than 335 (5:35), or minutes under 75%. If temp_c is 25 or more, add 5 bpm to every HR limit. |
| Long run | 365 to 395 (6:05 to 6:35) | on_target: minutes 90% or more of planned, avg_pace 360 or slower, avg_hr 155 or lower, and HR drift (second-half avg_hr minus first-half) 8 bpm or less. slightly_off: minutes 75% to 89%, or avg_pace 345 to 359, or avg_hr 156 to 160, or drift 9 to 12. miss: minutes under 75%, or avg_pace faster than 345, or avg_hr over 160, or drift over 12. Same heat adjustment. |
| Strides | about 20 s each, rpe 6 to 8, no pace check | on_target: planned strides minus 1 or more, each 15 to 25 s. slightly_off: half or more done. miss: under half. A strides verdict never triggers a rule in section 1. |

Time trials

Use the time at the exact distance from cumulative laps. If measured distance is within 3% of the target (3.12 to 3.32 km, or 4.85 to 5.15 km), scale the time to the target distance. Otherwise ignore it as a benchmark. Pacing is even if the second-half pace minus the first-half pace is within 8 s/km either way.

| Trial | Beat | on_target | slightly_off | miss |
|---|---|---|---|---|
| Week 6, 3.22 km (baseline 15:07 on 18 Nov) | 885 s or less (14:45) | 886 to 900 s (14:46 to 15:00) | 901 to 912 s (15:01 to 15:12) | over 912 s |
| Week 13, 5 km (baseline 23:49 on 15 Dec) | 1395 s or less (23:15) | 1396 to 1410 s (23:16 to 23:30) | 1411 to 1420 s (23:31 to 23:40) | 1421 s or more (23:41 or slower) |

Race day (10 or 11 Apr): target 23:00 (1380 s), or the goal set by rule 1.24. Verdict is not scored.

What each week prescribes

Bands from the tables above. Quality A is the interval session, Quality B the threshold, tempo, goal-pace or time-trial session. Strides: 4 per easy run in weeks 1 to 4, then 6 (20 s each, 60 s walk or jog recovery).

| Wk | Starts | Quality A | Quality B | Easy (min) | Long (min) | Approx km |
|---|---|---|---|---|---|---|
| 1 | 21 Dec | 5 x 600 m | 2 x 8 min threshold | 30 | 50 | 28 |
| 2 | 28 Dec | 6 x 600 m | 3 x 8 min threshold | 35 | 60 | 34 |
| 3 | 4 Jan | 5 x 800 m | 2 x 12 min threshold | 35 | 70 | 35 |
| 4 | 11 Jan | 4 x 800 m | 15 min tempo | 30 | 55 | 28 |
| 5 | 18 Jan | 5 x 1000 m | 3 x 10 min threshold | 40 | 70 | 38 |
| 6 | 25 Jan | 5 x 600 m (light) | 3.22 km time trial | 40 | 70 | 33 |
| 7 | 1 Feb | 6 x 1000 m | 25 min tempo | 40 | 75 | 39 |
| 8 | 8 Feb | 4 x 800 m | 15 min tempo | 30 | 55 | 28 |
| 9 | 15 Feb | 5 x 1200 m | 3 x 1.6 km at g = 280 | 40 | 75 | 39 |
| 10 | 22 Feb | 6 x 1000 m | 2 x 2.4 km at g = 278 | 40 | 75 | 39 |
| 11 | 1 Mar | 6 x 1000 m | 3 x 1.6 km at g = 278 | 40 | 75 | 39 |
| 12 | 8 Mar | 5 x 600 m | 20 min tempo | 30 | 60 | 30 |
| 13 | 15 Mar | 5 x 800 m | 5 km time trial | 40 | 70 | 36 |
| 14 | 22 Mar | 5 x 1000 m | 2 x 2.4 km at g = 276 | 35 | 65 | 35 |
| 15 | 29 Mar | 5 x 600 m | 3 x 1 km at g = 276 | 30 | 50 | 28 |
| 16 | 5 Apr | 4 x 400 m sharpener (band 265 to 275, not scored) | 20 min easy plus strides | none | race on Sat 10 or Sun 11 Apr | 17 |

## 3. Measuring improvement

The main signal is time-trial results. Efficiency numbers from easy and threshold runs fill the gaps between trials. Compare only like with like: same session type and same rep distance. (Temperature and illness filters removed on 21 Dec 2026: the app has no temperature, and illness only comes from the optional check-in.)

Benchmarks so far

| Date | Effort | Time | Pace | 5K equivalent |
|---|---|---|---|---|
| 21 Dec 2023 | 5 km (old PB) | 25:03 | 4:59 | 25:03 |
| 31 Aug 2026 | 5.04 km | 27:38 | 5:29 | about 27:24 |
| 18 Nov 2026 | 3.22 km time trial | 15:07 | 4:42 | 24:06 (Riegel) |
| 15 Dec 2026 | 5 km (current PB) | 23:49 | 4:46 | 23:49 |

The 5K equivalent of a trial is time x (5 / km)^1.06. From my own data, the 3.22 km trial predicted 24:06 and I then ran 23:49, so this formula reads about 1% slow for me. Compare trial to trial, not trial to a 5K.

Metrics

| ID | Metric | Formula | Improving | Flat | Declining |
|---|---|---|---|---|---|
| 3.1 | Trial progress | 5K equivalent of the latest trial or race vs the one before | 0.5% or more faster | within 0.5% | more than 0.5% slower |
| 3.2 | Easy-run efficiency (EF) | (60000 / avg_pace) / avg_hr, using easy and long runs of 25 minutes or more with avg_hr 135 to 155. Median of the last 4 weeks vs median of the 4 weeks before. | up 2% or more | within 2% | down 2% or more |
| 3.3 | Interval quality | For the same rep distance: mean rep pace, avg_hr and fade | mean rep pace 2 s/km faster or more at the same or lower avg_hr, or the same pace with avg_hr 3 bpm lower, with fade no worse | none of the other two | pace slower by 2 s/km or more, or fade up by 3 s/km or more |
| 3.4 | Threshold quality | Avg_hr of threshold blocks at the same pace (within 3 s/km) over 4 weeks | avg_hr down 3 bpm or more at the same pace, or pace 3 s/km faster at avg_hr within 2 bpm | none of the other two | avg_hr up 3 bpm or more at the same pace |
| 3.5 | Long-run drift | Second-half avg_hr minus first-half avg_hr, same 4-week windows | falls 2 bpm or more | within 2 bpm | rises 2 bpm or more |
| 3.6 | Adherence | Sessions completed (not skipped) divided by sessions planned, rolling 4 weeks (16 planned) | 85% or more is good | 70% to 84% watch | under 70% poor |

Reference values

| Metric | Baseline | Source |
|---|---|---|
| EF (3.2) | about 1.11 | 6 Oct 2026 (6:00 at HR 150 = 1.111) and 20 Oct (6:11 at HR 145 = 1.115) |
| Weekly volume | 32 km | October 2026 weeks |
| Garmin VO2 max | 51 | late October 2026 |
| Cadence, ground contact, stride length | 177 spm, 239 ms, 1.18 m | 15 Dec 5K (2023: 171, 249, 1.16) |

Weekly status (from week 5, using the last 4 weeks)

| Status | Condition | Action |
|---|---|---|
| improving | at least 2 of metrics 3.1 to 3.5 are improving and none declining | none |
| flat | everything else | none |
| declining | 2 or more of metrics 3.1 to 3.5 are declining | Count as one fatigue trigger (rule 1.18) and show a prompt to check sleep and load. If declining for 2 weeks in a row, apply rule 1.19. |

Garmin VO2 max (up 1 or more over 4 weeks = rising) and the running form numbers (cadence, ground contact, stride length) are shown as trends only. They are noisy and are never scored or used to change a prescription.

Checkpoints on the way to 23:00

| When | Target | If missed |
|---|---|---|
| Week 6, 3.22 km | 15:00 or faster (5K equivalent 23:55) | Rule 1.23 |
| Week 13, 5 km | 23:30 or faster | Rule 1.24 |
| Race, 10 or 11 Apr | 23:00 | Goal as set by rule 1.24 |

## 4. Hard limits

These override every rule in section 1. If an adaptation would break a limit, apply the limit instead. “Block” means the app refuses to schedule or prescribe it. “Warn” means it shows a warning and the user can confirm.

Spacing and load

| ID | Limit | Enforcement |
|---|---|---|
| 4.2 | At most 3 hard sessions in any rolling 7 days. | Block |
| 4.3 | At most 2 quality runs per week. | Block |
| 4.4 | At least 1 full day with no running and no football in every Mon to Sun week. | Block |
| 4.6 | Down weeks: a down week is at most 82% of the previous week’s km. There must be a down week at least every 5th week. If compression (rule 1.5) removes down weeks, keep at least one in any 5 weeks. | Block |
| 4.7 | Weeks 14 to 16: weekly km never above the previous week. | Block |

Single sessions

| ID | Limit | Enforcement |
|---|---|---|
| 4.8 | Long run: at most 35% of weekly km, and at most 80 minutes. Never lengthened to make up a missed one. | Block |
| 4.9 | Never more reps or minutes than prescribed. The only extra allowed is up to 10 extra easy minutes on a long run, at most once every 14 days, and only if rpe is 3 or lower. | Block |
| 4.10 | Never turn an easy or long run into a quality run, and never add an extra session to catch up. | Block |
| 4.11 | Pace caps, regardless of progression: interval no faster than 260 s/km (4:20), threshold and tempo no faster than 290 s/km (4:50), goal-pace blocks no faster than 276 s/km (4:36), easy and long runs no faster than 345 s/km (5:45). | Block |
| 4.12 | Progression limits: interval band at most 6 s/km below its original, threshold at most 9 s/km below, and no band moves faster by more than 3 s/km in one week. | Block |

Heart rate, heat and body

| ID | Limit | Enforcement |
|---|---|---|
| 4.13 | Any session with avg_hr above 188, or HR at 192 or more for 60 seconds in a non-trial session: flag as too hard. Any max_hr above 196: treat as a sensor error unless confirmed, in which case update max HR. | Warn |
| 4.14 | Heat: at 25 to 29 C, bands plus 4 s/km and HR limits plus 5 bpm. At 30 C or more, move the quality session to a cooler time or convert it to an easy run. | Block at 30 C |
| 4.15 | Pain over 3/10 or any change in stride: stop the session. Never prescribe running through it (rule 1.22). | Block |
| 4.16 | No quality run, long run or time trial within 24 hours of a fever ending (rule 1.16). | Block |

Time trials, taper and race

| ID | Limit | Enforcement |
|---|---|---|
| 4.17 | A time trial needs at least 48 hours with no hard session before it, no football match or heavy leg gym in the 48 hours before, and no illness in the 7 days before. | Block |
| 4.18 | Race week: the last quality run is at least 4 days before the race. No football match in the 72 hours before, no heavy leg gym in the 48 hours before, no run over 45 minutes except the race, and no new session types. | Block |
| 4.19 | The race date is fixed (Sat 10 or Sun 11 Apr 2027). The plan is never extended past it. Total shifts from missed weeks or illness are at most 4 weeks, then rule 1.5 applies. | Block |

Open points for you to decide

- Football: points (1.27 to 1.29) assume you may return to football. If the season stays off, ignore them.

- Illness and injury rules are conservative defaults, not medical advice. For anything that doesn’t settle in a few days, see a doctor or physio.
