import type {
  Achievement,
  Challenge,
  LevelSummary,
  Rating,
  SkillSummary,
  XpAward,
  XpEvent,
  XpSkill,
} from "@mementos/contracts";

/**
 * Pure progression rules (PRD PROG-01..05, PROG-08): no I/O, no DB.
 * Awards are candidates for the append-only XP ledger; callers persist them
 * through the canonical domain path with the idempotency keys built here.
 * Never negative, never for time spent / opening / creating content.
 */

export const XP_RULES = {
  recallByRating: { 1: 0, 2: 4, 3: 8, 4: 12 } as Record<Rating, number>,
  /** +4 Recall XP when the review interval is >= 30 days, first review window only. */
  longIntervalBonus: { minDays: 30, amount: 4 },
  sessionCompleted: { practice: 10, consistency: 5 },
  plannedSessionConsistency: 8,
  consistencyReturn: 5,
  ticketDoneByEffort: { S: 15, M: 30, L: 50 } as Record<"S" | "M" | "L", number>,
  taskCompletedCraft: 5,
  knowledgeMilestone: { guideComplete: 10, verifiedSource: 3 },
  dailySoftCap: { threshold: 150, beyondRate: 0.5 },
  weeklyChallengeCap: 100,
  ratingHints: [
    { rating: 1, xp: 0, days: 1 },
    { rating: 2, xp: 4, days: 3 },
    { rating: 3, xp: 8, days: 7 },
    { rating: 4, xp: 12, days: 14 },
  ] as { rating: Rating; xp: number; days: number }[],
} as const;

type Award = Omit<XpAward, "metadata">;

const clampAward = (amount: number): number => Math.max(0, Math.trunc(amount));

function award(a: Award): Award[] {
  return a.amount > 0 ? [a] : [];
}

/* ------------------------------------------------------------------ caps */

type AmountEvent = { amount: number };

const sumAmounts = (events: readonly AmountEvent[]): number =>
  events.reduce((total, e) => total + clampAward(e.amount), 0);

/** Beyond 150 XP/day, further awards count at 50%. */
export function applyDailySoftCap(eventsToday: readonly AmountEvent[], requested: number): number {
  const req = clampAward(requested);
  const already = sumAmounts(eventsToday);
  const { threshold, beyondRate } = XP_RULES.dailySoftCap;
  if (already >= threshold) return Math.floor(req * beyondRate);
  const fullRoom = threshold - already;
  if (req <= fullRoom) return req;
  return fullRoom + Math.floor((req - fullRoom) * beyondRate);
}

/** Challenge XP only: hard cap of 100 XP/week. */
export function applyWeeklyChallengeCap(
  eventsThisWeek: readonly AmountEvent[],
  requested: number,
): number {
  const req = clampAward(requested);
  const already = sumAmounts(eventsThisWeek);
  return Math.max(0, Math.min(req, XP_RULES.weeklyChallengeCap - already));
}

/* ----------------------------------------------------------------- level */

/**
 * Level curve: advancing from level n to n+1 costs 100*n XP, so reaching
 * level L costs 100*(L-1)*L/2 cumulative XP (level 1 at 0 XP, needing 100).
 * Rank titles by level: 1 Seeker, 3 Explorer, 5 Curator, 8 Scholar, 12 Sage.
 */
export function computeLevel(totalXp: number): LevelSummary {
  const xp = clampAward(totalXp);
  // Invert cumulative(n) = 100*(n-1)*n/2 <= xp for the largest level n.
  let level = Math.floor((1 + Math.sqrt(1 + (8 * xp) / 100)) / 2);
  const cumulative = (l: number) => (100 * (l - 1) * l) / 2;
  while (cumulative(level + 1) <= xp) level++;
  while (level > 1 && cumulative(level) > xp) level--;
  const xpIntoLevel = xp - cumulative(level);
  const xpForNextLevel = 100 * level;
  const rankTitle =
    level >= 12
      ? "Sage"
      : level >= 8
        ? "Scholar"
        : level >= 5
          ? "Curator"
          : level >= 3
            ? "Explorer"
            : "Seeker";
  return {
    level,
    rankTitle,
    totalXp: xp,
    xpIntoLevel,
    xpForNextLevel,
    progress: xpForNextLevel === 0 ? 0 : Math.min(1, Math.max(0, xpIntoLevel / xpForNextLevel)),
  };
}

