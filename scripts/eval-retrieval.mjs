#!/usr/bin/env node
// Lexical retrieval evaluation (PRD SEARCH-05): measures FTS5 BM25 against a naive
// LIKE baseline on a synthetic personal-workspace corpus before considering semantic search.
import { DatabaseSync } from "node:sqlite";

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rand = mulberry32(42);
const topics = [
  "sqlite",
  "fsrs",
  "kanban",
  "markdown",
  "oauth",
  "tailscale",
  "backup",
  "migrations",
  "flashcards",
  "recipes",
  "meeting",
  "refactoring",
  "indexing",
  "progression",
  "calendar",
  "attachments",
  "security",
  "testing",
  "editor",
  "sync",
];
const verbs = ["design", "review", "plan", "debug", "explore", "document", "refactor", "ship"];
const fillers = [
  "the",
  "a",
  "and",
  "with",
  "for",
  "about",
  "notes",
  "work",
  "issue",
  "detail",
  "session",
  "project",
];

function makeDoc(i) {
  const topic = topics[Math.floor(rand() * topics.length)];
  const topic2 = topics[Math.floor(rand() * topics.length)];
  const verb = verbs[Math.floor(rand() * verbs.length)];
  const title = `${verb} ${topic} ${i}`;
  const words = [];
  for (let w = 0; w < 60; w++) {
    if (rand() < 0.18) words.push(topic);
    else if (rand() < 0.1) words.push(topic2);
    else words.push(fillers[Math.floor(rand() * fillers.length)]);
  }
  words.push(`unique${i}`);
  return { id: `note-${i}`, title, markdown: `# ${title}\n\n${words.join(" ")}` };
}

const N = 400;
const docs = Array.from({ length: N }, (_, i) => makeDoc(i));
// A handful of hand-written queries with known answers (relevance = expected topic in title/text).
const queries = [
  {
    q: "sqlite migrations",
    relevant: (d) => /sqlite/i.test(d.title) && /migrations/i.test(d.markdown),
  },
  {
    q: "fsrs flashcards review",
    relevant: (d) => /fsrs/i.test(d.title) || /\bfsrs\b/i.test(d.markdown),
  },
  { q: "oauth pkce", relevant: (d) => /oauth/i.test(d.title) },
  {
    q: "tailscale backup",
    relevant: (d) => /tailscale/i.test(d.title) && /backup/i.test(d.markdown),
  },
  { q: "kanban project", relevant: (d) => /kanban/i.test(d.title) },
  {
    q: "markdown editor",
    relevant: (d) => /markdown/i.test(d.title) && /\beditor\b/i.test(d.markdown),
  },
  { q: "calendar meeting", relevant: (d) => /calendar/i.test(d.title) },
  {
    q: "security testing",
    relevant: (d) => /security/i.test(d.title) && /testing/i.test(d.markdown),
  },
];

const db = new DatabaseSync(":memory:");
db.exec(
  "CREATE VIRTUAL TABLE fts USING fts5(note_id UNINDEXED, title, markdown, tokenize='porter unicode61');",
);
db.exec("CREATE TABLE docs (id TEXT PRIMARY KEY, title TEXT, markdown TEXT);");
const insDoc = db.prepare("INSERT INTO docs (id, title, markdown) VALUES (?, ?, ?)");
const insFts = db.prepare("INSERT INTO fts (note_id, title, markdown) VALUES (?, ?, ?)");
db.exec("BEGIN");
for (const d of docs) {
  insDoc.run(d.id, d.title, d.markdown);
  insFts.run(d.id, d.title, d.markdown);
}
db.exec("COMMIT");

function ftsQuery(q) {
  const tokens = q
    .split(/\s+/)
    .map((t) => t.replace(/["*^():]/g, ""))
    .filter(Boolean);
  return tokens.map((t) => `"${t}"*`).join(" AND ");
}

function runFts(q, limit = 5) {
  const rows = db
    .prepare(
      "SELECT note_id, bm25(fts) AS rank FROM fts WHERE fts MATCH ? ORDER BY rank ASC LIMIT ?",
    )
    .all(ftsQuery(q), limit);
  return rows.map((r) => r.note_id);
}

function runLike(q, limit = 5) {
  const like = `%${q.replace(/[%_]/g, "").split(/\s+/)[0]}%`;
  const rows = db
    .prepare("SELECT id FROM docs WHERE title LIKE ? OR markdown LIKE ? LIMIT ?")
    .all(like, like, limit);
  return rows.map((r) => r.id);
}

const docById = new Map(docs.map((d) => [d.id, d]));

function evaluate(runner) {
  let recall = 0;
  let mrr = 0;
  let totalMs = 0;
  let totalRelevant = 0;
  for (const query of queries) {
    const start = performance.now();
    const ids = runner(query.q);
    totalMs += performance.now() - start;
    const relevantIds = new Set(docs.filter(query.relevant).map((d) => d.id));
    totalRelevant += relevantIds.size;
    const hits = ids.filter((id) => relevantIds.has(id));
    recall += relevantIds.size === 0 ? 0 : hits.length / Math.min(relevantIds.size, 5);
    const firstRank = ids.findIndex((id) => relevantIds.has(id));
    if (firstRank >= 0) mrr += 1 / (firstRank + 1);
  }
  return {
    recallAt5: Number((recall / queries.length).toFixed(3)),
    mrr: Number((mrr / queries.length).toFixed(3)),
    avgLatencyMs: Number((totalMs / queries.length).toFixed(3)),
    averageRelevantDocs: Number((totalRelevant / queries.length).toFixed(1)),
  };
}

const fts = evaluate(runFts);
const like = evaluate(runLike);
// typo query: lexical search misses typos today (spellfix1 is only evaluated, not bundled).
const typoHit = runFts("sqlit3 migratons").length;
const report = {
  corpus: { documents: N, tokensPerDocument: 60 },
  fts5Bm25: fts,
  naiveLike: like,
  typoQueryHits: typoHit,
  recommendation: {
    lexical:
      "Keep SQLite FTS5 + BM25 as the retrieval engine (fast, zero-dependency, unambiguous ranking).",
    semantic:
      "Deferred per PRD SEARCH-05: no embeddings until real-usage relevance gaps are measured; sqlite-vec/Vec1 remain candidates after a real-usage baseline.",
    typoTolerance:
      "spellfix1 evaluated as optional: a typo query currently returns 0 hits; a trigram/spellfix fallback can be added when real queries demand it.",
    benchmarkCommand: "node scripts/eval-retrieval.mjs",
  },
};
console.log(JSON.stringify(report, null, 2));
void docById;
