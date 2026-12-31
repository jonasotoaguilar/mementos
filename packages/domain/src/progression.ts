import {
  ACHIEVEMENTS,
  CHALLENGE_TEMPLATES,
  applyDailySoftCap,
  applyWeeklyChallengeCap,
  challengeXp,
  computeLevel,
  computeSkillSummaries,
  evaluateAchievements,
  evaluateChallenge,
} from "@mementos/progression";
import type {
  Achievement,
  Challenge,
  ChallengeCreateInput,
  ChallengeUpdateInput,
  Profile,
  ProfileUpdateInput,
  ProgressionSummary,
  XpAward,
  XpEvent,
} from "@mementos/contracts";
import { DomainError, notFound, validation } from "./errors.js";
import type { Ctx } from "./context.js";
import { tx, type Row } from "./db.js";

function parseJson<T>(value: unknown, fallback: T): T {
  if (typeof value !== "string") return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function rowToXpEvent(row: Row): XpEvent {
  return {
    id: row.id as string,
    skill: row.skill as XpEvent["skill"],
    amount: row.amount as number,
    reason: row.reason as string,
    sourceType: row.source_type as string,
    sourceId: row.source_id as string,
    idempotencyKey: row.idempotency_key as string,
    metadata: parseJson<Record<string, unknown>>(row.metadata, {}),
    createdAt: row.created_at as string,
  };
}

function rowToChallenge(row: Row): Challenge {
  return {
    id: row.id as string,
    title: row.title as string,
    goalType: row.goal_type as Challenge["goalType"],
    target: row.target as number,
    progress: row.progress as number,
    window: row.window as Challenge["window"],
    status: row.status as Challenge["status"],
    xpReward: row.xp_reward as number,
    startedAt: row.started_at as string,
    expiresAt: row.expires_at as string,
    completedAt: (row.completed_at as string | null) ?? null,
  };
}

function dayKey(iso: string): string {
  return iso.slice(0, 10);
}

function weekStart(date: Date): Date {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dow = d.getUTCDay();
  const diff = dow === 0 ? 6 : dow - 1;
  d.setUTCDate(d.getUTCDate() - diff);
  return d;
}

export class ProgressionService {
  constructor(private readonly ctx: Ctx) {}

  profile(): Profile {
    let row = this.ctx.db.prepare("SELECT * FROM profile WHERE id = 'default'").get() as
      | Row
      | undefined;
    if (!row) {
      const now = this.ctx.nowIso();
      this.ctx.db
        .prepare(
          "INSERT INTO profile (id, display_name, handle, birthday, timezone, bio, progression_enabled, updated_at) VALUES ('default', 'Mementos', '@mementos', NULL, 'UTC', '', 1, ?)",
        )
        .run(now);
      row = this.ctx.db.prepare("SELECT * FROM profile WHERE id = 'default'").get() as Row;
    }
    return {
      displayName: row.display_name as string,
      handle: row.handle as string,
      birthday: (row.birthday as string | null) ?? null,
      timezone: row.timezone as string,
      bio: row.bio as string,
      progressionEnabled: Boolean(row.progression_enabled),
      updatedAt: row.updated_at as string,
    };
  }

  updateProfile(input: ProfileUpdateInput): Profile {
    const current = this.profile();
    const next: Profile = {
      ...current,
      displayName: input.displayName !== undefined ? input.displayName : current.displayName,
      handle: input.handle !== undefined ? input.handle : current.handle,
      birthday: input.birthday !== undefined ? input.birthday : current.birthday,
      timezone: input.timezone !== undefined ? input.timezone : current.timezone,
      bio: input.bio !== undefined ? input.bio : current.bio,
      progressionEnabled:
        input.progressionEnabled !== undefined
          ? input.progressionEnabled
          : current.progressionEnabled,
      updatedAt: this.ctx.nowIso(),
    };
    this.ctx.db
      .prepare(
        "UPDATE profile SET display_name = ?, handle = ?, birthday = ?, timezone = ?, bio = ?, progression_enabled = ?, updated_at = ? WHERE id = 'default'",
      )
      .run(
        next.displayName,
        next.handle,
        next.birthday,
        next.timezone,
        next.bio,
        next.progressionEnabled ? 1 : 0,
        next.updatedAt,
      );
    return next;
  }

  ledger(limit: number, cursor?: string): { items: XpEvent[]; nextCursor: string | null } {
    const params: (string | number)[] = [];
    let cursorClause = "";
    if (cursor) {
      try {
        const c = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) as {
          createdAt: string;
          id: string;
        };
        cursorClause = "WHERE (created_at < ? OR (created_at = ? AND id < ?))";
        params.push(c.createdAt, c.createdAt, c.id);
      } catch {
        throw new DomainError("bad_request", "Invalid pagination cursor");
      }
    }
    const rows = this.ctx.db
      .prepare(`SELECT * FROM xp_events ${cursorClause} ORDER BY created_at DESC, id DESC LIMIT ?`)
      .all(...params, limit + 1) as Row[];
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const items = page.map(rowToXpEvent);
    const last = items[items.length - 1];
    return {
      items,
      nextCursor:
        hasMore && last
          ? Buffer.from(JSON.stringify({ createdAt: last.createdAt, id: last.id })).toString(
              "base64url",
            )
          : null,
    };
  }

  allEvents(): XpEvent[] {
    const rows = this.ctx.db
      .prepare("SELECT * FROM xp_events ORDER BY created_at ASC")
      .all() as Row[];
    return rows.map(rowToXpEvent);
  }

  /** Days without any XP activity before `now`; null when there is no prior activity. */
  private inactiveGapDays(now: Date): number | null {
    const row = this.ctx.db.prepare("SELECT MAX(created_at) AS last FROM xp_events").get() as {
      last: string | null;
    };
    if (!row.last) return null;
    return (now.getTime() - new Date(row.last).getTime()) / 86400000;
  }

  /** Award Consistency XP when activity resumes after at least 5 inactive days (idempotent per day). */
  awardConsistencyReturn(now: Date = this.ctx.now()): XpEvent | null {
    if (!this.profile().progressionEnabled) return null;
    const gap = this.inactiveGapDays(now);
    if (gap === null || gap < 5) return null;
    const day = now.toISOString().slice(0, 10);
    return this.award({
      skill: "consistency",
      amount: 5,
      reason: "consistency_return",
      sourceType: "session",
      sourceId: day,
      idempotencyKey: `consistency_return:${day}`,
    });
  }

  /** Knowledge XP for study milestones (guide completion / verified source), kept small to avoid rewarding hoarding. */
  awardKnowledgeMilestone(
    kind: "verified_source" | "guide_complete",
    sourceId: string,
  ): XpEvent | null {
    if (!this.profile().progressionEnabled) return null;
    const key = `knowledge:${kind}:${sourceId}`;
    const existing = this.ctx.db
      .prepare("SELECT id FROM xp_events WHERE idempotency_key = ?")
      .get(key);
    if (existing) return null;
    return this.award({
      skill: "knowledge",
      amount: kind === "guide_complete" ? 10 : 3,
      reason: "knowledge_milestone",
      sourceType: "note",
      sourceId,
      idempotencyKey: `knowledge:${kind}:${sourceId}`,
      metadata: { kind },
    });
  }

  /**
   * Mint XP from a canonical domain event. Idempotent by idempotencyKey.
   * Applies the daily soft cap (50% beyond 150 XP/day) and the weekly challenge cap (+100/week).
   */
  award(input: XpAward): XpEvent | null {
    if (input.amount < 0)
      throw validation("XP awards can never be negative", { amount: ["Must be >= 0"] });
    return tx(this.ctx.db, () => {
      const existing = this.ctx.db
        .prepare("SELECT * FROM xp_events WHERE idempotency_key = ?")
        .get(input.idempotencyKey) as Row | undefined;
      if (existing) return rowToXpEvent(existing);
      if (input.amount === 0) return null;
      const now = this.ctx.now();
      const nowIso = now.toISOString();
      const today = dayKey(nowIso);
      const todaysRows = this.ctx.db
        .prepare("SELECT amount FROM xp_events WHERE created_at LIKE ?")
        .all(`${today}%`) as { amount: number }[];
      let amount = applyDailySoftCap(todaysRows, input.amount);
      if (input.reason === "challenge_completed") {
        const ws = weekStart(now).toISOString().slice(0, 10);
        const weekRows = this.ctx.db
          .prepare(
            "SELECT amount FROM xp_events WHERE reason = 'challenge_completed' AND created_at >= ?",
          )
          .all(weekStart(now).toISOString()) as { amount: number }[];
        void weekRows;
        const allThisWeek = this.ctx.db
          .prepare(
            "SELECT amount FROM xp_events WHERE reason = 'challenge_completed' AND substr(created_at, 1, 10) >= ?",
          )
          .all(ws) as { amount: number }[];
        amount = applyWeeklyChallengeCap(allThisWeek, amount);
      }
      if (amount <= 0) return null;
      const id = this.ctx.id();
      this.ctx.db
        .prepare(
          "INSERT INTO xp_events (id, skill, amount, reason, source_type, source_id, idempotency_key, metadata, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .run(
          id,
          input.skill,
          amount,
          input.reason,
          input.sourceType,
          input.sourceId,
          input.idempotencyKey,
          JSON.stringify(input.metadata ?? {}),
          nowIso,
        );
      return rowToXpEvent(
        this.ctx.db.prepare("SELECT * FROM xp_events WHERE id = ?").get(id) as Row,
      );
    });
  }

  private achievementStats(totalXp: number) {
    const reviews = (
      this.ctx.db.prepare("SELECT COUNT(*) AS c FROM review_logs").get() as { c: number }
    ).c;
    const ticketsDone = (
      this.ctx.db.prepare("SELECT COUNT(*) AS c FROM tickets WHERE status = 'done'").get() as {
        c: number;
      }
    ).c;
    const dayRows = this.ctx.db
      .prepare(
        `SELECT DISTINCT day FROM (
           SELECT substr(created_at, 1, 10) AS day FROM xp_events
           UNION ALL SELECT substr(reviewed_at, 1, 10) AS day FROM review_logs
         ) WHERE day >= ?`,
      )
      .all(new Date(this.ctx.now().getTime() - 13 * 86400000).toISOString().slice(0, 10)) as {
      day: string;
    }[];
    const maxInterval = (
      this.ctx.db
        .prepare("SELECT COALESCE(MAX(scheduled_days), 0) AS m FROM review_logs")
        .get() as { m: number }
    ).m;
    const maxEasyInterval = (
      this.ctx.db
        .prepare("SELECT COALESCE(MAX(scheduled_days), 0) AS m FROM review_logs WHERE rating = 4")
        .get() as { m: number }
    ).m;
    const level = computeLevel(totalXp).level;
    return {
      reviews,
      ticketsDone,
      activeDaysLast14: dayRows.length,
      maxIntervalDays: maxInterval,
      maxEasyIntervalDays: maxEasyInterval,
      level,
    };
  }

  achievements(): Achievement[] {
    const totalXp = this.totalXp();
    const stats = this.achievementStats(totalXp);
    const evaluated = evaluateAchievements(stats);
    tx(this.ctx.db, () => {
      for (const achievement of evaluated) {
        const row = this.ctx.db
          .prepare("SELECT * FROM achievements WHERE key = ?")
          .get(achievement.key) as Row | undefined;
        if (achievement.unlockedAt && !row) {
          this.ctx.db
            .prepare(
              "INSERT INTO achievements (key, unlocked_at, progress_current, progress_target) VALUES (?, ?, ?, ?)",
            )
            .run(
              achievement.key,
              achievement.unlockedAt,
              achievement.progress.current,
              achievement.progress.target,
            );
        } else if (row) {
          this.ctx.db
            .prepare(
              "UPDATE achievements SET progress_current = ?, progress_target = ? WHERE key = ?",
            )
            .run(achievement.progress.current, achievement.progress.target, achievement.key);
        } else {
          this.ctx.db
            .prepare(
              "INSERT INTO achievements (key, unlocked_at, progress_current, progress_target) VALUES (?, '', ?, ?)",
            )
            .run(achievement.key, achievement.progress.current, achievement.progress.target);
        }
      }
    });
    // Persisted unlocks are additive and never revoked.
    return evaluated.map((a) => {
      const row = this.ctx.db.prepare("SELECT * FROM achievements WHERE key = ?").get(a.key) as
        | Row
        | undefined;
      const persisted = row?.unlocked_at as string | undefined;
      return { ...a, unlockedAt: persisted && persisted.length > 0 ? persisted : null };
    });
  }

  private totalXp(): number {
    return (
      this.ctx.db.prepare("SELECT COALESCE(SUM(amount), 0) AS total FROM xp_events").get() as {
        total: number;
      }
    ).total;
  }

  private refreshChallengeProgress(): void {
    const now = this.ctx.now();
    const nowIso = now.toISOString();
    const expiredRows = this.ctx.db
      .prepare("SELECT * FROM challenges WHERE status = 'active' AND expires_at <= ?")
      .all(nowIso) as Row[];
    for (const row of expiredRows) {
      const challenge = rowToChallenge(row);
      const evaluated = evaluateChallenge(challenge, this.challengeCounts(challenge));
      if (evaluated.status === "completed") {
        this.ctx.db
          .prepare(
            "UPDATE challenges SET status = 'completed', progress = ?, completed_at = ? WHERE id = ?",
          )
          .run(evaluated.progress, nowIso, challenge.id);
        this.awardChallengeXp(challenge, evaluated.progress);
      } else {
        this.ctx.db
          .prepare("UPDATE challenges SET status = 'expired', progress = ? WHERE id = ?")
          .run(evaluated.progress, challenge.id);
      }
    }
    const activeRows = this.ctx.db
      .prepare("SELECT * FROM challenges WHERE status = 'active'")
      .all() as Row[];
    for (const row of activeRows) {
      const challenge = rowToChallenge(row);
      const evaluated = evaluateChallenge(challenge, this.challengeCounts(challenge));
      if (evaluated.status === "completed") {
        this.ctx.db
          .prepare(
            "UPDATE challenges SET status = 'completed', progress = ?, completed_at = ? WHERE id = ?",
          )
          .run(evaluated.progress, nowIso, challenge.id);
        this.awardChallengeXp(challenge, evaluated.progress);
      } else if (Math.abs(evaluated.progress - challenge.progress) > 0.0001) {
        this.ctx.db
          .prepare("UPDATE challenges SET progress = ? WHERE id = ?")
          .run(evaluated.progress, challenge.id);
      }
    }
  }

  /** Counts of domain events inside the challenge window, per goal type. */
  private challengeCounts(challenge: Challenge): {
    dueCards: number;
    sessionsCompleted: number;
    ticketsDone: number;
    progress?: number;
    nowIso: string;
  } {
    const from = challenge.startedAt;
    const to = challenge.expiresAt;
    const dueCards = (
      this.ctx.db
        .prepare(
          "SELECT COUNT(*) AS c FROM review_logs WHERE reviewed_at >= ? AND reviewed_at <= ?",
        )
        .get(from, to) as { c: number }
    ).c;
    const sessionsCompleted = (
      this.ctx.db
        .prepare(
          "SELECT COUNT(*) AS c FROM study_sessions WHERE status = 'completed' AND completed_at >= ? AND completed_at <= ?",
        )
        .get(from, to) as { c: number }
    ).c;
    const ticketsDone = (
      this.ctx.db
        .prepare(
          "SELECT COUNT(*) AS c FROM tickets WHERE status = 'done' AND updated_at >= ? AND updated_at <= ?",
        )
        .get(from, to) as { c: number }
    ).c;
    return {
      dueCards,
      sessionsCompleted,
      ticketsDone,
      progress: challenge.goalType === "custom" ? challenge.progress : undefined,
      nowIso: this.ctx.nowIso(),
    };
  }

  private awardChallengeXp(challenge: Challenge, progress: number): void {
    const profile = this.profile();
    if (!profile.progressionEnabled) return;
    const now = this.ctx.now();
    const ws = weekStart(now).toISOString().slice(0, 10);
    const weekRows = this.ctx.db
      .prepare(
        "SELECT amount FROM xp_events WHERE reason = 'challenge_completed' AND substr(created_at, 1, 10) >= ?",
      )
      .all(ws) as { amount: number }[];
    const amount = challengeXp(challenge, weekRows);
    this.award({
      skill:
        challenge.goalType === "sessions"
          ? "practice"
          : challenge.goalType === "tickets_shipped"
            ? "craft"
            : "recall",
      amount,
      reason: "challenge_completed",
      sourceType: "challenge",
      sourceId: challenge.id,
      idempotencyKey: `challenge:${challenge.id}`,
      metadata: { progress },
    });
  }

  challenges(): Challenge[] {
    this.refreshChallengeProgress();
    const rows = this.ctx.db
      .prepare("SELECT * FROM challenges ORDER BY started_at DESC")
      .all() as Row[];
    return rows.map(rowToChallenge);
  }

  createChallenge(input: ChallengeCreateInput): Challenge {
    const template =
      input.template && input.template !== "custom"
        ? (CHALLENGE_TEMPLATES.find((t) => t.key === input.template) ?? null)
        : null;
    const title = input.title || template?.title || "Challenge";
    const target = input.target ?? template?.target ?? 1;
    const goalType = input.goalType ?? template?.goalType ?? "custom";
    const xpReward = template?.xpReward ?? 20;
    const now = this.ctx.now();
    const windowMs = input.window === "week" ? 7 * 86400000 : 86400000;
    const expiresAt = new Date(now.getTime() + windowMs).toISOString();
    const id = this.ctx.id();
    this.ctx.db
      .prepare(
        "INSERT INTO challenges (id, title, goal_type, target, progress, window, status, xp_reward, started_at, expires_at, completed_at) VALUES (?, ?, ?, ?, 0, ?, 'active', ?, ?, ?, NULL)",
      )
      .run(id, title, goalType, target, input.window, xpReward, now.toISOString(), expiresAt);
    return rowToChallenge(
      this.ctx.db.prepare("SELECT * FROM challenges WHERE id = ?").get(id) as Row,
    );
  }

  updateChallenge(id: string, input: ChallengeUpdateInput): Challenge {
    const row = this.ctx.db.prepare("SELECT * FROM challenges WHERE id = ?").get(id) as
      | Row
      | undefined;
    if (!row) throw notFound("Challenge", id);
    const current = rowToChallenge(row);
    if (input.action === "dismiss" || input.action === "hide") {
      // Dismissing/hiding never carries a penalty.
      this.ctx.db
        .prepare("UPDATE challenges SET status = ? WHERE id = ?")
        .run(input.action === "dismiss" ? "dismissed" : "hidden", id);
    } else if (
      input.progress !== undefined &&
      current.goalType === "custom" &&
      current.status === "active"
    ) {
      const evaluated = evaluateChallenge(current, Math.max(0, input.progress));
      this.ctx.db
        .prepare("UPDATE challenges SET progress = ?, status = ?, completed_at = ? WHERE id = ?")
        .run(evaluated.progress, evaluated.status, evaluated.completedAt, id);
      if (evaluated.status === "completed") this.awardChallengeXp(current, evaluated.progress);
    }
    return rowToChallenge(
      this.ctx.db.prepare("SELECT * FROM challenges WHERE id = ?").get(id) as Row,
    );
  }

  summary(): ProgressionSummary {
    const profile = this.profile();
    const events = this.allEvents();
    const totalXp = events.reduce((sum, e) => sum + e.amount, 0);
    const level = computeLevel(totalXp);
    const now = this.ctx.now();
    const today = dayKey(now.toISOString());
    const ws = weekStart(now).toISOString().slice(0, 10);
    const xpToday = events
      .filter((e) => dayKey(e.createdAt) === today)
      .reduce((s, e) => s + e.amount, 0);
    const xpThisWeek = events
      .filter((e) => dayKey(e.createdAt) >= ws)
      .reduce((s, e) => s + e.amount, 0);
    const ledgerPage = this.ledger(20);
    return {
      enabled: profile.progressionEnabled,
      level,
      skills: computeSkillSummaries(events),
      achievements: this.achievements(),
      challenges: this.challenges(),
      xpToday,
      xpThisWeek,
      ledger: ledgerPage,
    };
  }

  /** XP for completing a planned session / returning after a gap (Consistency). */
  awardConsistency(
    sourceId: string,
    reason: "planned_session_completed" | "consistency_return",
    amount: number,
  ): XpEvent | null {
    if (!this.profile().progressionEnabled) return null;
    return this.award({
      skill: "consistency",
      amount,
      reason,
      sourceType: "session",
      sourceId,
      idempotencyKey: `${reason}:${sourceId}`,
    });
  }

  /** Craft XP for first ticket Done, scaled by user-set effort. */
  awardTicketDone(ticketId: string, effort: "S" | "M" | "L"): XpEvent | null {
    if (!this.profile().progressionEnabled) return null;
    const amount = effort === "S" ? 15 : effort === "M" ? 30 : 50;
    return this.award({
      skill: "craft",
      amount,
      reason: "ticket_done",
      sourceType: "ticket",
      sourceId: ticketId,
      idempotencyKey: `ticket_done:${ticketId}`,
      metadata: { effort },
    });
  }

  /** Craft XP for completed tasks (idempotent per task). */
  awardTaskCompleted(taskId: string): XpEvent | null {
    if (!this.profile().progressionEnabled) return null;
    return this.award({
      skill: "craft",
      amount: 5,
      reason: "task_completed",
      sourceType: "task",
      sourceId: taskId,
      idempotencyKey: `task_completed:${taskId}`,
    });
  }

  /** Recall XP for a flashcard review rating. Again=0, Hard=4, Good=8, Easy=12 (+4 long-interval first window). */
  awardReview(input: {
    cardId: string;
    reviewLogId: string;
    rating: 1 | 2 | 3 | 4;
    scheduledDays: number;
    isFirstReview: boolean;
  }): XpEvent | null {
    if (!this.profile().progressionEnabled) return null;
    const base = input.rating === 1 ? 0 : input.rating === 2 ? 4 : input.rating === 3 ? 8 : 12;
    const bonus = input.isFirstReview && input.scheduledDays >= 30 ? 4 : 0;
    const amount = base + bonus;
    if (amount === 0) return null;
    this.awardConsistencyReturn();
    return this.award({
      skill: "recall",
      amount,
      reason: "review_rating",
      sourceType: "card",
      sourceId: input.cardId,
      idempotencyKey: `review:${input.reviewLogId}`,
      metadata: {
        rating: input.rating,
        scheduledDays: input.scheduledDays,
        longIntervalBonus: bonus,
      },
    });
  }

  /** Practice + Consistency XP for a completed study session. */
  awardSessionCompleted(input: { sessionId: string; mode: string; reviewed: number }): number {
    if (!this.profile().progressionEnabled) return 0;
    if (input.reviewed === 0) return 0;
    this.awardConsistencyReturn();
    const practice = this.award({
      skill: "practice",
      amount: 10,
      reason: "session_completed",
      sourceType: "session",
      sourceId: input.sessionId,
      idempotencyKey: `session_completed:${input.sessionId}`,
      metadata: { mode: input.mode, reviewed: input.reviewed },
    });
    const consistency = this.awardConsistency(input.sessionId, "planned_session_completed", 5);
    return (practice?.amount ?? 0) + (consistency?.amount ?? 0);
  }

  listAchievementCatalog(): { key: string; name: string; description: string }[] {
    return ACHIEVEMENTS.map((a) => ({ key: a.key, name: a.name, description: a.description }));
  }
}
