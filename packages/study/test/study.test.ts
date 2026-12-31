import { describe, expect, it } from "vitest";
import type { Flashcard } from "@mementos/contracts";
import {
  createEmptyScheduling,
  generateSession,
  isDue,
  modeMeta,
  previewIntervals,
  rateCard,
  scoreSession,
} from "../src/index.js";

const NOW = new Date("2026-01-01T00:00:00.000Z");
const DAY = 86_400_000;

function card(over: Partial<Flashcard> = {}): Flashcard {
  const base: Flashcard = {
    id: "c1",
    notebookId: "nb1",
    noteId: null,
    front: "q",
    back: "a",
    state: "active",
    sourceRef: null,
    scheduled: 0,
    fsrs: createEmptyScheduling(NOW.toISOString()),
    createdAt: NOW.toISOString(),
    updatedAt: NOW.toISOString(),
    revision: 1,
  };
  return { ...base, ...over, fsrs: over.fsrs ?? base.fsrs };
}

function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("FSRS scheduling", () => {
  it("creates an empty, due-now scheduling state", () => {
    const s = createEmptyScheduling(NOW.toISOString());
    expect(s.due).toBe(NOW.toISOString());
    expect(s.reps).toBe(0);
    expect(s.lapses).toBe(0);
    expect(s.lastReview).toBeNull();
    expect(s.fsrsState).toBe(0);
  });

  it("rating sequence updates reps, due and lapses deterministically", () => {
    const first = rateCard(card().fsrs, 3, NOW);
    expect(first.next.reps).toBe(1);
    expect(first.log.rating).toBe(3);
    expect(first.log.stateBefore).toBe(0);
    expect(first.log.reviewedAt).toBe(NOW.toISOString());
    expect(first.next.lastReview).toBe(NOW.toISOString());
    expect(Date.parse(first.next.due)).toBeGreaterThan(NOW.getTime());

    // Graduate to Review via Easy, then an Again is a lapse (ts-fsrs counts
    // lapses only on Review -> Relearning transitions).
    const graduated = rateCard(card().fsrs, 4, NOW).next;
    expect(graduated.fsrsState).toBe(2);
    const atDue = new Date(graduated.due);
    const again = rateCard(graduated, 1, atDue);
    expect(again.next.reps).toBe(2);
    expect(again.next.lapses).toBe(1);
    expect(Date.parse(again.next.due)).toBeLessThan(atDue.getTime() + 2 * DAY);

    // Deterministic: same inputs, same outputs.
    expect(rateCard(card().fsrs, 3, NOW)).toEqual(first);
  });

  it("Again shortens the interval versus Good", () => {
    const again = rateCard(card().fsrs, 1, NOW).next;
    const good = rateCard(card().fsrs, 3, NOW).next;
    expect(Date.parse(again.due)).toBeLessThan(Date.parse(good.due));

    const preview = previewIntervals(card().fsrs, NOW);
    expect(preview.again).toBeLessThanOrEqual(preview.good);
    expect(preview.good).toBeLessThanOrEqual(preview.easy);
    expect(preview.easy).toBeGreaterThan(0);
  });

  it("rejects invalid ratings", () => {
    expect(() => rateCard(card().fsrs, 5 as never, NOW)).toThrow(RangeError);
    expect(() => rateCard(card().fsrs, 0 as never, NOW)).toThrow(RangeError);
  });

  it("isDue requires active state and due <= now", () => {
    expect(isDue(card(), NOW)).toBe(true);
    const future = card({
      fsrs: {
        ...createEmptyScheduling(NOW.toISOString()),
        due: new Date(NOW.getTime() + DAY).toISOString(),
      },
    });
    expect(isDue(future, NOW)).toBe(false);
    expect(isDue(card({ state: "draft" }), NOW)).toBe(false);
    expect(isDue(card({ state: "suspended" }), NOW)).toBe(false);
  });
});

