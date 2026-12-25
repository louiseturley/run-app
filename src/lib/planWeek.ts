// Plan's week view always opens on the current week. The one exception is going back from a workout or gym session
// opened there: it returns to the week it was opened from. Tapping any tab forgets that week.
const KEY = "plan-week";

/** Sent when the Plan tab is tapped while Plan is already showing. */
export const PLAN_TAPPED = "plan-tapped";

/** Opening something from this week, so Back can return to it. */
export const keepPlanWeek = (week: number) => sessionStorage.setItem(KEY, String(week));

export const forgetPlanWeek = () => sessionStorage.removeItem(KEY);

/** The week to go back to, once. Null means the current week. */
export function takePlanWeek(): number | null {
  const saved = Number(sessionStorage.getItem(KEY));
  forgetPlanWeek();
  return saved || null;
}
