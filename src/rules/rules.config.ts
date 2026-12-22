// Every number the rules use, in one place. Each is from docs/rules.md; the comment says which rule.
// If a number here and the doc disagree, the doc wins: change both together.

export const JUDGING = {
  /** 2: anything up to hi plus 2 is on_target; faster than lo minus 3 is only noted as tooFast (s/km). */
  repFastSlack: 3,
  repSlowSlack: 2,
  /** 2: up to 4 s/km slower than the window is slightly_off; more is a miss. */
  repSlightlyOffBeyond: 4,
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

export const FEEDBACK = {
  /** 2, feedback: the last rep within 4 s/km of the start is steady. */
  steadyWithin: 4,
  /** 2, feedback: steady start to finish, but reps more than 10 s/km apart, is uneven. */
  unevenSpread: 10,
  /** 2, feedback: quicker than the band by 8 s/km or more is well over target. */
  wellOver: 8,
  /** 2, feedback: heart rate rising up to 10 bpm across the reps is normal; 15 or more without speeding up is a climb. */
  hrNormalRise: 10,
  hrClimb: 15,
  /** 2, feedback: threshold blocks 10 bpm or more under the limit are comfortable. */
  hrComfortableUnder: 10,
  /** 2, feedback: heart rate is left out for reps under 2 minutes, or readings outside these (4.13: over 196 is a sensor error). */
  hrMinRepSecs: 120,
  hrLowest: 100,
  hrSensorError: 196,
} as const;

export const IMPROVEMENT = {
  /** 3: metrics compare the last 4 weeks with the 4 weeks before. */
  windowDays: 28,
  /** 3: the 5K equivalent of a trial is time x (5 / km)^1.06. */
  riegel: 1.06,
  /** 3, benchmarks: the trial before the plan's first one (3.22km in 15:07 on 18 Nov 2026). */
  previousTrial: { date: "2026-11-18", km: 3.22, time_s: 907 },
  /** 3.1: 0.5% or more faster is improving, more than 0.5% slower is declining. */
  trialPct: 0.5,
  /** 3.2: easy and long runs of 25 minutes or more, with avg_hr 135 to 155. Up or down 2% or more. */
  efMinMinutes: 25,
  efHrLow: 135,
  efHrHigh: 155,
  efPct: 2,
  /** 3.3: rep pace 2 s/km faster (or slower); the same pace with heart rate 3 bpm lower; fade up 3 s/km. */
  intervalPace: 2,
  intervalHr: 3,
  intervalFadeWorse: 3,
  /** 3.4: the same pace is within 3 s/km; heart rate 3 bpm lower or higher; or 3 s/km faster at heart rate within 2. */
  thresholdSamePace: 3,
  thresholdHr: 3,
  thresholdFasterPace: 3,
  thresholdHrWithin: 2,
  /** 3.5: drift falls or rises by 2 bpm or more. */
  driftBpm: 2,
  /** 3.6: 85% or more is good, 70% to 84% watch, under 70% poor. */
  adherenceGood: 0.85,
  adherenceWatch: 0.7,
  /** Weekly status: from week 5; 2 or more metrics improving (and none declining), or 2 or more declining. */
  statusFromWeek: 5,
  statusCount: 2,
} as const;

export const ADAPTATION = {
  /** 1.8: both of the last two sessions of a type beat the fast end of their band by this much (s/km). */
  speedupBeatBy: 8,
  /** 1.8: and the last rep faded this much or less (s/km). */
  speedupMaxFade: 5,
  /** 1.8: a session counts only with this share of its reps done (tempo: of its minutes). */
  speedupMinReps: 0.8,
  speedupMinTempoMinutes: 0.9,
  /** 1.8: how much faster each change makes the band (s/km). */
  speedupShift: 3,
  /** 1.8: at most once every 14 days per type. */
  speedupEveryDays: 14,
  /** 1.8: the review runs on Sunday from this hour, New Zealand time. */
  reviewHour: 21,
  /** 4.12: the most a band can move faster than the plan's original, in total (s/km). */
  maxTotal: { interval: 6, threshold: 9 },
  /** 1.23, week 6 time trial (3.22km): 14:45 or faster, up to 15:00, up to 15:12 (seconds). */
  trial6: { fasterUpTo: 885, noChangeUpTo: 900, holdUpTo: 912 },
  /** 1.23: a cause for a slow trial is a second half more than 8 s/km slower than the first. */
  trialSplitCause: 8,
  /** 1.23: bands move 3 s/km (faster for a quick trial, slower for 2 weeks after a slow one). */
  trialShift: 3,
  /** 1.23, slow with no cause: weeks 7 and 8 repeat 5 and 6; weeks 8 and 12 are dropped to fit (1.5). Week -> the plan week it runs. */
  trialSlowWeeks: { 7: 5, 8: 6, 9: 7, 10: 9, 11: 10, 12: 11 } as Record<number, number>,
  /** 4.11: no band's fast end faster than this (s/km). Threshold covers tempo. */
  paceCap: { interval: 260, threshold: 290 },
} as const;
