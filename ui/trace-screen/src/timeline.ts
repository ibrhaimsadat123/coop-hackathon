/**
 * The reveal script, in ms from pressing Trace (UI.md 3.5, tightened to about 2.6 s).
 * The clock only runs past the first tick once the decoder has answered: the steps show real
 * results, so they never tick ahead of the work.
 */
export const T = {
  /** Step n (0-based) starts at stepStart(n) and ticks at stepTick(n). */
  firstStep: 80,
  stepGap: 220,
  /** Gauge fill and counter climb. */
  ringFrom: 200,
  ringDur: 1000,
  /** Copies that don't match dim away. */
  dimAt: 1180,
  dimDur: 400,
  /** The held beat ends; the state colour and label arrive. */
  revealAt: 1780,
  /** Verdict lines uncover through a mask. */
  linesAt: 1830,
  lineDur: 500,
  lineStagger: 120,
  /** The named copy's name rises from dim to full contrast, last. */
  nameAt: 2380,
  nameDur: 300,
  /** Actions and "How we know". */
  actionsAt: 2600,
  end: 2750,
} as const;

export const STEP_COUNT = 5;

export const stepStart = (n: number): number => T.firstStep + n * T.stepGap;
export const stepTick = (n: number): number => T.firstStep + (n + 1) * T.stepGap;

/** The clock waits here until the decoder's answer arrives (the first step's result). */
export const WAIT_FOR_RESULT_AT = stepTick(0);

export type StepState = 'waiting' | 'active' | 'done';

export function stepState(n: number, t: number): StepState {
  if (t >= stepTick(n)) return 'done';
  if (t >= stepStart(n)) return 'active';
  return 'waiting';
}

/** out.expo, the same curve the ring's CSS transition uses, so the counter and the arc agree. */
export function easeOutExpo(x: number): number {
  return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

/** 0..1 progress of the ring fill at time t. */
export function ringProgress(t: number): number {
  return easeOutExpo(Math.min(1, Math.max(0, (t - T.ringFrom) / T.ringDur)));
}
