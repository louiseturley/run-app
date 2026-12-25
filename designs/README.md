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

The look was rebuilt on 24 Dec 2026 from Louise's Figma file (Activity-planning-app: Home, details, Plan, Activities, Progress and sheets). The HTML screens above and the canvases predate it: use them for behaviour and copy only. Where anything differs, Figma and these rules win.

- Set once: colours are CSS variables in `src/app/globals.css`, used through `src/lib/session.ts` (`INK`, `GREY`, `DIVIDER`, `SUBTLE`, `LOOKS`, `inkAlpha()`…). Text sizes are in `TYPE` in `src/components/ui.tsx`, named as in Figma. Never put a colour or font straight into a screen: `src/lib/look.test.ts` fails if one is.
- Font: Inter for everything.
- Colours: ink #111111, grey text #6B6B6B, placeholders #909090, header, fields, cards on Activities and the shoe card #F5F5F5, dividers #E5E5E5, outlined buttons #D2D2D2, delete and errors #B3261E.
- Session colours: intervals, threshold, tempo, goal pace, sharpener and time trials #00C9B7, easy #8F98FF, long #A3EE39, gym and race #1A1A1A, warm ups, jogs and cool downs #D9D9D9. The bars in Splits use a paler version of each. The 16 week overview has no session colours, on purpose.
- Header and footer: fixed on every screen, edge to edge. LT or a back button (40px, #DDDDDD) on the left, the cog on the right (not on Settings).
- Sections: 24px side padding, 48px above and below, with a 4px #F5F5F5 band between them (`Section`). No band (`band={false}`), changed by Louise on 24 Dec 2026: above "The details" on Progress and "From your plan" (16px above), above "Splits" (24px), above "For splits next time" (20px).
- Shoe card (Louise's Figma, 24 Dec 2026, late): a #F5F5F5 card, 8px corners, 40px under "From your plan" (or under the steps when there are no notes). "Wear", the shoe's name and one line on the left, the shoe 148px wide on the right.
- Home, once something is done: "Today" in grey, then a black 18px tick with each workout on one line ("Easy + strides 30min • Push Gym"), 24px above and below. Everything done today goes there, whatever is left. The big one is the first workout today still to do, run first, then gym, with "Today" above it, or "Also today" once something is done; any other gym session still to do sits under it as an "Also today" tile, never faded. A second run on the same day has no tile: both are in This week, each saying "Today". "Up next" shows only when nothing today is left to do (26 Dec 2026, asked for by Louise). No "Complete" and no verdict there. What's next reads "Up next: Tomorrow" or "Up next: Saturday" in grey, with the name under it.
- A finished workout, gym session or class says so in the grey line above its name: "Completed Wed 23 Dec", or "Completed today". Nothing on the right, no colour (Louise's pick, 25 Dec 2026).
- Sheets (25 Dec 2026, asked for by Louise): they slide up over 0.42secs and slide away again over 0.3secs, on the iPhone's own curve (`Sheet`). What changes inside one goes in `SheetBody`, so the sheet grows or shrinks to fit and new content fades in (Gym and Run, the class fields, the steps of logging a run). Pull a sheet down by its handle or header to close it (`usePullDown`). If a sheet is too tall for the screen, its handle and header stay put while the rest scrolls, with a thin line under them. Never open a sheet from a sheet: in "Add a workout" the Gym and Room choices unfold under their field, one at a time (`DropList`). On a class's own page they still open a sheet.
- The last part-kilometre in Splits drops its nought: "Last .91km". Everywhere else keeps it.
- Gym names (big): 12px above, on Home and on their own page; 16px to the chips or class details under them.
- Progress: 48px at the top and a 40px status word. Activities: white page, #F5F5F5 cards, the same switch as Plan.
- 16 week overview: 20px from a week's heading to its first row, 12px either side of the row dividers, 32px above and below a week. As the page scrolls, the 4px band moves under the stuck heading (no thin line); the next week's band meets it and pushes it up.
- Workout tiles: one 72px file per type in `public/tiles`, picked by `tileOf()` and `gymTileOf()` in `session.ts` (Louise's "long shadows" set, 24 Dec 2026). The week 16 sharpener has its own; Pull, Push, Legs and Pilates have their own, and BodyPump, other classes and her own gym sessions share `gym.svg`. Square files; the app rounds them to 4px, and finished ones keep their full colour in week rows. To change one, replace its file and raise the number in `CACHE` in `public/sw.js`, or phones keep the old one.
- Week rows: Home and Plan share `WorkoutRow`. On Home, a day with a run and a gym session gets a row for each, run first, both showing the day (25 Dec 2026). The line under "This week" reads "Workouts remaining: 4 of 6", then "Workouts done: 6 of 6" once they all are, with no km. The race counts too (26 Dec 2026). On Home, done rows leave the list for "Done (2)" under it (Louise's pick, 25 Dec 2026): closed to start with, a line above and below, 24px above and below its name, a plus that turns into a minus, then normal rows, not faded, each with the outlined tick, and 32px under the last. It isn't there when nothing is done, or when the whole week is: then every row shows, with its tick. In Plan's week done rows aren't faded either, and have the same outlined tick (`RowTick`: 24px circle, 1.5px ink line, 13px tick) where the drag handle would be. Only one place fades: done rows in the 16 week overview to 50%, so they stand apart without tiles or ticks (Louise tried 75%). No strike-through anywhere.
- Session graph (`SessionGraph`): one bar per step, as wide as it is long in minutes; reps tall, warm ups, cool downs and easy running mid, jogs low. Activities cards use the half-height one.
- Buttons (`Button`): primary is black, outline is grey-edged, danger is red-edged, text is quiet. Questions before undoing or deleting use `ConfirmSheet`, never the phone's own pop-up.
- Mobile only: on a computer the same column is centred.
- Units have no space (600m, 42min, 5:24/km). Seconds are "secs".
