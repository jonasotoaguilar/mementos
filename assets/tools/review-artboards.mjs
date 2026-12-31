#!/usr/bin/env node
// Visual verification helper: loads artboards in headless Chromium via CDP, captures full-page
// screenshots into art/review/, reports JS errors and document height, and updates design.json.
// Usage: node assets/tools/review-artboards.mjs [--no-design-json] [file ...]
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const DESIGN = join(HERE, '..', '..', 'design', 'mementos-p5');            // design/mementos-p5
const ROOT = join(HERE, '..', '..');            // repo root
const OUT = join(ROOT, 'art', 'review');
mkdirSync(OUT, { recursive: true });
const CHROME = '/home/sv-home/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome';
const args = process.argv.slice(2);
const noDesign = args.includes('--no-design-json');
const files = args.filter(a => !a.startsWith('--'));
const targets = files.length ? files : ['21-icon-v2.html', '22-asset-sheet.html', '23-backgrounds-gallery.html', '24-components-nav-fab.html', '25-web-final-v2.html', '26-mobile-final-v2.html', '27-calendar-v2.html', '28-mobile-all-views.html', '29-profile-v2.html', '30-study-projects-v2.html'];

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function launch() {
  const proc = spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', '--remote-debugging-port=0', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  let buf = '';
  const wsUrl = await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('chrome debug timeout: ' + buf.slice(-400))), 20000);
    proc.stderr.on('data', d => {
      buf += d.toString();
      const m = buf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) { clearTimeout(t); resolve(m[1]); }
    });
    proc.on('exit', c => reject(new Error('chrome exited ' + c + ': ' + buf.slice(-400))));
  });
  const port = new URL(wsUrl).port;
  return { proc, port };
}

