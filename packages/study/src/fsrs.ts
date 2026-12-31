import {
  createEmptyCard,
  fsrs,
  Rating as TsRating,
  State as TsState,
  type Card as TsCard,
} from "ts-fsrs";
import type { FsrsState, Rating } from "@mementos/contracts";

/**
 * ts-fsrs v6 still ships the synchronous legacy scheduler (`fsrs()`,
 * `createEmptyCard`, `Rating` 1=Again..4=Easy, `State` 0=New..3=Relearning).
 * The new `DefaultScheduler` API is async, so the legacy sync surface is used
 * behind this framework-independent boundary, with fuzz disabled for
 * determinism. Rating mapping: 1=Again, 2=Hard, 3=Good, 4=Easy (ts-fsrs
 * Rating enum has exactly these values; verify before bumping major).
 */
const scheduler = fsrs({ enable_fuzz: false });

const TS_RATING: Record<Rating, TsRating> = {
  1: TsRating.Again,
  2: TsRating.Hard,
  3: TsRating.Good,
  4: TsRating.Easy,
};

const DAY_MS = 86_400_000;

function assertValidDate(d: Date, name: string): void {
  if (Number.isNaN(d.getTime())) throw new RangeError(`Invalid date: ${name}`);
}

function assertRating(rating: number): asserts rating is Rating {
  if (rating !== 1 && rating !== 2 && rating !== 3 && rating !== 4) {
    throw new RangeError(
      `Invalid rating ${rating}; expected 1 (Again), 2 (Hard), 3 (Good) or 4 (Easy)`,
    );
  }
}

function elapsedDaysBetween(fromIso: string | null, to: Date): number {
  if (!fromIso) return 0;
  const from = new Date(fromIso);
  assertValidDate(from, "lastReview");
  return Math.max(0, Math.floor((to.getTime() - from.getTime()) / DAY_MS));
}

export function createEmptyScheduling(nowIso: string): FsrsState {
  const now = new Date(nowIso);
  assertValidDate(now, "nowIso");
  const empty = createEmptyCard(now);
  return toFsrsState(empty, 0);
}

function toFsrsState(card: TsCard, elapsedDays: number): FsrsState {
  return {
    due: card.due.toISOString(),
    stability: card.stability,
    difficulty: card.difficulty,
    elapsedDays,
    scheduledDays: card.scheduled_days,
    reps: card.reps,
    lapses: card.lapses,
    lastReview: card.last_review ? new Date(card.last_review).toISOString() : null,
    fsrsState: card.state,
  };
}

function toTsCard(state: FsrsState): TsCard {
  const due = new Date(state.due);
  assertValidDate(due, "due");
  return {
    due,
    stability: state.stability,
    difficulty: state.difficulty,
    scheduled_days: state.scheduledDays,
    learning_steps: 0, // contracts FsrsState does not persist learning steps
    reps: state.reps,
    lapses: state.lapses,
    state: (state.fsrsState as TsState) ?? TsState.New,
    ...(state.lastReview ? { last_review: new Date(state.lastReview) } : {}),
  };
}

export interface RateResult {
  next: FsrsState;
  log: {
    rating: Rating;
    stateBefore: number;
    scheduledDays: number;
    elapsedDays: number;
    reviewedAt: string;
  };
}

export function rateCard(current: FsrsState, rating: Rating, now: Date): RateResult {
  assertRating(rating);
  assertValidDate(now, "now");
  const elapsedDays = elapsedDaysBetween(current.lastReview, now);
  const { card, log } = scheduler.next(toTsCard(current), now, TS_RATING[rating] as 1 | 2 | 3 | 4);
  void log;
  return {
    next: toFsrsState(card, elapsedDays),
    log: {
      rating,
      stateBefore: current.fsrsState,
      scheduledDays: current.scheduledDays,
      elapsedDays,
      reviewedAt: now.toISOString(),
    },
  };
}

export function previewIntervals(
  current: FsrsState,
  now: Date,
): { again: number; hard: number; good: number; easy: number } {
  assertValidDate(now, "now");
  const preview = scheduler.repeat(toTsCard(current), now);
  return {
    again: preview[TsRating.Again].card.scheduled_days,
    hard: preview[TsRating.Hard].card.scheduled_days,
    good: preview[TsRating.Good].card.scheduled_days,
    easy: preview[TsRating.Easy].card.scheduled_days,
  };
}
