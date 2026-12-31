import {
  createEmptyScheduling,
  generateSession,
  isDue,
  modeMeta,
  previewIntervals,
  rateCard,
} from "@mementos/study";
import type {
  CardCreateInput,
  CardListQuery,
  CardUpdateInput,
  Flashcard,
  Notebook,
  NotebookCreateInput,
  NotebookTree,
  NotebookUpdateInput,
  ReviewInput,
  ReviewLog,
  ReviewResult,
  SessionCompleteInput,
  SessionCreateInput,
  SessionItem,
  SessionResult,
  StudyProgress,
  StudySession,
} from "@mementos/contracts";
import { DomainError, notFound, validation } from "./errors.js";
import type { Ctx } from "./context.js";
import { tx, type Row } from "./db.js";
import type { NotesService } from "./notes.js";
import type { ProgressionService } from "./progression.js";

function parseJson<T>(value: unknown, fallback: T): T {
  if (typeof value !== "string") return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function rowToNotebook(row: Row): Notebook {
  return {
    id: row.id as string,
    title: row.title as string,
    kind: row.kind as Notebook["kind"],
    parentId: (row.parent_id as string | null) ?? null,
    noteId: (row.note_id as string | null) ?? null,
    completedAt: (row.completed_at as string | null) ?? null,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

export interface NotebookCompletion {
  notebook: Notebook;
  xpAwarded: number;
}

function rowToCard(row: Row): Flashcard {
  return {
    id: row.id as string,
    notebookId: (row.notebook_id as string | null) ?? null,
    noteId: (row.note_id as string | null) ?? null,
    front: row.front as string,
    back: row.back as string,
    state: row.state as Flashcard["state"],
    sourceRef: (row.source_ref as string | null) ?? null,
    scheduled: row.scheduled as number,
    fsrs: {
      due: row.fsrs_due as string,
      stability: row.fsrs_stability as number,
      difficulty: row.fsrs_difficulty as number,
      elapsedDays: row.fsrs_elapsed_days as number,
      scheduledDays: row.fsrs_scheduled_days as number,
      reps: row.fsrs_reps as number,
      lapses: row.fsrs_lapses as number,
      lastReview: (row.fsrs_last_review as string | null) ?? null,
      fsrsState: row.fsrs_state as number,
    },
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
    revision: row.revision as number,
  };
}

function rowToLog(row: Row): ReviewLog {
  return {
    id: row.id as string,
    cardId: row.card_id as string,
    rating: row.rating as ReviewLog["rating"],
    stateBefore: row.state_before as number,
    scheduledDays: row.scheduled_days as number,
    elapsedDays: row.elapsed_days as number,
    reviewedAt: row.reviewed_at as string,
  };
}

function rowToSession(row: Row): StudySession {
  return {
    id: row.id as string,
    mode: row.mode as StudySession["mode"],
    notebookId: (row.notebook_id as string | null) ?? null,
    status: row.status as StudySession["status"],
    items: parseJson<SessionItem[]>(row.items, []),
    startedAt: row.started_at as string,
    completedAt: (row.completed_at as string | null) ?? null,
  };
}

export const XP_HINT_BY_RATING: Record<1 | 2 | 3 | 4, number> = { 1: 0, 2: 4, 3: 8, 4: 12 };

export class StudyService {
  constructor(
    private readonly ctx: Ctx,
    private readonly notes: NotesService,
    private readonly progression: ProgressionService,
  ) {}

  /* ----------------------------------------------------------- notebooks */

  listNotebooks(): NotebookTree[] {
    const rows = this.ctx.db
      .prepare("SELECT * FROM notebooks ORDER BY title COLLATE NOCASE ASC")
      .all() as Row[];
    const byId = new Map<string, NotebookTree>();
    for (const row of rows) {
      const n = rowToNotebook(row);
      byId.set(n.id, { ...n, children: [] });
    }
    const roots: NotebookTree[] = [];
    for (const node of byId.values()) {
      if (node.parentId && byId.has(node.parentId)) byId.get(node.parentId)!.children.push(node);
      else roots.push(node);
    }
    return roots;
  }

  createNotebook(input: NotebookCreateInput): Notebook {
    return tx(this.ctx.db, () => {
      if (
        input.parentId &&
        !this.ctx.db.prepare("SELECT id FROM notebooks WHERE id = ?").get(input.parentId)
      ) {
        throw notFound("Notebook", input.parentId);
      }
      if (input.noteId) this.notes.get(input.noteId);
      const id = this.ctx.id();
      const now = this.ctx.nowIso();
      this.ctx.db
        .prepare(
          "INSERT INTO notebooks (id, title, kind, parent_id, note_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        )
        .run(
          id,
          input.title.trim(),
          input.kind ?? "notebook",
          input.parentId ?? null,
          input.noteId ?? null,
          now,
          now,
        );
      return this.getNotebook(id);
    });
  }

  getNotebook(id: string): Notebook {
    const row = this.ctx.db.prepare("SELECT * FROM notebooks WHERE id = ?").get(id) as
      | Row
      | undefined;
    if (!row) throw notFound("Notebook", id);
    return rowToNotebook(row);
  }

  updateNotebook(id: string, input: NotebookUpdateInput): Notebook {
    return tx(this.ctx.db, () => {
      const current = this.getNotebook(id);
      if (input.parentId !== undefined && input.parentId !== null) {
        if (input.parentId === id)
          throw validation("A notebook cannot be its own parent", { parentId: ["Cycle"] });
        let cursor: string | null = input.parentId;
        let guard = 0;
        while (cursor && guard++ < 1000) {
          if (cursor === id)
            throw validation("A notebook cannot be moved inside itself", { parentId: ["Cycle"] });
          const row = this.ctx.db
            .prepare("SELECT parent_id FROM notebooks WHERE id = ?")
            .get(cursor) as Row | undefined;
          cursor = (row?.parent_id as string | null) ?? null;
        }
      }
      const next: Notebook = {
        ...current,
        title: input.title !== undefined ? input.title.trim() : current.title,
        kind: input.kind !== undefined ? input.kind : current.kind,
        parentId: input.parentId !== undefined ? input.parentId : current.parentId,
        noteId: input.noteId !== undefined ? input.noteId : current.noteId,
        updatedAt: this.ctx.nowIso(),
      };
      this.ctx.db
        .prepare(
          "UPDATE notebooks SET title = ?, kind = ?, parent_id = ?, note_id = ?, updated_at = ? WHERE id = ?",
        )
        .run(next.title, next.kind, next.parentId, next.noteId, next.updatedAt, id);
      return next;
    });
  }

  completeNotebook(id: string): { notebook: Notebook; xpAwarded: number } {
    return tx(this.ctx.db, () => {
      this.getNotebook(id);
      const now = this.ctx.nowIso();
      this.ctx.db
        .prepare("UPDATE notebooks SET completed_at = ?, updated_at = ? WHERE id = ?")
        .run(now, now, id);
      const xp = this.progression.awardKnowledgeMilestone("guide_complete", `notebook:${id}`);
      const row = this.ctx.db.prepare("SELECT * FROM notebooks WHERE id = ?").get(id) as Row;
      return { notebook: rowToNotebook(row), xpAwarded: xp?.amount ?? 0 };
    });
  }

  deleteNotebook(id: string): { ok: true } {
    return tx(this.ctx.db, () => {
      this.getNotebook(id);
      this.ctx.db.prepare("DELETE FROM notebooks WHERE id = ?").run(id);
      return { ok: true as const };
    });
  }

  /* -------------------------------------------------------------- cards */

  createCard(
    input: CardCreateInput,
    actor: { actorType: "user" | "agent" | "system" } = { actorType: "user" },
  ): Flashcard {
    return tx(this.ctx.db, () => {
      if (input.notebookId) this.getNotebook(input.notebookId);
      if (input.noteId) {
        const note = this.notes.get(input.noteId);
        void note;
      }
      // Agent-generated cards always start as drafts until a human reviews them (STUDY-02).
      const requestedState = input.state ?? (input.source === "manual" ? "active" : "draft");
      const state =
        actor.actorType === "agent" || input.source === "agent" ? "draft" : requestedState;
      const now = this.ctx.nowIso();
      const fsrs = createEmptyScheduling(now);
      const id = this.ctx.id();
      this.ctx.db
        .prepare(
          `INSERT INTO flashcards (id, notebook_id, note_id, front, back, state, source_ref, scheduled, fsrs_due, fsrs_stability, fsrs_difficulty, fsrs_elapsed_days, fsrs_scheduled_days, fsrs_reps, fsrs_lapses, fsrs_last_review, fsrs_state, created_at, updated_at, revision)
           VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        )
        .run(
          id,
          input.notebookId ?? null,
          input.noteId ?? null,
          input.front,
          input.back,
          state,
          input.sourceRef ?? null,
          fsrs.due,
          fsrs.stability,
          fsrs.difficulty,
          fsrs.elapsedDays,
          fsrs.scheduledDays,
          fsrs.reps,
          fsrs.lapses,
          fsrs.lastReview,
          fsrs.fsrsState,
          now,
          now,
        );
      if (input.noteId) this.notes.setCapabilities(input.noteId, ["flashcard"]);
      return this.getCard(id);
    });
  }

  getCard(id: string): Flashcard {
    const row = this.ctx.db.prepare("SELECT * FROM flashcards WHERE id = ?").get(id) as
      | Row
      | undefined;
    if (!row) throw notFound("Card", id);
    return rowToCard(row);
  }

  listCards(query: CardListQuery): { items: Flashcard[]; nextCursor: string | null } {
    const where: string[] = [];
    const params: (string | number)[] = [];
    if (query.notebookId) {
      where.push("notebook_id = ?");
      params.push(query.notebookId);
    }
    if (query.noteId) {
      where.push("note_id = ?");
      params.push(query.noteId);
    }
    if (query.state) {
      where.push("state = ?");
      params.push(query.state);
    }
    if (query.dueOnly) {
      where.push("state = 'active' AND fsrs_due <= ?");
      params.push(query.asOf ?? this.ctx.nowIso());
    }
    if (query.cursor) {
      const c = JSON.parse(Buffer.from(query.cursor, "base64url").toString("utf8")) as {
        createdAt: string;
        id: string;
      };
      where.push("(created_at < ? OR (created_at = ? AND id < ?))");
      params.push(c.createdAt, c.createdAt, c.id);
    }
    const rows = this.ctx.db
      .prepare(
        `SELECT * FROM flashcards ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY created_at DESC, id DESC LIMIT ?`,
      )
      .all(...params, query.limit + 1) as Row[];
    const hasMore = rows.length > query.limit;
    const page = hasMore ? rows.slice(0, query.limit) : rows;
    const items = page.map(rowToCard);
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

  updateCard(id: string, input: CardUpdateInput): Flashcard {
    return tx(this.ctx.db, () => {
      const current = this.getCard(id);
      if (current.revision !== input.expectedRevision) {
        throw new DomainError("revision_conflict", `Card ${id} was modified by another writer`, {
          fields: {
            expectedRevision: [
              `Expected revision ${input.expectedRevision} but server has ${current.revision}`,
            ],
          },
          current,
        });
      }
      if (input.notebookId) this.getNotebook(input.notebookId);
      const next: Flashcard = {
        ...current,
        front: input.front !== undefined ? input.front : current.front,
        back: input.back !== undefined ? input.back : current.back,
        state: input.state !== undefined ? input.state : current.state,
        notebookId: input.notebookId !== undefined ? input.notebookId : current.notebookId,
        revision: current.revision + 1,
        updatedAt: this.ctx.nowIso(),
      };
      this.ctx.db
        .prepare(
          "UPDATE flashcards SET front = ?, back = ?, state = ?, notebook_id = ?, revision = ?, updated_at = ? WHERE id = ?",
        )
        .run(next.front, next.back, next.state, next.notebookId, next.revision, next.updatedAt, id);
      return next;
    });
  }

  /* ------------------------------------------------------------ reviews */

  reviewCard(cardId: string, input: ReviewInput): ReviewResult {
    return tx(this.ctx.db, () => {
      const card = this.getCard(cardId);
      if (card.state === "draft") {
        throw new DomainError(
          "conflict",
          "Draft cards must be reviewed before scheduling reviews",
          {
            fields: { state: ["Review and approve the draft card first"] },
          },
        );
      }
      if (card.state === "suspended")
        throw new DomainError("conflict", "Suspended cards cannot be reviewed");
      if (input.idempotencyKey) {
        const existing = this.ctx.db
          .prepare("SELECT entity_id FROM idempotency_keys WHERE key = ? AND scope = 'card_review'")
          .get(input.idempotencyKey) as { entity_id: string } | undefined;
        if (existing) {
          const logRow = this.ctx.db
            .prepare("SELECT * FROM review_logs WHERE id = ?")
            .get(existing.entity_id) as Row;
          const log = rowToLog(logRow);
          const currentCard = this.getCard(cardId);
          const hint = this.ratingHint(currentCard, log.rating);
          return { card: currentCard, log, intervalHint: hint };
        }
      }
      const now = input.reviewedAt ? new Date(input.reviewedAt) : this.ctx.now();
      if (Number.isNaN(now.getTime()))
        throw validation("reviewedAt is not a valid timestamp", { reviewedAt: ["Invalid date"] });
      const isFirstReview = card.fsrs.reps === 0;
      const before = card.fsrs;
      const { next, log: logInput } = rateCard(before, input.rating, now);
      const logId = this.ctx.id();
      this.ctx.db
        .prepare(
          "INSERT INTO review_logs (id, card_id, rating, state_before, scheduled_days, elapsed_days, reviewed_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        )
        .run(
          logId,
          cardId,
          input.rating,
          logInput.stateBefore,
          logInput.scheduledDays,
          logInput.elapsedDays,
          logInput.reviewedAt,
        );
      this.ctx.db
        .prepare(
          `UPDATE flashcards SET fsrs_due = ?, fsrs_stability = ?, fsrs_difficulty = ?, fsrs_elapsed_days = ?, fsrs_scheduled_days = ?, fsrs_reps = ?, fsrs_lapses = ?, fsrs_last_review = ?, fsrs_state = ?, scheduled = 1, updated_at = ? WHERE id = ?`,
        )
        .run(
          next.due,
          next.stability,
          next.difficulty,
          next.elapsedDays,
          next.scheduledDays,
          next.reps,
          next.lapses,
          next.lastReview,
          next.fsrsState,
          logInput.reviewedAt,
          cardId,
        );
      if (input.idempotencyKey) {
        this.ctx.db
          .prepare(
            "INSERT OR IGNORE INTO idempotency_keys (key, scope, entity_id, created_at) VALUES (?, 'card_review', ?, ?)",
          )
          .run(input.idempotencyKey, logId, this.ctx.nowIso());
      }
      const log: ReviewLog = {
        id: logId,
        cardId,
        rating: input.rating,
        stateBefore: logInput.stateBefore,
        scheduledDays: logInput.scheduledDays,
        elapsedDays: logInput.elapsedDays,
        reviewedAt: logInput.reviewedAt,
      };
      this.progression.awardReview({
        cardId,
        reviewLogId: logId,
        rating: input.rating,
        scheduledDays: logInput.scheduledDays,
        isFirstReview,
      });
      const updated = this.getCard(cardId);
      return { card: updated, log, intervalHint: this.ratingHint(card, input.rating) };
    });
  }

  private ratingHint(card: Flashcard, rating: 1 | 2 | 3 | 4): ReviewResult["intervalHint"] {
    const preview = previewIntervals(card.fsrs, this.ctx.now());
    const days =
      rating === 1
        ? preview.again
        : rating === 2
          ? preview.hard
          : rating === 3
            ? preview.good
            : preview.easy;
    return { rating, days, xp: XP_HINT_BY_RATING[rating] };
  }

  /* ------------------------------------------------------------ sessions */

  createSession(
    input: SessionCreateInput,
    actor: { actorType: "user" | "agent" | "system" } = { actorType: "user" },
  ): StudySession {
    void actor;
    return tx(this.ctx.db, () => {
      if (input.notebookId) this.getNotebook(input.notebookId);
      const now = this.ctx.now();
      let candidates: Flashcard[];
      if (input.cardIds && input.cardIds.length > 0) {
        candidates = input.cardIds.map((id) => this.getCard(id));
      } else {
        const where = ["state = 'active'"];
        const params: string[] = [];
        if (input.notebookId) {
          where.push("notebook_id = ?");
          params.push(input.notebookId);
        }
        const rows = this.ctx.db
          .prepare(`SELECT * FROM flashcards WHERE ${where.join(" AND ")}`)
          .all(...params) as Row[];
        candidates = rows.map(rowToCard);
      }
      const generated = generateSession(candidates, input, { now });
      const items: SessionItem[] = generated.items.map((it) => ({
        cardId: it.cardId,
        position: it.position,
        rating: null,
        revealed: false,
      }));
      const id = this.ctx.id();
      const meta = modeMeta(input.mode);
      void meta;
      this.ctx.db
        .prepare(
          "INSERT INTO study_sessions (id, mode, notebook_id, status, items, started_at, revision) VALUES (?, ?, ?, 'active', ?, ?, 1)",
        )
        .run(id, input.mode, input.notebookId ?? null, JSON.stringify(items), now.toISOString());
      return this.getSession(id);
    });
  }

  getSession(id: string): StudySession {
    const row = this.ctx.db.prepare("SELECT * FROM study_sessions WHERE id = ?").get(id) as
      | Row
      | undefined;
    if (!row) throw notFound("Study session", id);
    return rowToSession(row);
  }

  listSessions(
    limit: number,
    cursor?: string,
  ): { items: StudySession[]; nextCursor: string | null } {
    const params: (string | number)[] = [];
    let cursorClause = "";
    if (cursor) {
      const c = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) as {
        startedAt: string;
        id: string;
      };
      cursorClause = "WHERE (started_at < ? OR (started_at = ? AND id < ?))";
      params.push(c.startedAt, c.startedAt, c.id);
    }
    const rows = this.ctx.db
      .prepare(
        `SELECT * FROM study_sessions ${cursorClause} ORDER BY started_at DESC, id DESC LIMIT ?`,
      )
      .all(...params, limit + 1) as Row[];
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const items = page.map(rowToSession);
    const last = items[items.length - 1];
    return {
      items,
      nextCursor:
        hasMore && last
          ? Buffer.from(JSON.stringify({ startedAt: last.startedAt, id: last.id })).toString(
              "base64url",
            )
          : null,
    };
  }

  completeSession(id: string, input: SessionCompleteInput): SessionResult {
    return tx(this.ctx.db, () => {
      const session = this.getSession(id);
      if (session.status === "completed") {
        const totalXp = (
          this.ctx.db
            .prepare(
              "SELECT COALESCE(SUM(amount), 0) AS t FROM xp_events WHERE source_id = ? AND source_type = 'session'",
            )
            .get(id) as { t: number }
        ).t;
        return {
          session,
          xpAwarded: totalXp,
          progress: {
            reviewed: session.items.filter((i) => i.rating !== null).length,
            correct: session.items.filter((i) => (i.rating ?? 0) >= 3).length,
          },
        };
      }
      if (session.status !== "active") throw new DomainError("conflict", "Session is not active");
      const items = session.items.map((item) => ({ ...item }));
      let reviewedCount = 0;
      let correctCount = 0;
      for (const answer of input.answers) {
        const item = items.find((i) => i.cardId === answer.cardId);
        if (!item)
          throw validation(`Card ${answer.cardId} is not part of this session`, {
            answers: ["Unknown card"],
          });
        const card = this.getCard(answer.cardId);
        if (card.state === "draft")
          throw new DomainError(
            "conflict",
            `Card ${answer.cardId} is still a draft and cannot be rated`,
          );
        const result = this.reviewCard(answer.cardId, {
          rating: answer.rating,
          idempotencyKey: `session:${session.id}:${answer.cardId}`,
        });
        void result;
        item.rating = answer.rating;
        item.revealed = answer.revealed;
        reviewedCount += 1;
        if (answer.rating >= 3) correctCount += 1;
      }
      const now = this.ctx.nowIso();
      this.ctx.db
        .prepare(
          "UPDATE study_sessions SET status = 'completed', items = ?, completed_at = ?, revision = revision + 1 WHERE id = ?",
        )
        .run(JSON.stringify(items), now, id);
      void reviewedCount;
      void correctCount;
      const xpAwarded = this.progression.awardSessionCompleted({
        sessionId: id,
        mode: session.mode,
        reviewed: session.items.length,
      });
      return {
        session: this.getSession(id),
        xpAwarded,
        progress: {
          reviewed: items.filter((i) => i.rating !== null).length,
          correct: items.filter((i) => (i.rating ?? 0) >= 3).length,
        },
      };
    });
  }

  progress(now: Date = this.ctx.now()): StudyProgress {
    const cardRows = this.ctx.db.prepare("SELECT * FROM flashcards").all() as Row[];
    const cards = cardRows.map(rowToCard);
    const reviewCount = (
      this.ctx.db.prepare("SELECT COUNT(*) AS c FROM review_logs").get() as { c: number }
    ).c;
    const notebookRows = this.ctx.db
      .prepare("SELECT * FROM notebooks ORDER BY title COLLATE NOCASE ASC")
      .all() as Row[];
    const byTopic = notebookRows.map((row) => {
      const notebookId = row.id as string;
      const own = cards.filter((c) => c.notebookId === notebookId);
      const ids = new Set(own.map((c) => c.id));
      const logs = (
        this.ctx.db.prepare("SELECT card_id, rating FROM review_logs").all() as {
          card_id: string;
          rating: number;
        }[]
      ).filter((l) => ids.has(l.card_id));
      const accuracy = logs.length > 0 ? logs.filter((l) => l.rating >= 3).length / logs.length : 0;
      return {
        notebookId,
        title: row.title as string,
        cards: own.length,
        due: own.filter((c) => isDue(c, now)).length,
        reviews: logs.length,
        accuracy,
      };
    });
    return {
      totals: {
        cards: cards.length,
        active: cards.filter((c) => c.state === "active").length,
        draft: cards.filter((c) => c.state === "draft").length,
        due: cards.filter((c) => isDue(c, now)).length,
        reviews: reviewCount,
      },
      byTopic,
    };
  }
}