describe("generateSession", () => {
  const cards: Flashcard[] = [
    card({ id: "a", notebookId: "nb1" }),
    card({ id: "b", notebookId: "nb1", state: "draft" }),
    card({
      id: "c",
      notebookId: "nb2",
      fsrs: {
        ...createEmptyScheduling(NOW.toISOString()),
        due: new Date(NOW.getTime() + 5 * DAY).toISOString(),
      },
    }),
    card({ id: "d", notebookId: "nb2" }),
    card({ id: "e", notebookId: "nb1", state: "suspended" }),
  ];

  it("never schedules draft or suspended cards", () => {
    for (const mode of [
      "review",
      "quiz",
      "free_recall",
      "practice",
      "focus",
      "mixed",
      "exam_simulation",
    ] as const) {
      const ids = generateSession(cards, { mode }, { now: NOW, rng: mulberry(7) }).items.map(
        (i) => i.cardId,
      );
      expect(ids).not.toContain("b");
      expect(ids).not.toContain("e");
    }
  });

  it("each mode returns items deterministically with positions", () => {
    for (const mode of [
      "review",
      "quiz",
      "free_recall",
      "practice",
      "focus",
      "mixed",
      "exam_simulation",
    ] as const) {
      const one = generateSession(cards, { mode }, { now: NOW, rng: mulberry(42) });
      const two = generateSession(cards, { mode }, { now: NOW, rng: mulberry(42) });
      expect(one).toEqual(two);
      expect(one.items.map((i) => i.position)).toEqual(one.items.map((_, idx) => idx));
    }
  });

  it("respects limit and default limits", () => {
    expect(
      generateSession(cards, { mode: "quiz", limit: 2 }, { now: NOW, rng: mulberry(1) }).items,
    ).toHaveLength(2);
    expect(
      generateSession(cards, { mode: "focus" }, { now: NOW, rng: mulberry(1) }).items.length,
    ).toBeLessThanOrEqual(10);
    expect(generateSession(cards, { mode: "review", limit: 1 }, { now: NOW }).items).toHaveLength(
      1,
    );
  });

  it("review prioritizes due cards; exam keeps a fixed sequence", () => {
    const review = generateSession(
      cards,
      { mode: "review" },
      { now: NOW, rng: mulberry(3) },
    ).items.map((i) => i.cardId);
    expect(review[0]).toBe("a"); // due cards (a, d) before future-due c
    expect(review.indexOf("c")).toBeGreaterThan(review.indexOf("a"));

    const exam = generateSession(
      cards,
      { mode: "exam_simulation" },
      { now: NOW, rng: mulberry(3) },
    ).items.map((i) => i.cardId);
    expect(exam).toEqual(["a", "c", "d"]);
  });

  it("mixed interleaves across notebooks", () => {
    const many: Flashcard[] = [
      ...["a1", "a2", "a3"].map((id) => card({ id, notebookId: "nb1" })),
      ...["b1", "b2", "b3"].map((id) => card({ id, notebookId: "nb2" })),
    ];
    const ids = generateSession(many, { mode: "mixed" }, { now: NOW, rng: mulberry(9) }).items.map(
      (i) => i.cardId,
    );
    const nb = (id: string) => (id.startsWith("a") ? "nb1" : "nb2");
    for (let i = 1; i < ids.length; i++) expect(nb(ids[i]!)).not.toBe(nb(ids[i - 1]!));
  });

  it("respects explicit cardIds and notebookId filter", () => {
    const explicit = generateSession(
      cards,
      { mode: "practice", cardIds: ["d", "b", "missing"] },
      { now: NOW },
    ).items.map((i) => i.cardId);
    expect(explicit).toEqual(["d"]);
    const nb = generateSession(
      cards,
      { mode: "practice", notebookId: "nb2" },
      { now: NOW, rng: mulberry(2) },
    ).items.map((i) => i.cardId);
    expect(nb.sort()).toEqual(["c", "d"]);
  });

  it("modeMeta: exam simulation reveals no answers and gives no feedback", () => {
    expect(modeMeta("exam_simulation").feedback).toBe(false);
    expect(modeMeta("exam_simulation").revealsAnswers).toBe(false);
    expect(modeMeta("review").feedback).toBe(true);
    expect(modeMeta("review").label).toBeTruthy();
    expect(modeMeta("review").description).toBeTruthy();
  });

  it("scoreSession counts reviewed and correct (Good/Easy)", () => {
    const scored = scoreSession([
      { cardId: "a", rating: 4 },
      { cardId: "c", rating: 3 },
      { cardId: "d", rating: 1 },
      { cardId: "e", rating: 2 },
    ]);
    expect(scored.reviewed).toBe(4);
    expect(scored.correct).toBe(2);
    expect(scored.accuracy).toBeCloseTo(0.5);
    expect(scoreSession([]).accuracy).toBe(0);
  });
});
