#!/usr/bin/env node
// Render transparent PNGs from the Mementos icon v2 SVG masters using
// headless Chromium over raw CDP (no npm deps; Node 22 global WebSocket/fetch).
// Rasterisation goes through <canvas> (blob-URL SVG image -> drawImage ->
// toDataURL) so transparent corners keep their alpha; a screenshot-based
// capture in headless=new returns opaque RGB and would fill them white/black.
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const scriptDir = path.resolve(new URL('.', import.meta.url).pathname);
const iconDir = path.resolve(scriptDir, '..', 'icon');
const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  '/home/sv-home/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome',
  '/home/sv-home/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell',
].filter(Boolean);
const chrome = CHROME_CANDIDATES.find((p) => existsSync(p));
if (!chrome) { console.error('No Chromium found in candidates:\n' + CHROME_CANDIDATES.join('\n')); process.exit(1); }

const JOBS = [
  ['mementos-icon-v2.svg',          'mementos-icon-v2',          [512, 256, 192, 180, 152, 120, 64, 32, 16]],
  ['mementos-icon-v2-ink.svg',      'mementos-icon-v2-ink',      [512, 192]],
  ['mementos-icon-v2-paper.svg',    'mementos-icon-v2-paper',    [512, 192]],
  ['mementos-icon-v2-favicon.svg',  'mementos-icon-v2-favicon',  [64, 32, 16]],
  ['mementos-icon-v2-maskable.svg', 'mementos-icon-v2-maskable', [512]],
];
const HERO_SIZES = [1024, 512];

function pngDims(buf) {
  if (buf.length < 33 || buf.toString('ascii', 1, 4) !== 'PNG') throw new Error('not a PNG');
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), bitDepth: buf[24], colorType: buf[25] };
}

async function launchChrome(userDataDir) {
  const proc = spawn(chrome, [
    '--headless=new', '--remote-debugging-port=0', '--remote-debugging-address=127.0.0.1',
    `--user-data-dir=${userDataDir}`, '--no-sandbox', '--disable-gpu', '--hide-scrollbars',
    '--allow-file-access-from-files', '--force-color-profile=srgb', 'about:blank',
  ], { stdio: ['ignore', 'pipe', 'pipe'] });
  const wsUrl = await new Promise((resolve, reject) => {
    let err = '';
    const timer = setTimeout(() => reject(new Error('timeout waiting for DevTools ws\n' + err)), 30000);
    proc.stderr.on('data', (d) => {
      err += d.toString();
      const m = err.match(/DevTools listening on (ws:\/\/\S+)/);
      if (m) { clearTimeout(timer); resolve(m[1]); }
    });
    proc.on('exit', (c) => { clearTimeout(timer); reject(new Error(`chrome exited ${c}\n${err}`)); });
  });
  return { proc, wsUrl };
}

class Cdp {
  constructor(ws) { this.ws = ws; this.id = 0; this.pending = new Map(); this.waiters = new Map(); }
  send(method, params = {}, sessionId) {
    const id = ++this.id;
    const msg = { id, method, params };
    if (sessionId) msg.sessionId = sessionId;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify(msg));
    });
  }
  waitFor(method, sessionId) {
    return new Promise((resolve) => {
      const key = sessionId ? `${sessionId}:${method}` : method;
      if (!this.waiters.has(key)) this.waiters.set(key, []);
      this.waiters.get(key).push(resolve);
    });
  }
  onmessage(ev) {
    const msg = JSON.parse(ev.data);
    if (msg.id && this.pending.has(msg.id)) {
      const { resolve, reject } = this.pending.get(msg.id);
      this.pending.delete(msg.id);
      if (msg.error) reject(new Error(JSON.stringify(msg.error)));
      else resolve(msg.result || {});
      return;
    }
    if (msg.method) {
      const key = msg.sessionId ? `${msg.sessionId}:${msg.method}` : msg.method;
      const list = this.waiters.get(key) || this.waiters.get(msg.method) || [];
      list.splice(0).forEach((r) => r(msg.params || {}));
    }
  }
}

