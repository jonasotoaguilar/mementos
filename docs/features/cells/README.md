---
title: Interactive cells
owner: mementos
sources: [apps/web/src/cells.ts, apps/web/src/components/cells-panel.tsx]
verified: 0000000
status: current
---
```mermaid
flowchart LR
  Note -->|"fenced code block"| Blocks[listRunnableBlocks]
  Blocks -->|"user enables"| Cells[note.properties.cells]
  Cells --> Run[runCellInSandbox]
  Run --> Iframe["iframe sandbox=allow-scripts, CSP, nonce bridge"]
  Iframe --> Result[output / error / timeout / cancelled]
```
See ADR 0006 for isolation rules and limits (5s JS/HTML, 8s SQLite, 15s Python, 10k output chars, 200 SQL rows).