/* ----------------------------------------------------------------- skills */

export const SKILLS: { skill: XpSkill; label: string }[] = [
  { skill: "knowledge", label: "Knowledge" },
  { skill: "recall", label: "Recall" },
  { skill: "practice", label: "Practice" },
  { skill: "craft", label: "Craft" },
  { skill: "consistency", label: "Consistency" },
];

export const SKILL_RANK_THRESHOLDS = [0, 100, 300, 600, 1000] as const;
const SKILL_RANK_TITLES = ["Novice", "Apprentice", "Skilled", "Expert", "Master"] as const;

export function computeSkillSummaries(
  ledger: readonly Pick<XpEvent, "skill" | "amount">[],
): SkillSummary[] {
  return SKILLS.map(({ skill, label }) => {
    const xp = ledger
      .filter((e) => e.skill === skill)
      .reduce((t, e) => t + clampAward(e.amount), 0);
    let rank = 1;
    SKILL_RANK_THRESHOLDS.forEach((threshold, i) => {
      if (xp >= threshold) rank = i + 1;
    });
    const nextRankXp = rank >= 5 ? null : SKILL_RANK_THRESHOLDS[rank]!;
    return { skill, label, xp, rank, rankTitle: SKILL_RANK_TITLES[rank - 1]!, nextRankXp };
  });
}

/* ----------------------------------------------------------------- awards */

export interface ReviewAwardInput {
  cardId: string;
  rating: Rating;
  /** Days since the previous review (aliases: intervalDays, scheduledDays). */
  elapsedDays?: number;
  intervalDays?: number;
  scheduledDays?: number;
  /** Defaults true; the long-interval bonus only applies in the first review window. */
  isFirstReviewWindow?: boolean;
  reviewedAt?: string;
  idempotencyKey?: string;
}

export function awardForReview(input: ReviewAwardInput): Award[] {
  const baseKey =
    input.idempotencyKey ?? `review:${input.cardId}:${input.reviewedAt ?? ""}:${input.rating}`;
  const xp = XP_RULES.recallByRating[input.rating];
  const awards = award({
    skill: "recall",
    amount: clampAward(xp),
    reason: "review_rating",
    sourceType: "card",
    sourceId: input.cardId,
    idempotencyKey: baseKey,
  });
  const interval = input.elapsedDays ?? input.intervalDays ?? input.scheduledDays ?? 0;
  const firstWindow = input.isFirstReviewWindow ?? true;
  if (xp > 0 && firstWindow && interval >= XP_RULES.longIntervalBonus.minDays) {
    awards.push({
      skill: "recall",
      amount: XP_RULES.longIntervalBonus.amount,
      reason: "review_long_interval",
      sourceType: "card",
      sourceId: input.cardId,
      idempotencyKey: `${baseKey}:long-interval`,
    });
  }
  return awards;
}

export interface SessionAwardInput {
  sessionId: string;
  idempotencyKey?: string;
}

/** Completed study session: Practice +10, Consistency +5. */
export function awardForSessionCompleted(input: SessionAwardInput): Award[] {
  const base = input.idempotencyKey ?? `session_completed:${input.sessionId}`;
  return [
    ...award({
      skill: "practice",
      amount: XP_RULES.sessionCompleted.practice,
      reason: "session_completed",
      sourceType: "session",
      sourceId: input.sessionId,
      idempotencyKey: `${base}:practice`,
    }),
    ...award({
      skill: "consistency",
      amount: XP_RULES.sessionCompleted.consistency,
      reason: "session_completed",
      sourceType: "session",
      sourceId: input.sessionId,
      idempotencyKey: `${base}:consistency`,
    }),
  ];
}

