#!/usr/bin/env node
// Copies the self-hosted Pyodide runtime into apps/web/public/pyodide so Python cells work
// without any public CDN or external network access.
import { cpSync, existsSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const target = join(repoRoot, "apps/web/public/pyodide");
const require = createRequire(import.meta.url);
let pkgDir;
try {
  pkgDir = dirname(require.resolve("pyodide/package.json"));
} catch {
  const candidates = [
    join(repoRoot, "apps/web/node_modules/pyodide"),
    join(repoRoot, "node_modules/pyodide"),
  ];
  pkgDir = candidates.find((candidate) => existsSync(join(candidate, "pyodide.js")));
}
if (!pkgDir || !existsSync(join(pkgDir, "pyodide.js"))) {
  // Resolve from the pnpm store symlink tree as a last resort.
  const pnpmDir = join(repoRoot, "node_modules/.pnpm");
  const candidates = existsSync(pnpmDir) ? [join(repoRoot, "apps/web/node_modules/.pnpm")] : [];
  for (const dir of candidates) {
    if (existsSync(dir)) {
      const match = (await import("node:fs"))
        .readdirSync(dir)
        .find((entry) => entry.startsWith("pyodide@"));
      if (match && existsSync(join(dir, match, "node_modules/pyodide/pyodide.js")))
        pkgDir = join(dir, match, "node_modules/pyodide");
    }
  }
}
if (!pkgDir || !existsSync(join(pkgDir, "pyodide.js"))) {
  console.error("pyodide package not found; run pnpm install first");
  process.exit(1);
}
mkdirSync(target, { recursive: true });
const files = [
  "pyodide.js",
  "pyodide.mjs",
  "pyodide.asm.mjs",
  "pyodide.asm.wasm",
  "python_stdlib.zip",
  "pyodide-lock.json",
];
for (const file of files) {
  const source = join(pkgDir, file);
  if (existsSync(source)) cpSync(source, join(target, file));
}
console.log(`Vendored Pyodide into ${target}`);
