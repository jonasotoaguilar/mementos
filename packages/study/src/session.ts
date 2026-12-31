import type { Flashcard, Rating, SessionCreateInput, SessionMode } from "@mementos/contracts";

export interface ModeMeta {
  mode: SessionMode;
  label: string;
  description: string;
  revealsAnswers: boolean;
  feedback: boolean;
  defaultLimit: number;
}

export const SESSION_MODES: readonly SessionMode[] = [
  "review",
  "quiz",
  "free_recall",
  "practice",
  "focus",
  "mixed",
  "exam_simulation",
];

const META: Record<SessionMode, ModeMeta> = {
  review: {
    mode: "review",
    label: "Review",
    description: "Due cards first, rated Again to Easy.",
    revealsAnswers: true,
    feedback: true,
    defaultLimit: 20,
  },
  quiz: {
    mode: "quiz",
    label: "Quiz",
    description: "Answer, then check feedback right away.",
    revealsAnswers: true,
    feedback: true,
    defaultLimit: 20,
  },
  free_recall: {
    mode: "free_recall",
    label: "Free Recall",
    description: "Recall aloud from memory before checking the answer.",
    revealsAnswers: true,
    feedback: true,
    defaultLimit: 20,
  },
  practice: {
    mode: "practice",
    label: "Practice",
    description: "Extra reps on active cards, with feedback.",
    revealsAnswers: true,
    feedback: true,
    defaultLimit: 20,
  },
  focus: {
    mode: "focus",
    label: "Focus",
    description: "Short due-first session for one notebook.",
    revealsAnswers: true,
    feedback: true,
    defaultLimit: 10,
  },
  mixed: {
    mode: "mixed",
    label: "Mixed Review",
    description: "Due cards interleaved across notebooks.",
    revealsAnswers: true,
    feedback: true,
    defaultLimit: 20,
  },
  exam_simulation: {
    mode: "exam_simulation",
    label: "Exam Simulation",
    description: "Fixed sequence, no answers or feedback until the end.",
    revealsAnswers: false,
    feedback: false,
    defaultLimit: 20,
  },
};

export function modeMeta(mode: SessionMode): ModeMeta {
  const meta = META[mode];
  if (!meta) throw new RangeError(`Unknown session mode: ${String(mode)}`);
  return { ...meta };
}

export function isDue(card: Flashcard, now: Date): boolean {
  if (Number.isNaN(now.getTime())) throw new RangeError("Invalid date: now");
  return card.state === "active" && new Date(card.fsrs.due).getTime() <= now.getTime();
}

/** Deterministic mulberry32 PRNG. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

function byDue(cards: Flashcard[]): Flashcard[] {
  return [...cards].sort(
    (a, b) => a.fsrs.due.localeCompare(b.fsrs.due) || a.id.localeCompare(b.id),
  );
}

function dueFirst(cards: Flashcard[], now: Date): Flashcard[] {
  const due = cards.filter((c) => isDue(c, now));
  const rest = cards.filter((c) => !isDue(c, now));
  return [...byDue(due), ...byDue(rest)];
}

/**
 * Generate a session. Drafts (and suspended cards) are never scheduled.
 * Explicit `cardIds` restrict the pool (order preserved); `notebookId`
 * restricts to one notebook. `review`/`mixed`/`focus` prioritize due cards;
 * `mixed` round-robin interleaves notebooks; `exam_simulation` keeps the
 * input's fixed sequence with no per-item feedback (see modeMeta).
 */
export function generateSession(
  cards: Flashcard[],
  input: SessionCreateInput,
  options: { now?: Date; rng?: () => number } = {},
): { items: { cardId: string; position: number }[] } {
  const meta = modeMeta(input.mode);
  const now = options.now ?? new Date();
  const rng = options.rng ?? mulberry32(0x5eed);
  const limit = Math.max(1, Math.floor(input.limit ?? meta.defaultLimit));

  let pool = cards.filter((c) => c.state === "active");
  if (input.notebookId != null) pool = pool.filter((c) => c.notebookId === input.notebookId);
  if (input.cardIds) {
    const byId = new Map(pool.map((c) => [c.id, c]));
    pool = input.cardIds.flatMap((id) => {
      const c = byId.get(id);
      return c ? [c] : [];
    });
  }

  let ordered: Flashcard[];
  switch (input.mode) {
    case "review":
    case "focus":
      ordered = dueFirst(pool, now);
      break;
    case "mixed": {
      // Round-robin across notebooks (null notebook is its own group),
      // due-first within each group; group order follows first appearance
      // after a deterministic shuffle seeded by rng.
      const groups = new Map<string, Flashcard[]>();
      for (const c of dueFirst(pool, now)) {
        const key = c.notebookId ?? "__none__";
        const g = groups.get(key);
        if (g) g.push(c);
        else groups.set(key, [c]);
      }
      const keys = shuffle([...groups.keys()], rng);
      ordered = [];
      let remaining = true;
      for (let i = 0; remaining; i++) {
        remaining = false;
        for (const k of keys) {
          const next = groups.get(k)![i];
          if (next) {
            ordered.push(next);
            remaining = true;
          }
        }
      }
      break;
    }
    case "exam_simulation":
      ordered = [...pool]; // caller's fixed sequence, unshuffled
      break;
    case "quiz":
    case "free_recall":
    case "practice":
      ordered = shuffle(dueFirst(pool, now), rng);
      break;
  }

  return { items: ordered.slice(0, limit).map((c, position) => ({ cardId: c.id, position })) };
}

export interface SessionAnswerLike {
  cardId?: string;
  rating: Rating;
}

export function scoreSession(answers: readonly (SessionAnswerLike | Rating)[]): {
  reviewed: number;
  correct: number;
  accuracy: number;
} {
  const ratings = answers.map((a) => (typeof a === "number" ? a : a.rating));
  const correct = ratings.filter((r) => r >= 3).length;
  return {
    reviewed: ratings.length,
    correct,
    accuracy: ratings.length === 0 ? 0 : correct / ratings.length,
  };
}