/** Completed planned session: Consistency +8. */
export function awardForPlannedSession(input: SessionAwardInput): Award[] {
  const base = input.idempotencyKey ?? `planned_session_completed:${input.sessionId}`;
  return award({
    skill: "consistency",
    amount: XP_RULES.plannedSessionConsistency,
    reason: "planned_session_completed",
    sourceType: "session",
    sourceId: input.sessionId,
    idempotencyKey: base,
  });
}
export const awardForPlanCompleted = awardForPlannedSession;

/** Returning after a gap: Consistency +5. */
export function awardForConsistencyReturn(sourceId: string, idempotencyKey?: string): Award[] {
  return award({
    skill: "consistency",
    amount: XP_RULES.consistencyReturn,
    reason: "consistency_return",
    sourceType: "session",
    sourceId,
    idempotencyKey: idempotencyKey ?? `consistency_return:${sourceId}`,
  });
}

/** First transition of a ticket to Done only; `alreadyDone` yields no award. */
export function awardForTicketDone(
  effort: "S" | "M" | "L",
  alreadyDone: boolean,
  ticketId = "ticket",
  idempotencyKey?: string,
): Award[] {
  if (alreadyDone) return [];
  const amount = XP_RULES.ticketDoneByEffort[effort] ?? 0;
  return award({
    skill: "craft",
    amount,
    reason: "ticket_done",
    sourceType: "ticket",
    sourceId: ticketId,
    idempotencyKey: idempotencyKey ?? `ticket_done:${ticketId}`,
  });
}

export function awardForTaskCompleted(
  taskIdOrInput: string | { taskId?: string; id?: string; idempotencyKey?: string },
): Award[] {
  const input = typeof taskIdOrInput === "string" ? { taskId: taskIdOrInput } : taskIdOrInput;
  const taskId = input.taskId ?? input.id ?? "task";
  return award({
    skill: "craft",
    amount: XP_RULES.taskCompletedCraft,
    reason: "task_completed",
    sourceType: "task",
    sourceId: taskId,
    idempotencyKey: input.idempotencyKey ?? `task_completed:${taskId}`,
  });
}

export type KnowledgeMilestoneKind =
  | "guide_complete"
  | "guideCompleted"
  | "verified_source"
  | "verifiedSource";

export function awardForKnowledgeMilestone(
  kind: KnowledgeMilestoneKind,
  sourceId: string,
  idempotencyKey?: string,
): Award[] {
  const amount =
    kind === "guide_complete" || kind === "guideCompleted"
      ? XP_RULES.knowledgeMilestone.guideComplete
      : XP_RULES.knowledgeMilestone.verifiedSource;
  return award({
    skill: "knowledge",
    amount,
    reason: "knowledge_milestone",
    sourceType: "note",
    sourceId,
    idempotencyKey: idempotencyKey ?? `knowledge_milestone:${kind}:${sourceId}`,
  });
}

/* ------------------------------------------------------------ achievements */

export interface AchievementStats {
  reviews?: number;
  ticketsDone?: number;
  activeDaysLast14?: number;
  maxIntervalDays?: number;
  maxEasyIntervalDays?: number;
  level?: number;
  sessionsCompleted?: number;
  tasksCompleted?: number;
  totalXp?: number;
  [key: string]: number | undefined;
}

