import { describe, expect, it } from "vitest";
import type { Challenge } from "@mementos/contracts";
import {
  ACHIEVEMENTS,
  CHALLENGE_TEMPLATES,
  XP_RULES,
  applyDailySoftCap,
  applyWeeklyChallengeCap,
  awardForReview,
  awardForSessionCompleted,
  awardForTaskCompleted,
  awardForTicketDone,
  challengeXp,
  computeLevel,
  computeSkillSummaries,
  evaluateAchievements,
  evaluateChallenge,
} from "../src/index.js";

const sum = (awards: { amount: number }[]) => awards.reduce((a, b) => a + b.amount, 0);

describe("XP rules", () => {
  it("maps recall XP per rating", () => {
    expect(XP_RULES.recallByRating).toEqual({ 1: 0, 2: 4, 3: 8, 4: 12 });
    expect(sum(awardForReview({ cardId: "c1", rating: 1 }))).toBe(0);
    expect(sum(awardForReview({ cardId: "c1", rating: 2 }))).toBe(4);
    expect(sum(awardForReview({ cardId: "c1", rating: 3 }))).toBe(8);
    expect(sum(awardForReview({ cardId: "c1", rating: 4 }))).toBe(12);
    for (const a of awardForReview({ cardId: "c1", rating: 3 })) {
      expect(a.skill).toBe("recall");
      expect(a.sourceType).toBe("card");
      expect(a.idempotencyKey).toBeTruthy();
    }
  });

  it("long-interval bonus applies only in the first review window", () => {
    const first = awardForReview({ cardId: "c1", rating: 3, elapsedDays: 35 });
    expect(sum(first)).toBe(12); // 8 + 4 bonus
    expect(first.some((a) => a.reason === "review_long_interval")).toBe(true);

    const later = awardForReview({
      cardId: "c1",
      rating: 3,
      elapsedDays: 35,
      isFirstReviewWindow: false,
    });
    expect(sum(later)).toBe(8);

    const short = awardForReview({ cardId: "c1", rating: 3, elapsedDays: 10 });
    expect(sum(short)).toBe(8);
  });

  it("never awards negative XP and gives none for time/open/create style events", () => {
    for (const a of awardForReview({ cardId: "c", rating: 1 }))
      expect(a.amount).toBeGreaterThanOrEqual(0);
    expect(sum(awardForReview({ cardId: "c", rating: 4, elapsedDays: -5 }))).toBe(12);
  });

  it("session, task and ticket awards follow the catalog", () => {
    const session = awardForSessionCompleted({ sessionId: "s1" });
    expect(session.find((a) => a.skill === "practice")?.amount).toBe(10);
    expect(session.find((a) => a.skill === "consistency")?.amount).toBe(5);

    expect(sum(awardForTaskCompleted("t1"))).toBe(5);
    expect(awardForTaskCompleted("t1")[0]?.skill).toBe("craft");

    expect(sum(awardForTicketDone("S", false, "t1"))).toBe(15);
    expect(sum(awardForTicketDone("M", false, "t1"))).toBe(30);
    expect(sum(awardForTicketDone("L", false, "t1"))).toBe(50);
  });

  it("ticket Done awards exactly once", () => {
    expect(sum(awardForTicketDone("L", true, "t1"))).toBe(0);
    expect(awardForTicketDone("L", true, "t1")).toEqual([]);
  });
});

describe("caps", () => {
  it("daily soft cap: beyond 150 XP/day awards count at 50%", () => {
    expect(applyDailySoftCap([], 20)).toBe(20);
    expect(applyDailySoftCap([{ amount: 140 }], 20)).toBe(15); // 10 full + 10 at 50%
    expect(applyDailySoftCap([{ amount: 150 }], 20)).toBe(10);
    expect(applyDailySoftCap([{ amount: 200 }], 7)).toBe(3);
    expect(applyDailySoftCap([], -5)).toBe(0);
  });

  it("weekly challenge cap is 100 XP/week", () => {
    expect(applyWeeklyChallengeCap([], 30)).toBe(30);
    expect(applyWeeklyChallengeCap([{ amount: 80 }], 30)).toBe(20);
    expect(applyWeeklyChallengeCap([{ amount: 100 }], 30)).toBe(0);
    expect(applyWeeklyChallengeCap([], -1)).toBe(0);
  });
});

