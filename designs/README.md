# Designs

Final screens from Claude Design. Each file is one screen at 390px wide (iPhone). They were authored as Claude Design components, so open them for their HTML and inline styles: the colours, sizes, spacing and copy are exact. Some may not render perfectly in a plain browser because the design tool's runtime isn't included.

## Screens

| Files | Screen and state |
|---|---|
| 01–07 | Home: today's workout (intervals, threshold, easy, long run, gym only, easy + gym), rest day showing what's next |
| 08 | Home: today's workout complete, next one shown big |
| Figma | 07 and 08 were changed on 22 Dec 2026 in Louise's Figma file (Activity-planning-app, Screens page): the "Up next" heading replaces "Today" and the pill (the day moved to the line under it, "Saturday: Long run", on 23 Dec 2026), and the finished run's name is 21px. Figma wins over the HTML for these two |
| 10–14 | Log a run sheet (after the tick): checking Garmin, found, not synced yet, manual empty, manual filled |
| 20–21 | Workout details, upcoming (intervals, threshold) |
| 22–25 | Workout details, complete: with splits, without splits, Garmin run found later |
| 26 | Workout details for a manual run (with Delete) |
| 30–34 | Plan: this week, dragging a workout, add gym, add run, next week |
| canvas | Gym details, "Add to working", and classes (on Home, details, adding one, the room list): rows "Gym day" and "Classes" on the design canvas, https://claude.ai/artifact/W3jkapLQahYJKPjdvHrdSz (21 Dec 2026). The add-gym sheet there adds the "It's a class" tickbox, time, gym and room to design 32 |
| 40–44 | The rows are in use again (23 Dec 2026), but not the top: no week count, strip or key (see CLAUDE.md). All 16 weeks, with the phase strip: week 1, mid-plan opened on this week, scrolled up, race week, plan complete |
| 45–49 | All 16 weeks, without the strip (alternative; Louise to pick one) |
| 50–52 | Activities: all, runs only, empty |
| 60 | Progress: how you're going and km per week at a glance, then the details (shown mid-plan, week 6) |

## Design rules

The look changed on 23 Dec 2026 (Louise's pick: the board "Clean · tints between current and pale copy" on https://claude.ai/artifact/KABoW4Uj7yz9me5yQYk7Te). The HTML screens predate it: they still show green text, stronger tints, overlapping tickets and Inter Tight numbers. Where they differ, these rules win.

- Set once: colours and fonts live in `src/app/globals.css`, and screens use them through `src/lib/session.ts` (`INK`, `GREY`, `GREY_2`, `DIVIDER`, `inkAlpha()`, `LOOKS`…). Never put a colour or font straight into a screen. `src/lib/look.test.ts` fails if one is; its short list of exceptions (white, delete red, shoe cards, fixed session colours) is there too.

- Colour: page background white. Ink #161616, grey text #5E5E5E, lighter grey #909090 (tabs that aren't open), cards #F4F4F4, switches and boxes to fill in #F2F2F2, a switch that's off #CCCCCC, dividers rgba(22, 22, 22, 0.1). No green text, and no warm or green tint in the greys (the gym row's #EBEEE5 is the one exception). The app icon's background is the ink.
- Fonts: words (headings, workout names, sentences) are Inter Tight. Any number at 22px or bigger is Inter at 500 (in a 600 heading it keeps the heading's weight), and its unit follows it. Use `BigNumber`, `HeroNumber` or, for words with numbers in them, `Numbers` (`src/components/ui.tsx`). Smaller numbers stay Inter Tight.
- Week rows: Home and Plan share one row, `WorkoutRow` in `src/components/ui.tsx`: 52px high, 14px corners, 4px between rows, 16px side padding, the session's tint behind, name and minutes 20px at 500 with -0.02em spacing, "min" 12px, "Gym" and "5K" 14px. Done rows are struck through and half faded. Home adds the day and "+ Push"; Plan adds the Manual tag, drag handle and the tilt while dragging. Change the look in `WorkoutRow`, never in one screen.
- Type weights (22 Dec 2026): screen headings ("Today", "Up next", "Settings", a workout's day) 28px at 600. Anything 22px and up (headlines, big numbers, card titles, stat values, sheet titles) at 500, set once as `--display-weight` in `globals.css`. Week rows use `--name-weight` (500). Smaller text and sentences at 400, labels at 500 or 600 as now.
- Header: every screen starts with the same row: LT (14px) in a 40px grey (#EFEFEF) circle, or a round back button of the same size and grey, on the left, and a 24px cog on the right (not on Settings).
- Session colours: intervals #00C9B7, threshold/quality B #4B57E8, easy #8F98FF, long #A4EC3F, gym and race ink #161616 (gym is grey #8A938F as a dot).
- Row tints: intervals #BEF5ED, gym and race #EBEEE5, threshold #D3D8FF, easy #E8EAFF, long #E1FAB9. Phones get them a touch stronger (`globals.css`).
- Shoe cards: Evo SL on #F4F0E6, Superblast on #ECEAF8, with the drawings in `assets/`.
- Session scale: thin vertical ticks, warm-up and cool-down in lavender, work reps taller in the session colour.
- Complete: tick circle beside the headline (one per workout on two-workout days). Done rows are struck through and faded.
- Bottom nav: four items (Home, Plan, Activities, Progress) with icons, a floating frosted bar 22px from the bottom.
- Units have no space (600m, 42min, 5:24/km). Seconds are "secs".