export const ACHIEVEMENTS: {
  key: string;
  name: string;
  description: string;
  target: number;
  metric: keyof AchievementStats;
}[] = [
  {
    key: "century-reviewer",
    name: "Century Reviewer",
    description: "Complete your first 100 reviews.",
    target: 100,
    metric: "reviews",
  },
  {
    key: "first-ship",
    name: "First Ship",
    description: "Move your first ticket to Done.",
    target: 1,
    metric: "ticketsDone",
  },
  {
    key: "consistent-week",
    name: "Consistent Week",
    description: "Be active on 7 days within the last 14.",
    target: 7,
    metric: "activeDaysLast14",
  },
  {
    key: "long-recall",
    name: "Long Recall",
    description: "Rate Easy after an interval of at least 30 days.",
    target: 30,
    metric: "maxEasyIntervalDays",
  },
  {
    key: "rank-explorer",
    name: "Explorer",
    description: "Reach level 3.",
    target: 3,
    metric: "level",
  },
  {
    key: "rank-curator",
    name: "Curator",
    description: "Reach level 5.",
    target: 5,
    metric: "level",
  },
  {
    key: "rank-scholar",
    name: "Scholar",
    description: "Reach level 8.",
    target: 8,
    metric: "level",
  },
  { key: "rank-sage", name: "Sage", description: "Reach level 12.", target: 12, metric: "level" },
];

export function evaluateAchievements(stats: AchievementStats, nowIso?: string): Achievement[] {
  return ACHIEVEMENTS.map(({ key, name, description, target, metric }) => {
    const current = Math.max(0, stats[metric] ?? 0);
    const unlocked = current >= target;
    return {
      key,
      name,
      description,
      unlockedAt: unlocked ? (nowIso ?? new Date().toISOString()) : null,
      progress: { current: Math.min(current, target), target },
    };
  });
}

/* -------------------------------------------------------------- challenges */

export interface ChallengeTemplate {
  key: "clear_due_cards" | "finish_sessions" | "ship_tickets";
  title: string;
  goalType: Challenge["goalType"];
  target: number;
  window: Challenge["window"];
  xpReward: number;
}

export const CHALLENGE_TEMPLATES: ChallengeTemplate[] = [
  {
    key: "clear_due_cards",
    title: "Clear due cards",
    goalType: "due_cards",
    target: 30,
    window: "day",
    xpReward: 20,
  },
  {
    key: "finish_sessions",
    title: "Finish study sessions",
    goalType: "sessions",
    target: 3,
    window: "week",
    xpReward: 15,
  },
  {
    key: "ship_tickets",
    title: "Ship tickets",
    goalType: "tickets_shipped",
    target: 2,
    window: "week",
    xpReward: 30,
  },
];

export type ChallengeProgressInput =
  | number
  | {
      progress?: number;
      dueCards?: number;
      due_cards?: number;
      sessions?: number;
      sessionsCompleted?: number;
      ticketsDone?: number;
      ticketsShipped?: number;
      nowIso?: string;
    };

function challengeProgress(
  challenge: Challenge,
  input: ChallengeProgressInput,
): { current: number; nowIso?: string } {
  if (typeof input === "number") return { current: Math.max(0, input) };
  const byGoal: Record<Challenge["goalType"], number | undefined> = {
    due_cards: input.dueCards ?? input.due_cards,
    sessions: input.sessionsCompleted ?? input.sessions,
    tickets_shipped: input.ticketsDone ?? input.ticketsShipped,
    custom: undefined,
  };
  const current = input.progress ?? byGoal[challenge.goalType] ?? 0;
  return { current: Math.max(0, current), ...(input.nowIso ? { nowIso: input.nowIso } : {}) };
}

/**
 * Pure evaluation: dismissed/hidden/expired challenges keep their status and
 * reward untouched (skipping never penalizes); completion has no failure path.
 */
export function evaluateChallenge(
  challenge: Challenge,
  progressInput: ChallengeProgressInput,
): Challenge {
  const { current, nowIso } = challengeProgress(challenge, progressInput);
  const progress = Math.min(current, challenge.target);
  if (challenge.status !== "active")
    return { ...challenge, progress: Math.max(challenge.progress, progress) };
  if (current >= challenge.target) {
    return {
      ...challenge,
      progress,
      status: "completed",
      completedAt: challenge.completedAt ?? nowIso ?? null,
    };
  }
  return { ...challenge, progress };
}

/** XP actually payable for completing a challenge, after the weekly cap. */
export function challengeXp(challenge: Challenge, eventsThisWeek: readonly AmountEvent[]): number {
  return applyWeeklyChallengeCap(eventsThisWeek, challenge.xpReward);
}
