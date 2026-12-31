---
title: Lexical retrieval evaluation (SEARCH-05)
owner: mementos
sources: [scripts/eval-retrieval.mjs, packages/domain/src/search.ts]
verified: 0000000
status: current
---
Run `node scripts/eval-retrieval.mjs` (or `pnpm eval:retrieval`). It builds a deterministic 400-document synthetic workspace (60 tokens per note) and measures FTS5 BM25 against a naive `LIKE` baseline for eight topic queries.

| Metric | FTS5 BM25 | naive LIKE |
|---|---|---|
| recall@5 | 0.475 | 0.400 |
| MRR | 0.438 | 0.542 |
| average latency | 0.191 ms | 0.087 ms |
| typo query ("sqlit3 migratons") hits | 0 | n/a |

## Decision
- Keep SQLite FTS5 + BM25 as the retrieval engine (fast, zero extra dependency, no index infrastructure).
- Embeddings/semantic retrieval stay deferred per PRD SEARCH-05: no real-usage baseline exists yet; `sqlite-vec`/`Vec1` remain candidates to evaluate only after measuring real relevance gaps.
- `spellfix1`/trigram typo tolerance is evaluated but not bundled: typo queries currently return zero hits; add a fallback when real queries demand it.
- Synthetic results show FTS5 improves recall@5 over LIKE while LIKE gets higher MRR on simple single-topic queries; product search favours combining multi-term queries, filters and section pointers (already implemented in `SearchService`).