async function main() {
  mkdirSync(iconDir, { recursive: true });
  const userDataDir = mkdtempSync(path.join(tmpdir(), 'mementos-icon-chrome-'));
  console.log(`chrome: ${chrome}\nuser-data-dir: ${userDataDir}\nicon dir: ${iconDir}`);
  const results = [];
  let proc;
  try {
    const { proc: p, wsUrl } = await launchChrome(userDataDir);
    proc = p;
    const ws = new WebSocket(wsUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    const cdp = new Cdp(ws);
    ws.onmessage = (ev) => cdp.onmessage(ev);

    const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
    await cdp.send('Page.enable', {}, sessionId);
    await cdp.send('Runtime.enable', {}, sessionId);

    async function evaluate(expression) {
      const res = await cdp.send('Runtime.evaluate',
        { awaitPromise: true, returnByValue: true, expression }, sessionId);
      if (res.exceptionDetails) {
        throw new Error('evaluate failed: ' + JSON.stringify(res.exceptionDetails).slice(0, 800));
      }
      return res.result?.value;
    }

    // Blank same-origin page so blob URLs can be drawn to canvas without tainting it.
    const loaded0 = cdp.waitFor('Page.loadEventFired', sessionId);
    await cdp.send('Page.navigate', {
      url: 'data:text/html;charset=utf-8,' + encodeURIComponent('<!doctype html><html><body><canvas id="c"></canvas></body></html>'),
    }, sessionId);
    await loaded0;

    async function svgToPng(svgText, size) {
      await evaluate(`window.__svg = ${JSON.stringify(svgText)}`);
      const dataUrl = await evaluate(`(async () => {
        const url = URL.createObjectURL(new Blob([window.__svg], { type: 'image/svg+xml;charset=utf-8' }));
        const img = new Image();
        try {
          await new Promise((r, j) => { img.onload = r; img.onerror = j; img.src = url; });
          const c = document.getElementById('c');
          c.width = ${size}; c.height = ${size};
          const ctx = c.getContext('2d');
          ctx.clearRect(0, 0, ${size}, ${size});
          ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, ${size}, ${size});
          return c.toDataURL('image/png');
        } finally { URL.revokeObjectURL(url); }
      })()`);
      if (!dataUrl?.startsWith('data:image/png')) throw new Error('canvas returned no PNG data URL');
      return Buffer.from(dataUrl.split(',')[1], 'base64');
    }

    function checkAndWrite(buf, outPath) {
      const d = pngDims(buf);
      if (buf.length === 0) throw new Error(`empty PNG: ${outPath}`);
      writeFileSync(outPath, buf);
      const row = `${path.basename(outPath)}\t${d.w}x${d.h}\tcolorType=${d.colorType} bitDepth=${d.bitDepth}\t${buf.length} bytes`;
      console.log(row);
      results.push(row);
      return d;
    }

    const faviconPngs = {};
    for (const [svgFile, prefix, sizes] of JOBS) {
      const svg = readFileSync(path.join(iconDir, svgFile), 'utf8');
      for (const size of sizes) {
        const buf = await svgToPng(svg, size);
        checkAndWrite(buf, path.join(iconDir, `${prefix}-${size}.png`));
        if (prefix.endsWith('favicon')) faviconPngs[size] = buf;
      }
    }

    // Hero raster downscale: a file:// page may load the file:// hero image
    // (a data: page may not). Canvas keeps it opaque at exact size.
    const heroPath = path.join(iconDir, 'mementos-icon-v2-hero.png');
    const heroPage = path.join(userDataDir, 'hero.html');
    writeFileSync(heroPage,
      `<!doctype html><html><head><meta charset="utf-8"></head><body>` +
      `<img id="h" src="${pathToFileURL(heroPath).href}"><canvas id="c"></canvas></body></html>`);
    const loaded1 = cdp.waitFor('Page.loadEventFired', sessionId);
    await cdp.send('Page.navigate', { url: pathToFileURL(heroPage).href }, sessionId);
    await loaded1;
    for (const size of HERO_SIZES) {
      const dataUrl = await evaluate(`(async () => {
        const img = document.getElementById('h');
        if (!img.complete || img.naturalWidth === 0) {
          await new Promise((r, j) => { img.onload = r; img.onerror = j; });
        }
        const c = document.getElementById('c');
        c.width = ${size}; c.height = ${size};
        const ctx = c.getContext('2d');
        ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, ${size}, ${size});
        return c.toDataURL('image/png');
      })()`);
      if (!dataUrl?.startsWith('data:image/png')) throw new Error('hero canvas returned no PNG data URL');
      checkAndWrite(Buffer.from(dataUrl.split(',')[1], 'base64'),
        path.join(iconDir, `mementos-icon-v2-hero-${size}.png`));
    }

    ws.close();

    // favicon.ico: ICONDIR + 2 ICONDIRENTRY (16, 32) with PNG payloads.
    const entries = [16, 32].map((s) => faviconPngs[s]);
    if (entries.some((b) => !b)) throw new Error('missing favicon PNGs for ICO');
    const headerLen = 6, entryLen = 16;
    const total = headerLen + entryLen * entries.length + entries.reduce((a, b) => a + b.length, 0);
    const ico = Buffer.alloc(total);
    ico.writeUInt16LE(0, 0); ico.writeUInt16LE(1, 2); ico.writeUInt16LE(entries.length, 4);
    let offset = headerLen + entryLen * entries.length;
    [16, 32].forEach((size, i) => {
      const o = headerLen + entryLen * i;
      ico[o] = size === 256 ? 0 : size;
      ico[o + 1] = size === 256 ? 0 : size;
      ico[o + 2] = 0; ico[o + 3] = 0;
      ico.writeUInt16LE(1, o + 4); ico.writeUInt16LE(32, o + 6);
      ico.writeUInt32LE(entries[i].length, o + 8);
      ico.writeUInt32LE(offset, o + 12);
      entries[i].copy(ico, offset);
      offset += entries[i].length;
    });
    writeFileSync(path.join(iconDir, 'favicon.ico'), ico);
    const head = [...ico.subarray(0, 6)].map((b) => b.toString(16).padStart(2, '0')).join(' ');
    console.log(`favicon.ico\t${ico.length} bytes\theader: ${head}\t(expected 00 00 01 00 02 00)`);
    if (head !== '00 00 01 00 02 00') throw new Error('ICO header mismatch');
    results.push(`favicon.ico\t${ico.length} bytes\theader ${head}`);
    console.log('\nOK — outputs:');
    results.forEach((r) => console.log('  ' + r));
  } finally {
    if (proc) proc.kill('SIGTERM');
    try { rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