describe("levels and skills", () => {
  it("level curve is monotonic with fractions in [0,1]", () => {
    expect(computeLevel(0)).toMatchObject({ level: 1, rankTitle: "Seeker", totalXp: 0 });
    let prev = 0;
    for (let xp = 0; xp <= 5000; xp += 37) {
      const l = computeLevel(xp);
      expect(l.level).toBeGreaterThanOrEqual(prev);
      expect(l.progress).toBeGreaterThanOrEqual(0);
      expect(l.progress).toBeLessThan(1);
      expect(l.xpIntoLevel + (xp - l.xpIntoLevel)).toBe(xp);
      prev = l.level;
    }
    expect(computeLevel(300).level).toBe(3); // 100 + 200 cumulative
    expect(computeLevel(300).rankTitle).toBe("Explorer");
    expect(computeLevel(100_000).rankTitle).toBe("Sage");
  });

  it("skill ranks follow 0/100/300/600/1000 thresholds", () => {
    const skills = computeSkillSummaries([
      { skill: "recall", amount: 100 },
      { skill: "recall", amount: 50 },
      { skill: "craft", amount: 1000 },
      { skill: "knowledge", amount: 99 },
    ]);
    expect(skills).toHaveLength(5);
    const by = Object.fromEntries(skills.map((s) => [s.skill, s]));
    expect(by.recall).toMatchObject({ xp: 150, rank: 2, nextRankXp: 300 });
    expect(by.craft).toMatchObject({ xp: 1000, rank: 5, nextRankXp: null });
    expect(by.knowledge?.rank).toBe(1);
    expect(by.practice).toMatchObject({ xp: 0, rank: 1 });
  });
});

describe("achievements", () => {
  it("locked medals show honest progress numbers", () => {
    expect(ACHIEVEMENTS.map((a) => a.key)).toContain("century-reviewer");
    const locked = evaluateAchievements(
      {
        reviews: 42,
        ticketsDone: 0,
        activeDaysLast14: 3,
        maxIntervalDays: 10,
        maxEasyIntervalDays: 5,
        level: 2,
      },
      "2026-01-01T00:00:00.000Z",
    );
    const century = locked.find((a) => a.key === "century-reviewer")!;
    expect(century.progress).toEqual({ current: 42, target: 100 });
    expect(century.unlockedAt).toBeNull();

    const ship = locked.find((a) => a.key === "first-ship")!;
    expect(ship.progress).toEqual({ current: 0, target: 1 });
  });

  it("unlocks Century Reviewer, First Ship, Consistent Week and Long Recall", () => {
    const done = evaluateAchievements(
      {
        reviews: 100,
        ticketsDone: 1,
        activeDaysLast14: 7,
        maxIntervalDays: 40,
        maxEasyIntervalDays: 30,
        level: 5,
      },
      "2026-01-01T00:00:00.000Z",
    );
    const byKey = Object.fromEntries(done.map((a) => [a.key, a]));
    expect(byKey["century-reviewer"]?.unlockedAt).toBeTruthy();
    expect(byKey["first-ship"]?.unlockedAt).toBeTruthy();
    expect(byKey["consistent-week"]?.unlockedAt).toBeTruthy();
    expect(byKey["long-recall"]?.unlockedAt).toBeTruthy();
    expect(byKey["rank-curator"]?.unlockedAt).toBeTruthy();
    expect(byKey["rank-sage"]?.unlockedAt).toBeNull();
  });
});

describe("challenges", () => {
  const challenge: Challenge = {
    id: "ch1",
    title: "Clear due cards",
    goalType: "due_cards",
    target: 30,
    progress: 0,
    window: "day",
    status: "active",
    xpReward: 20,
    startedAt: "2026-01-01T00:00:00.000Z",
    expiresAt: "2026-01-02T00:00:00.000Z",
    completedAt: null,
  };

  it("templates match the catalog", () => {
    expect(CHALLENGE_TEMPLATES.find((t) => t.key === "clear_due_cards")?.target).toBe(30);
    expect(CHALLENGE_TEMPLATES.find((t) => t.key === "finish_sessions")?.target).toBe(3);
    expect(CHALLENGE_TEMPLATES.find((t) => t.key === "ship_tickets")?.target).toBe(2);
  });

  it("evaluates progress and completion", () => {
    expect(evaluateChallenge(challenge, 12)).toMatchObject({ progress: 12, status: "active" });
    expect(evaluateChallenge(challenge, { dueCards: 30 })).toMatchObject({
      progress: 30,
      status: "completed",
    });
  });

  it("skipping/dismissing never penalizes", () => {
    const dismissed = { ...challenge, status: "dismissed" as const };
    const result = evaluateChallenge(dismissed, 50);
    expect(result.status).toBe("dismissed");
    expect(result.xpReward).toBe(20);
  });

  it("challenge XP respects the weekly cap", () => {
    expect(challengeXp(challenge, [])).toBe(20);
    expect(challengeXp(challenge, [{ amount: 90 }])).toBe(10);
    expect(challengeXp(challenge, [{ amount: 100 }])).toBe(0);
  });
});
