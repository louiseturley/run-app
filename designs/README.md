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

- Font: Inter Tight. Page background white. Ink #0E2A2C, grey text #4F5B57, dividers rgba(14, 42, 44, 0.1).
- Type weights (22 Dec 2026): screen headings ("Today", "Up next", "Settings", a workout's day) 28px at 600. Anything 22px and up (headlines, big numbers, card titles, stat values, sheet titles) at 500, set once as `--display-weight` in `globals.css`. List rows (Home tickets, Plan tiles) use `--name-weight` (400, 460 on phones). Smaller text and sentences at 400, labels at 500 or 600 as now.
- Header: every screen starts with the same row: LT (14px) in a 40px grey (#EEF0EC) circle, or a round back button of the same size and grey, on the left, and a 24px cog on the right (not on Settings).
- Session colours: intervals #00C9B7, threshold/quality B #4B57E8, easy #8F98FF, long #A4EC3F, gym #0E2A2C (grey #8A938F as a dot).
- Ticket tints: intervals #B0ECE3 (softened from #A6F2E7 on 22 Dec 2026; the screens still show the old one), gym #E4E8DC, threshold #C3C9FF, easy #E0E2FF, long #D6F99E.
- Shoe cards: Evo SL on #F4F0E6, Superblast on #ECEAF8, with the drawings in `assets/`.
- Session scale: thin vertical ticks, warm-up and cool-down in lavender, work reps taller in the session colour.
- Complete: tick circle beside the headline (one per workout on two-workout days). Done tickets are struck through, faded, lighter weight.
- Bottom nav: four items (Home, Plan, Activities, Progress) with icons, a floating frosted bar 22px from the bottom.
- Units have no space (600m, 42min, 5:24/km). Seconds are "secs".