async function openTarget(port) {
  const res = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' });
  const info = await res.json();
  const ws = new WebSocket(info.webSocketDebuggerUrl);
  await new Promise((res2, rej) => { ws.addEventListener('open', res2, { once: true }); ws.addEventListener('error', rej, { once: true }); });
  let id = 0;
  const pending = new Map();
  const events = [];
  ws.addEventListener('message', ev => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { res: r, rej: j } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? j(new Error(JSON.stringify(msg.error))) : r(msg.result);
    } else if (msg.method) {
      events.push(msg);
    }
  });
  const send = (method, params = {}) => new Promise((res2, rej) => {
    const mid = ++id;
    pending.set(mid, { res: res2, rej });
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
  return { ws, send, events };
}

const { proc, port } = await launch();
let exitCode = 0;
try {
  const { ws, send, events } = await openTarget(port);
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');
  const report = [];
  for (const file of targets) {
    const abs = join(DESIGN, file);
    if (!existsSync(abs)) { console.log('SKIP missing', file); continue; }
    events.length = 0;
    await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
    await send('Page.navigate', { url: 'file://' + abs });
    await sleep(1400);
    await send('Runtime.evaluate', { expression: `(async()=>{try{await document.fonts.ready; await Promise.all(Array.from(document.images).map(i=>i.complete?1:new Promise(r=>{i.onload=i.onerror=r;setTimeout(r,2500)})))}catch(e){} return 1})()`, awaitPromise: true });
    await sleep(400);
    const m = await send('Runtime.evaluate', { expression: `JSON.stringify({w:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight,svgs:document.querySelectorAll('svg').length,imgs:document.images.length,title:document.title,h1:(document.querySelector('h1')||{}).textContent||''})`, returnByValue: true });
    const info = JSON.parse(m.result.value);
    const width = 1440, height = Math.max(200, info.h);
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await sleep(250);
    const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width, height, scale: 1 }, fromSurface: true });
    const outFile = join(OUT, file.replace('.html', '.png'));
    writeFileSync(outFile, Buffer.from(shot.data, 'base64'));
    const errs = events.filter(e => e.method === 'Runtime.exceptionThrown' || (e.method === 'Log.entryAdded' && e.params.entry.level === 'error') || (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error')).map(e => {
      if (e.method === 'Runtime.exceptionThrown') return (e.params.exceptionDetails.exception && e.params.exceptionDetails.exception.description || e.params.exceptionDetails.text || 'exception').slice(0, 200);
      if (e.method === 'Log.entryAdded') return e.params.entry.text.slice(0, 200);
      return (e.params.args || []).map(a => a.value || a.description || '').join(' ').slice(0, 200);
    });
    report.push({ file, ...info, screenshot: outFile.replace(ROOT + '/', ''), errors: errs });
    console.log(`${file}: h=${info.h} w=${info.w} svgs=${info.svgs} imgs=${info.imgs} errors=${errs.length}${errs.length ? ' :: ' + errs[0] : ''}`);
  }
  writeFileSync(join(OUT, 'report.json'), JSON.stringify(report, null, 2) + '\n');

  if (!noDesign && files.length === 0) {
    const dpath = join(DESIGN, 'design.json');
    const design = JSON.parse(readFileSync(dpath, 'utf8'));
    const meta = {
      '21-icon-v2.html': ['Mementos icon Mk II — worked cut-paper M, gold spark, variants, sizes, surfaces', 'More worked mark (halftone, ring arcs, diagonal band, hard ink shadow) with vector + generated raster hero; six variants cover ink, paper, mono, favicon and maskable PWA.'],
      '22-asset-sheet.html': ['Game-style asset sheet — numbers, buttons, FABs, sticker text, icons, bubbles, decor, patterns', 'One dense reference sheet trades browse-ability for a single-pass inventory of every usable asset; mobile and web variants share the same SVGs and CSS classes.'],
      '23-backgrounds-gallery.html': ['Background system — per-page mobile (9:16) and web (16:9) backdrops with scrims', 'Ten original page backdrops ship as portrait + wide pairs; each page gets its own room while scrims, blur and saturation rules keep text legible.'],
      '24-components-nav-fab.html': ['Components proposal — mobile nav, web rail, FABs and disorderly chrome', 'Adds P5 disorder to chrome only (skew plates, ransom labels, hard shadows) while keeping the locked straight-bar nav spec, 44px targets and visible focus.'],
      '25-web-final-v2.html': ['FINAL PROPOSAL v2 (web) — Split Command with all 8 rail views, Mk II icon, per-page backdrops and new asset system', 'Interactive desktop final: collapsible rail, per-page backdrops, sticker chrome, scrims, top-bar Capture sheet (no web FAB), P5 command-menu Profile, PRD-grounded Study and Kanban Projects; supersedes 09 visually.'],
      '26-mobile-final-v2.html': ['FINAL PROPOSAL v2 (mobile) — three phones with per-page backdrops, locked floating-focus nav and Capture FAB', 'Shows Today, Notes and Study with their own backdrops, the locked 80px straight bar with floating 56px red focus circle + 68px ink cut-out, and FAB raised to bottom:128px so it never collides; supersedes 02 visually.'],
      '27-calendar-v2.html': ['Calendar v2 proposal — skyline backdrop, ransom digits white/cyan/red, fixed mobile grid + scrollable month notes', 'Reworks the calendar after the reference: giant white day digits, cyan Saturdays, red Sundays/holidays over the night skyline, month ransom tiles; mobile keeps the calendar fixed and scrolls only month notes.'],
      '28-mobile-all-views.html': ['FINAL PROPOSAL v2 (mobile atlas) — all 10 scenes: Today, Inbox, Notes, Projects, Study, Calendar, Profile, Workspace, Capture, Title', 'Complete mobile coverage in one board; every scene has its own backdrop, hierarchy and interaction (nav tabs, reveal answer, profile command menu, scroll notes) with FAB only where it fits.'],
      '29-profile-v2.html': ['Profile v2 — P5 command-menu dossier with editable identity and focus-driven detail block', 'Replaces the flat LV card with a cut-paper portrait, ransom name and visible menu of all five sections; editable name/handle/birthday/derived age/timezone/bio update both web and mobile mockups.'],
      '30-study-projects-v2.html': ['Study & Projects v2 — PRD-grounded 7 study modes + agile Kanban lenses (Board, Backlog, Roadmap, Ticket)', 'Study follows STUDY-01..06 (FSRS, 7 modes, reveal answer, XP/interval hints); Projects follows PROJ-01..04/GH-03..05 with WIP counters, independent Blocked flag, linked-note ticket and publish guard.']
    };
    for (const r of report) {
      const existing = design.artboards.find(a => a.file === r.file);
      const entry = existing || { file: r.file };
      const m = meta[r.file] || [r.title, ''];
      entry.title = m[0];
      if (m[1]) entry.tradeoff = m[1];
      entry.width = 1440;
      entry.height = r.h;
      if (!existing) design.artboards.push(entry);
    }
    const suffix = ' — 2026-12-31 addition: Mk II icon (21), game-style asset sheet (22), per-page mobile+web backgrounds with scrims (23), nav/FAB component proposal (24), final proposal v2 web (25), mobile (26), calendar v2 (27), mobile all-views atlas (28), profile command-menu dossier (29), study & projects v2 (30).';
    const baseBrief = (design.brief || '').split(' — 2026-12-31 addition')[0];
    design.brief = baseBrief + suffix;
    writeFileSync(dpath, JSON.stringify(design, null, 2) + '\n');
    console.log('design.json updated with', report.length, 'artboards');
  }
  ws.close();
} catch (e) {
  console.error('REVIEW ERROR:', e.message);
  exitCode = 1;
} finally {
  proc.kill('SIGKILL');
}
process.exit(exitCode);
