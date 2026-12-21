// Every number the rules use, in one place. Each is from docs/rules.md; the comment says which rule.
// If a number here and the doc disagree, the doc wins: change both together.

export const JUDGING = {
  /** 2: the on_target window is lo minus 3 to hi plus 2 (s/km). */
  repFastSlack: 3,
  repSlowSlack: 2,
  /** 2: up to 4 s/km slower than the window is slightly_off; more is a miss. */
  repSlightlyOffBeyond: 4,
  /** 2: faster than lo minus 5 sets the overcooked flag (rule 1.14). */
  overcookedBelow: 5,
  /** 2: goal-pace blocks use lo = hi = g, with a window of g - 3 to g + 3. */
  goalPaceSlack: 3,

  /** 2, session verdict for rep-based sessions. */
  session: {
    onTargetCompleted: 0.8,
    onTargetShare: 0.8,
    onTargetMaxFade: 5,
    missCompletedBelow: 0.6,
    missShareBelow: 0.5,
    missRepCount: 2,
    missFadeOver: 10,
  },
  /** 2: fade classes. 5 or less fine, 6 to 10 caution, over 10 bad. */
  fadeFine: 5,
  fadeCaution: 10,
  /** 2: a threshold session's verdict is capped at slightly_off above this avg_hr. */
  thresholdHrCap: 185,

  /** 2: tempo needs 90% of planned block minutes for on_target; under 75% is a miss. */
  tempoMinutesOnTarget: 0.9,
  tempoMinutesMiss: 0.75,

  /** 2: easy runs. */
  easy: {
    onTargetSlowerThan: 345,
    slightlyOffFrom: 335,
    hrOnTarget: 155,
    hrMissFrom: 161,
    minutesOnTarget: 0.9,
    minutesMiss: 0.75,
  },
  /** 2: long runs. */
  long: {
    onTargetSlowerThan: 360,
    slightlyOffFrom: 345,
    hrOnTarget: 155,
    hrMissOver: 160,
    driftOnTarget: 8,
    driftMissOver: 12,
    minutesOnTarget: 0.9,
    minutesMiss: 0.75,
  },

  /** 2, time trials: within 3% of the distance, scale the time to the target. */
  trialDistanceTolerance: 0.03,
  /** 2, time trial verdicts by distance: beat, on_target up to, slightly_off up to (seconds). */
  trials: {
    3.22: { beat: 885, onTarget: 900, slightlyOff: 912 },
    5: { beat: 1395, onTarget: 1410, slightlyOff: 1420 },
  } as Record<number, { beat: number; onTarget: number; slightlyOff: number }>,
} as const;
