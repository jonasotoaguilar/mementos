#!/usr/bin/env node
// Builds artboards 22 (asset sheet) and 24 (nav, floating buttons, disorderly components).
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ANIM_CSS } from './anim-css.mjs';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const DESIGN = join(HERE, '..', '..', 'design', 'mementos-p5');          // design/mementos-p5
const ASSETS = join(HERE, '..');
let uid = 0;
const read = (rel) => readFileSync(join(ASSETS, rel), 'utf8');
const assetCss = readFileSync(join(ASSETS, 'mementos-assets.css'), 'utf8');

function inlineSvg(rel, { cls = '', scale = null, keepLabel = false } = {}) {
  let raw = read(rel);
  raw = raw.replace(/<\?xml[^>]*\?>/g, '').trim();
  const ids = [...raw.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  for (const id of ids) {
    const nid = `u${++uid}_${id}`;
    raw = raw.replaceAll(`id="${id}"`, `id="${nid}"`)
      .replaceAll(`url(#${id})`, `url(#${nid})`)
      .replaceAll(`href="#${id}"`, `href="#${nid}"`);
  }
  raw = raw.replace(/<svg([^>]*?)\swidth="[^"]*"\sheight="[^"]*"/, '<svg$1');
  raw = raw.replace(/<svg([^>]*?)(\/?)>/, (m, attrs) => {
    let a = attrs.replace(/\s*role="img"/, '').replace(/\s*aria-label="[^"]*"/, '');
    if (!keepLabel) a += ' aria-hidden="true" focusable="false"';
    if (cls) a += ` class="${cls}"`;
    if (scale) a += ` data-scale="${scale}"`;
    return `<svg${a}>`;
  });
  return raw;
}
function tilePreview(rel, w = 360, h = 130) {
  let raw = read(rel);
  const wm = raw.match(/width="(\d+)"/), hm = raw.match(/height="(\d+)"/);
  const tw = Number(wm[1]), th = Number(hm[1]);
  const inner = raw.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  const id = `tp${++uid}`;
  const s = Math.min(1, 220 / Math.max(tw, th));
  return `<svg class="ab-pat" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><defs><pattern id="${id}" width="${tw}" height="${th}" patternUnits="userSpaceOnUse" patternTransform="scale(${s})">${inner}</pattern></defs><rect width="${w}" height="${h}" fill="url(#${id})"/></svg>`;
}

const BASE_CSS = `
*,*::before,*::after{box-sizing:border-box}
[hidden]{display:none!important}
:root{
  --ink:#0a0a0a; --paper:#f5f1e8; --white:#fff; --red:#e60012; --red-deep:#b00010;
  --cyan:#35ddf0; --gold:#ffd23f; --meta-paper:#5a5752; --meta-ink:#b8b4ab;
  --display:Impact,"Haettenschweiler","Arial Narrow Bold","Arial Black",sans-serif;
  --serif:Georgia,"Times New Roman",serif;
  --body:system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;
  --mono:"Courier New",ui-monospace,SFMono-Regular,Menlo,monospace;
}
html,body{margin:0;padding:0}
body{background:var(--ink);color:var(--paper);font-family:var(--body);font-size:15px;line-height:1.5}
:focus-visible{outline:3px solid var(--cyan);outline-offset:2px;box-shadow:0 0 0 2px var(--ink)}
.ab-sheet{width:1440px;margin:0 auto;padding:28px 40px 46px;background:var(--ink);position:relative;overflow:hidden}
.ab-head{display:flex;gap:18px;align-items:flex-start;border-bottom:2px solid var(--red);padding-bottom:16px;position:relative;z-index:1}
.ab-letter{flex:0 0 auto;width:74px;height:74px;display:grid;place-items:center;background:var(--red);color:var(--white);border:3px solid var(--paper);box-shadow:5px 5px 0 var(--paper);font-family:var(--display);font-size:44px;line-height:1;transform:rotate(-4deg) skewX(-6deg)}
.ab-kicker{font-family:var(--mono);font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--meta-ink);margin:0 0 6px}
.ab-h1{font-family:var(--display);font-size:clamp(34px,4.2vw,54px);line-height:.92;margin:0;text-transform:uppercase;letter-spacing:.02em;color:var(--white);text-shadow:3px 3px 0 var(--red)}
.ab-intro{max-width:780px;margin:10px 0 0;color:var(--meta-ink);font-size:15px}
.ab-intro b{color:var(--white)}
.ab-note{flex:0 0 330px;margin-left:auto;background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:5px 5px 0 var(--red);padding:12px 14px;transform:rotate(1deg)}
.ab-note b{display:block;font-family:var(--display);font-size:14px;letter-spacing:.09em;text-transform:uppercase;color:var(--red-deep);margin-bottom:3px}
.ab-note p{margin:0;font-size:13px;line-height:1.45}
h2.ab-sec{font-family:var(--display);font-size:26px;letter-spacing:.05em;text-transform:uppercase;margin:32px 0 6px;display:flex;align-items:center;gap:12px;color:var(--paper);position:relative;z-index:1}
h2.ab-sec::after{content:"";flex:1;height:2px;background:var(--red);transform:skewX(-24deg)}
.ab-lede{margin:0 0 14px;color:var(--meta-ink);font-size:13.5px;max-width:1000px}
.ab-grid{display:grid;gap:14px}
.ab-cap{font-family:var(--mono);font-size:10.5px;letter-spacing:.07em;text-transform:uppercase;color:var(--paper);display:block;margin-top:6px;word-break:break-word}
.ab-card{background:var(--ink);border:2px solid var(--paper);box-shadow:5px 5px 0 var(--red);padding:14px;display:flex;flex-direction:column;gap:10px;position:relative}
.ab-card.paper{background:var(--paper);color:var(--ink);border-color:var(--ink);box-shadow:5px 5px 0 var(--red)}
.ab-card.paper .ab-cap{color:var(--meta-paper)}

.ab-panel{position:relative;border:2px solid var(--paper);padding:18px;background:var(--ink);overflow:hidden;box-shadow:6px 6px 0 var(--red)}
.ab-panel.paper{background:var(--paper);color:var(--ink);border-color:var(--ink)}
.ab-panel > *{position:relative;z-index:2}
.ab-panel .ab-bgscrim{position:absolute;inset:0;z-index:1;background:linear-gradient(180deg,rgba(10,10,10,.72),rgba(10,10,10,.9))}
.ab-row{display:flex;flex-wrap:wrap;align-items:center;gap:12px}
.ab-tile{background:var(--ink);border:2px solid rgba(245,241,232,.22);padding:10px;display:flex;flex-direction:column;align-items:center;gap:6px;border-radius:0}
.ab-tile.paper{background:var(--paper);border-color:var(--ink);color:var(--ink)}
.ab-tile.paper .ab-cap{color:var(--meta-paper)}
.ab-tile svg{display:block}
.ab-icon-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:8px}
.ab-icon-cell{background:var(--ink);border:1.5px solid rgba(245,241,232,.2);padding:10px 6px 8px;display:flex;flex-direction:column;align-items:center;gap:5px;color:var(--paper)}
.ab-icon-cell svg{width:26px;height:26px}
.ab-icon-cell span{font-family:var(--mono);font-size:10px;letter-spacing:.04em;color:var(--meta-ink)}
.ab-icon-cell.paper{background:var(--paper);color:var(--ink);border-color:var(--ink)}
.ab-icon-cell.paper span{color:var(--meta-paper)}
.ab-foot{margin-top:30px;border-top:2px solid var(--red);padding-top:12px;display:flex;justify-content:space-between;gap:14px;flex-wrap:wrap;font-family:var(--mono);font-size:11.5px;letter-spacing:.05em;color:var(--meta-ink);text-transform:uppercase}
.ab-reveal{opacity:1}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{transition:none!important;animation:none!important}}
`;

// ===========================================================================
// 22 — ASSET SHEET
// ===========================================================================
const ransomRow = Array.from({ length: 10 }, (_, d) => inlineSvg(`numbers/ransom-${d}.svg`)).join('');
const inkRow = Array.from({ length: 10 }, (_, d) => inlineSvg(`numbers/ink-${d}.svg`)).join('');
const calDigits = ['white', 'cyan', 'red'].map(c =>
  `<div class="ab-cal-row"><span class="ab-cal-tag">${c === 'white' ? 'Weekdays · white' : c === 'cyan' ? 'Saturday · cyan' : 'Sunday / holiday · red'}</span><div class="ab-row">${Array.from({ length: 10 }, (_, d) => inlineSvg(`calendar/digit-${c}-${d}.svg`)).join('')}</div></div>`).join('');
const weekdaysRow = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map(w => inlineSvg(`calendar/weekday-${w}.svg`)).join('');
const monthPlate = inlineSvg('calendar/month-december.svg');

const frameBtn = (rel, label, color, cls = '', bg = 'transparent') => `<div class="ab-frame-btn ${cls}" style="--lbl:${color}">${inlineSvg(rel)}<span style="background:${bg};padding:2px 7px">${label}</span></div>`;
const buttonsHtml = `
  <div class="ab-grid" style="grid-template-columns:repeat(4,1fr)">
    <div class="ab-card">${frameBtn('buttons/btn-primary.svg', 'CAPTURE', '#ffffff')}<span class="ab-cap">btn-primary.svg · red skew</span></div>
    <div class="ab-card">${frameBtn('buttons/btn-secondary.svg', 'CANCEL', '#0a0a0a', '', '#f5f1e8')}<span class="ab-cap">btn-secondary.svg · paper skew</span></div>
    <div class="ab-card">${frameBtn('buttons/btn-ink.svg', 'DETAILS', '#f5f1e8')}<span class="ab-cap">btn-ink.svg · ink skew</span></div>
    <div class="ab-card">${frameBtn('buttons/btn-gold.svg', 'NEW NOTE', '#0a0a0a', 'ab-frame-sm', '#ffd23f')}<span class="ab-cap">btn-gold.svg · gold tag</span></div>
    <div class="ab-card">${frameBtn('buttons/btn-paper-cut.svg', 'SAVE', '#0a0a0a', '', '#f5f1e8')}<span class="ab-cap">btn-paper-cut.svg · cut corner</span></div>
    <div class="ab-card">${frameBtn('buttons/btn-red-cut.svg', 'START', '#ffffff')}<span class="ab-cap">btn-red-cut.svg · cut corner</span></div>
    <div class="ab-card"><div class="ab-row">${inlineSvg('buttons/btn-icon-square.svg')}${inlineSvg('buttons/btn-icon-square.svg')}${inlineSvg('buttons/btn-icon-square.svg')}</div><span class="ab-cap">btn-icon-square.svg · 56×56 tap-safe frames</span></div>
    <div class="ab-card"><div class="ab-row">${inlineSvg('buttons/btn-ghost-underline.svg')}${inlineSvg('buttons/btn-arrow-next.svg')}</div><span class="ab-cap">btn-ghost-underline.svg · 220×36</span></div>
  </div>
  <div class="ab-panel" style="margin-top:14px">
    <div class="ab-row" style="gap:18px">
      <button class="m-btn" type="button">Capture</button>
      <button class="m-btn m-btn--secondary" type="button">Later</button>
      <button class="m-btn m-btn--ink" type="button">Details</button>
      <button class="m-btn m-btn--gold" type="button">New note</button>
      <button class="m-btn" type="button" disabled>Disabled</button>
      <span class="ab-cap" style="margin:0">Live HTML/CSS from assets/mementos-assets.css (.m-btn) — hover, active, disabled, focus-visible states included</span>
    </div>
  </div>`;

const fabHtml = `
  <div class="ab-grid" style="grid-template-columns:repeat(4,1fr)">
    <div class="ab-card"><div class="ab-row" style="gap:18px">${inlineSvg('buttons/fab-capture.svg')}<span class="ab-fab-demo m-fab" aria-hidden="true">${inlineSvg('icons/capture.svg')}</span></div><span class="ab-cap">fab-capture.svg · jagged red plate + plus + gold spark; .m-fab</span></div>
    <div class="ab-card"><div class="ab-row" style="gap:18px">${inlineSvg('buttons/fab-music.svg')}<span class="ab-fab-demo m-fab m-fab--ink" aria-hidden="true">${inlineSvg('icons/music.svg')}</span></div><span class="ab-cap">fab-music.svg · ink octagon + red shadow; .m-fab--ink</span></div>
    <div class="ab-card"><div class="ab-row" style="gap:18px">${inlineSvg('buttons/fab-study.svg')}<span class="ab-fab-demo m-fab m-fab--gold" aria-hidden="true">${inlineSvg('icons/study.svg')}</span></div><span class="ab-cap">fab-study.svg · gold plate + ink bolt; .m-fab--gold</span></div>
    <div class="ab-card"><div class="ab-row" style="gap:18px">${inlineSvg('buttons/fab-round.svg')}${inlineSvg('buttons/nav-label-plate.svg')}</div><span class="ab-cap">fab-round.svg · nav-label-plate.svg (shifted right; 34px tall)</span></div>
  </div>`;

const stickerFiles = [
  'text/sticker-today.svg', 'text/sticker-inbox.svg', 'text/sticker-notes.svg', 'text/sticker-projects.svg',
  'text/sticker-study.svg', 'text/sticker-calendar.svg', 'text/sticker-profile.svg', 'text/sticker-workspace.svg',
  'text/sticker-capture.svg', 'text/sticker-level-up.svg', 'text/sticker-saved.svg', 'text/sticker-new.svg',
  'text/sticker-xp.svg', 'text/rating-again.svg', 'text/rating-hard.svg', 'text/rating-good.svg', 'text/rating-easy.svg',
  'text/tag-scrum.svg', 'text/tag-fsrs.svg', 'text/tag-agent.svg', 'text/tag-draft.svg'
];
const stickersHtml = `<div class="ab-sticker-grid">${stickerFiles.map(f => `<div class="ab-tile paper">${inlineSvg(f)}<span class="ab-cap">${f.split('/').pop()}</span></div>`).join('')}</div>
  <div class="ab-grid" style="grid-template-columns:1fr 1.4fr;margin-top:14px">
    <div class="ab-card">${inlineSvg('text/sticker-take-your-time.svg')}<span class="ab-cap">sticker-take-your-time.svg · stacked command prompt (short headline only)</span></div>
    <div class="ab-card">${inlineSvg('text/wordmark-mementos-ransom.svg')}<span class="ab-cap">wordmark-mementos-ransom.svg · ransom tile lockup (brand / splash / empty states)</span></div>
  </div>`;

const ICON_NAMES = ['today', 'inbox', 'notes', 'projects', 'study', 'calendar', 'profile', 'workspace', 'capture', 'search', 'filter', 'tag', 'star', 'spark', 'bolt', 'check', 'plus', 'close', 'bell', 'clock', 'bookmark', 'trash', 'edit', 'settings', 'music', 'menu', 'grid', 'list', 'link', 'arrow-right', 'arrow-left', 'chevron-down', 'more', 'pin', 'flag', 'archive', 'external'];
const iconsHtml = `
  <div class="ab-grid" style="grid-template-columns:1fr 1fr">
    <div class="ab-card" style="box-shadow:5px 5px 0 var(--gold)">
      <span class="ab-cap" style="margin:0">On ink · color: var(--paper)</span>
      <div class="ab-icon-grid">${ICON_NAMES.map(n => `<div class="ab-icon-cell">${inlineSvg(`icons/${n}.svg`)}<span>${n}</span></div>`).join('')}</div>
    </div>
    <div class="ab-card paper">
      <span class="ab-cap" style="margin:0">On paper · color: var(--ink)</span>
      <div class="ab-icon-grid">${ICON_NAMES.map(n => `<div class="ab-icon-cell paper">${inlineSvg(`icons/${n}.svg`)}<span>${n}</span></div>`).join('')}</div>
    </div>
  </div>
  <p class="ab-lede" style="margin-top:10px">icons/sprite.svg carries all 37 as &lt;symbol id="i-name"&gt; symbols; each icon is also a standalone 24×24 SVG drawing with currentColor (2.2px angular stroke, square caps).</p>`;

const bubbleNames = ['bang', 'question', 'note', 'heart', 'star', 'drop', 'dots', 'zzz', 'sparkle', 'check', 'lock'];
const bubblesHtml = `
  <div class="ab-row" style="gap:16px">${bubbleNames.map(n => `<div class="ab-tile">${inlineSvg(`decor/bubble-${n}.svg`)}<span class="ab-cap">bubble-${n}</span></div>`).join('')}</div>
  <div class="ab-row" style="gap:16px;margin-top:12px">
    ${['', '-red', '-paper', '-gold'].map(s => `<div class="ab-tile paper">${inlineSvg(`decor/bubble-frame-blank${s}.svg`)}<span class="ab-cap">bubble-frame-blank${s || '-ink'}</span></div>`).join('')}
    <p class="ab-lede" style="margin:0;max-width:520px">Bubbles are 96×96; the 10 glyph bubbles are ink with paper glyphs (white glyphs in the source art were tokenised to paper). Blank frames come in ink, red, paper and gold for overlay glyphs.</p>
  </div>`;

const decorHtml = `
  <div class="ab-grid" style="grid-template-columns:repeat(4,1fr)">
    <div class="ab-card"><div class="ab-row">${inlineSvg('decor/zap-bolt.svg')}${inlineSvg('decor/zap-burst.svg')}${inlineSvg('decor/zap-shard.svg')}${inlineSvg('decor/zap-small.svg')}</div><span class="ab-cap">zap-bolt / zap-burst / zap-shard / zap-small (.svg, red + ink offset)</span></div>
    <div class="ab-card"><div class="ab-row">${inlineSvg('decor/spark-gold.svg')}${inlineSvg('decor/spark-red.svg')}${inlineSvg('decor/spark-paper.svg')}${inlineSvg('decor/burst-red.svg')}</div><span class="ab-cap">spark-gold / spark-red / spark-paper / burst-red</span></div>
    <div class="ab-card paper"><div class="ab-row">${inlineSvg('decor/torn-strip-paper.svg')}${inlineSvg('decor/torn-strip-ink.svg')}${inlineSvg('decor/torn-strip-red.svg')}</div><span class="ab-cap">torn-strip-paper / -ink / -red (640×88)</span></div>
    <div class="ab-card"><div class="ab-row">${inlineSvg('decor/arrow-skew.svg')}${inlineSvg('decor/cross-mark.svg')}</div><span class="ab-cap">arrow-skew.svg · cross-mark.svg</span></div>
    <div class="ab-card"><div class="ab-row">${inlineSvg('decor/ticket-stub.svg')}${inlineSvg('decor/stamp-frame.svg')}</div><span class="ab-cap">ticket-stub.svg (9-slice 92/20/22/22) · stamp-frame.svg</span></div>
    <div class="ab-card"><div class="ab-row">${inlineSvg('decor/ribbon-status.svg')}${inlineSvg('decor/key-chip.svg')}</div><span class="ab-cap">ribbon-status.svg · key-chip.svg (44px tap-safe)</span></div>
    <div class="ab-card"><div class="ab-row">${inlineSvg('decor/slash-bar.svg')}${inlineSvg('decor/divider-slash.svg')}</div><span class="ab-cap">slash-bar.svg · divider-slash.svg</span></div>
    <div class="ab-card"><div class="ab-row">${inlineSvg('decor/torn-slit-frame.svg')}</div><span class="ab-cap">torn-slit-frame.svg · 640×220 overlay slit</span></div>
  </div>
  <div class="ab-grid" style="grid-template-columns:repeat(3,1fr);margin-top:14px">
    <div class="ab-card ab-decor-panel">${inlineSvg('decor/panel-cut-ink.svg')}<span class="ab-cap">panel-cut-ink.svg · cut-corner ink panel, red border, star side</span></div>
    <div class="ab-card paper ab-decor-panel">${inlineSvg('decor/panel-cut-red.svg')}<span class="ab-cap">panel-cut-red.svg · cut-corner red panel</span></div>
    <div class="ab-card paper ab-decor-panel">${inlineSvg('decor/panel-cut-paper.svg')}<span class="ab-cap">panel-cut-paper.svg · cut-corner paper panel</span></div>
  </div>`;

const patternFiles = ['patterns/pattern-halftone-ink.svg', 'patterns/pattern-halftone-red.svg', 'patterns/pattern-halftone-paper.svg', 'patterns/pattern-star-maze.svg', 'patterns/pattern-chevron.svg', 'patterns/pattern-hazard.svg', 'patterns/pattern-rings.svg', 'patterns/pattern-notebook.svg', 'patterns/pattern-blueprint.svg'];
const patternsHtml = `<div class="ab-grid" style="grid-template-columns:repeat(3,1fr)">${patternFiles.map(f => `<div class="ab-card" style="padding:10px">${tilePreview(f, 400, 140)}<span class="ab-cap">${f.split('/').pop()}</span></div>`).join('')}</div>`;

const art22 = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Mementos — Game-style asset sheet</title>
<style>
${BASE_CSS}
${assetCss}
.ab-frame-btn{position:relative;width:240px;max-width:100%;height:64px}
.ab-frame-btn.ab-frame-sm{width:200px;height:52px}
.ab-frame-btn svg{display:block;width:100%;height:100%}
.ab-frame-btn span{position:absolute;inset:0;display:grid;place-items:center;font-family:var(--display);font-size:17px;font-weight:900;letter-spacing:.08em;color:var(--lbl);transform:skewX(-8deg)}
.ab-frame-sm span{font-size:14px}
.ab-sticker-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:10px}
.ab-sticker-grid .ab-tile{padding:10px 8px 8px;justify-content:center}
.ab-sticker-grid svg{max-height:64px;width:auto;max-width:100%;height:auto}
.ab-cal-row{display:flex;align-items:center;gap:14px;border-bottom:1px dashed rgba(245,241,232,.25);padding:8px 0}
.ab-cal-row:last-child{border-bottom:0}
.ab-cal-tag{flex:0 0 190px;font-family:var(--mono);font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--paper)}
.ab-cal-row svg{height:58px;width:auto}
.ab-weekdays{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:8px}
.ab-weekdays svg{height:30px;width:auto}
.ab-month svg{height:78px;width:auto;display:block}
.ab-pat{width:100%;height:auto;display:block;border:1px solid rgba(245,241,232,.25);background:#3a3632}
.ab-panel .ab-bgscrim{z-index:1}
.ab-panel.paper .ab-bgscrim{background:linear-gradient(180deg,rgba(10,10,10,.72),rgba(10,10,10,.92))}
.ab-cal-preview{position:relative;background:url("../../assets/backgrounds/bg-calendar-skyline.png") center 68%/cover no-repeat;border:2px solid var(--paper)}
.ab-cal-preview .ab-panel-in{position:relative;z-index:2;padding:18px;color:var(--paper)}
.ab-fab-demo{width:64px;height:64px;display:inline-flex}
.ab-fab-demo svg{width:26px;height:26px}
.ab-num-row{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end}
.ab-num-row svg{height:96px;width:auto}
.ab-num-row.ink svg{height:86px}
.ab-card > svg,.ab-card > .ab-row > svg{max-width:100%;width:auto;height:auto;max-height:120px}
.ab-card > .ab-frame-btn svg{max-height:none;height:100%;width:100%}
.ab-decor-panel > svg{max-height:230px;width:auto;max-width:100%}
.ab-tile > svg{max-height:86px;width:auto;max-width:100%}
.ab-sticker-grid .ab-tile > svg{max-height:64px}
.ab-card > .ab-row{align-items:center}
</style>
</head>
<body>
<main class="ab-sheet">
  <header class="ab-head">
    <div class="ab-letter" aria-hidden="true">A</div>
    <div>
      <p class="ab-kicker">Mementos · Game-style asset sheet · 2026-12-31 · mobile + web</p>
      <h1 class="ab-h1">Mementos Asset Sheet</h1>
      <p class="ab-intro"><b>Game energy, notes-app discipline.</b> Every asset here is original, token-locked (ink / paper / red / cyan / gold) and ready for mobile or web: ransom digits, calendar digits, button plates, floating buttons, deformed sticker words, 37 angular icons, speech bubbles, zaps, torn paper, panels, patterns and CSS components. Decoration stays short and loud; data lives on paper.</p>
    </div>
    <aside class="ab-note">
      <b>How to read this sheet</b>
      <p>SVG masters live under <code>assets/</code>; the manifest lists category, page and 9-slice data. CSS classes are in <code>mementos-assets.css</code>. Use short labels only — never set paragraphs in sticker type.</p>
    </aside>
  </header>

  <h2 class="ab-sec">01 · Numbers &amp; calendar digits</h2>
  <p class="ab-lede">Ransom plates (0–9) mix faces and rotations for dates, counts and verdicts. Outline digits work over busy backgrounds. Calendar digits are colour-coded: <b>white</b> for regular days, <b>cyan</b> for Saturdays, <b>red</b> for Sundays and holidays — full calendar proposal in artboard 27.</p>
  <section class="ab-panel">
    <div class="ab-num-row">${ransomRow}</div>
    <span class="ab-cap">numbers/ransom-0…9.svg · 120×140 plates · paper / ink / red / cyan, mixed Impact / Georgia / Arial Black / Courier</span>
    <div class="ab-num-row ink" style="margin-top:14px">${inkRow}</div>
    <span class="ab-cap">numbers/ink-0…9.svg · 128×132 transparent outline digits for any surface</span>
  </section>
  <section class="ab-cal-preview" style="margin-top:14px">
    <div class="ab-bgscrim"></div>
    <div class="ab-panel-in">
      <div class="ab-weekdays">${weekdaysRow}</div>
      ${calDigits}
      <div class="ab-row" style="justify-content:space-between;margin-top:12px;align-items:flex-end">
        <div class="ab-month">${monthPlate}</div>
        <span class="ab-cap" style="margin:0;color:var(--paper);max-width:420px">calendar/month-december.svg · calendar/weekday-*.svg · calendar/digit-{white,cyan,red}-0…9.svg · calendar/month-frame.svg (blank overlay)</span>
      </div>
    </div>
  </section>

  <h2 class="ab-sec">02 · Buttons, states &amp; floating actions</h2>
  <p class="ab-lede">Button plates are 9-slice-friendly SVG frames; the live CSS classes (.m-btn) add hover, press, disabled and visible focus. FABs use the jagged cut plate or round red plate and never go below 44×44px.</p>
  ${buttonsHtml}
  <div style="margin-top:14px">${fabHtml}</div>

  <h2 class="ab-sec">03 · Special deformed text</h2>
  <p class="ab-lede">Sticker wordmarks for page titles, actions, study ratings, XP and tags. Short, all-caps, skewed, hard offset shadows; body copy never uses these.</p>
  ${stickersHtml}

  <h2 class="ab-sec">04 · Icons</h2>
  ${iconsHtml}

  <h2 class="ab-sec">05 · Speech-bubble icon frames</h2>
  <p class="ab-lede">Angular notched bubbles with generic glyphs: status, notes, review, rewards. Ink bubble by default; blank frames available in red, paper and gold for custom glyphs.</p>
  ${bubblesHtml}

  <h2 class="ab-sec">06 · Decoration</h2>
  <p class="ab-lede">Use zaps, sparks, torn strips, tickets, ribbons and panels as accents — a corner here, a divider there — never as a full content background without a scrim.</p>
  ${decorHtml}

  <h2 class="ab-sec">07 · Pattern tiles</h2>
  <p class="ab-lede">Tileable SVGs for backgrounds, accents and panels. Pair busy patterns (star-maze, hazard, chevron) with a solid ink scrim before placing text over them.</p>
  ${patternsHtml}

  <footer class="ab-foot">
    <span>Assets: assets/** · manifest.json · mementos-assets.css</span>
    <span>Original Mementos assets — no game art, characters, logos or rips · no external URLs</span>
  </footer>
</main>
</body>
</html>
`;
writeFileSync(join(DESIGN, '22-asset-sheet.html'), art22);
console.log('wrote 22-asset-sheet.html', art22.length);

// ===========================================================================
// 24 — COMPONENTS: nav, floating buttons & disorderly chrome
// ===========================================================================
const navIcons = { today: 'today', inbox: 'inbox', hub: 'menu', study: 'study', notes: 'notes' };
function navItem(id, label, icon, current = false) {
  return `<a class="m-nav__item" href="#${id}" ${current ? 'aria-current="page"' : ''} data-nav-id="${id}">
      ${inlineSvg(`icons/${icon}.svg`)}
      <span class="m-nav__label">${label}</span>
    </a>`;
}
const mobileNav = `<nav class="m-nav" aria-label="Mobile primary demo" data-nav>
  <span class="m-nav__meta" aria-hidden="true">WED 31 · LV 12</span>
  ${navItem('today', 'Today', 'today', true)}
  ${navItem('inbox', 'Inbox', 'inbox')}
  <button class="m-nav__item" type="button" data-nav-id="hub" aria-haspopup="true">
    ${inlineSvg('icons/menu.svg')}
    <span class="m-nav__label">Menu</span>
  </button>
  ${navItem('study', 'Study', 'study')}
  ${navItem('notes', 'Notes', 'notes')}
</nav>`;

const railLinks = [['today', 'Today', 'today', '3'], ['inbox', 'Inbox', 'inbox', '12'], ['notes', 'Notes', 'notes', '48'], ['projects', 'Projects', 'projects', '4'], ['study', 'Study', 'study', '5 due'], ['calendar', 'Calendar', 'calendar', '31'], ['profile', 'Profile', 'profile', 'LV 12'], ['workspace', 'Workspace', 'workspace', '']];
const railHtml = `<nav class="m-rail" aria-label="Web rail command demo" data-rail>
  ${railLinks.map(([id, label, icon, meta], i) => `<a class="m-rail__link" href="#${id}" ${i === 0 ? 'aria-current="page"' : ''} data-rail-id="${id}">${inlineSvg(`icons/${icon}.svg`)}<span>${label}</span>${meta ? `<span class="m-rail__meta">${meta}</span>` : ''}</a>`).join('')}
</nav>`;

const cmdStackHtml = `<ul class="ab-cmd-stack" data-stack role="list">
  <li><a href="#inbox" class="ab-cmd" aria-current="true"><span class="ab-cmd__ic">${inlineSvg('icons/inbox.svg')}</span><span class="ab-cmd__txt">Inbox</span><span class="ab-cmd__meta">12 new</span></a></li>
  <li><a href="#notes" class="ab-cmd"><span class="ab-cmd__ic">${inlineSvg('icons/notes.svg')}</span><span class="ab-cmd__txt">Notes</span><span class="ab-cmd__meta">48 docs</span></a></li>
  <li><a href="#study" class="ab-cmd"><span class="ab-cmd__ic">${inlineSvg('icons/study.svg')}</span><span class="ab-cmd__txt">Study</span><span class="ab-cmd__meta">5 due</span></a></li>
  <li><a href="#calendar" class="ab-cmd"><span class="ab-cmd__ic">${inlineSvg('icons/calendar.svg')}</span><span class="ab-cmd__txt">Calendar</span><span class="ab-cmd__meta">31</span></a></li>
  <li><a href="#projects" class="ab-cmd"><span class="ab-cmd__ic">${inlineSvg('icons/projects.svg')}</span><span class="ab-cmd__txt">Projects</span><span class="ab-cmd__meta">4 live</span></a></li>
</ul>`;

const art24 = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Mementos — Components: nav, floating buttons &amp; disorderly chrome</title>
<style>
${BASE_CSS}
${assetCss}
.ab-phones{display:flex;gap:26px;align-items:flex-start;flex-wrap:wrap}
.ab-phone{position:relative;width:330px;height:740px;overflow:hidden;border:2px solid var(--paper);border-radius:18px;box-shadow:6px 6px 0 var(--red);background:var(--ink);flex:0 0 auto}
.ab-phone .m-bg{position:absolute;inset:0;z-index:0}
.ab-phone .ab-phone-content{position:absolute;inset:0;z-index:2;padding:18px 16px 150px;display:flex;flex-direction:column;gap:10px;overflow:hidden}
.ab-phone .m-nav{position:absolute;left:0;right:0;bottom:0}
.ab-phone .m-nav__meta{top:-20px;right:10px;left:auto}
.ab-phone .ab-phone-title{display:flex;align-items:center;justify-content:space-between;gap:8px}
.ab-phone .ab-phone-title .m-sticker{font-size:20px;padding:5px 12px 4px}
.ab-phone .ab-phone-title .ab-date{font-family:var(--mono);font-size:10px;letter-spacing:.1em;color:var(--paper);background:var(--ink);border:1.5px solid var(--paper);padding:3px 7px;transform:rotate(2deg)}
.ab-phone .ab-mini-plate{background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:4px 4px 0 var(--red);padding:10px 12px;transform:rotate(-.6deg)}
.ab-phone .ab-mini-plate h3{margin:0 0 4px;font-family:var(--display);font-size:16px;letter-spacing:.05em;text-transform:uppercase;color:var(--red-deep)}
.ab-phone .ab-mini-plate p{margin:0;font-size:12.5px;line-height:1.4}
.ab-phone .ab-mini-plate.dark{background:var(--ink);color:var(--paper);border-color:var(--paper);box-shadow:4px 4px 0 var(--red)}
.ab-phone .ab-mini-plate.dark h3{color:var(--gold)}
.ab-phone .ab-mini-row{display:flex;align-items:center;gap:8px;font-family:var(--mono);font-size:11px;letter-spacing:.05em;text-transform:uppercase}
.ab-phone .ab-mini-row i{width:8px;height:8px;background:var(--red);display:inline-block;transform:rotate(45deg)}
.ab-phone .ab-mini-row b{color:var(--red-deep)}
.ab-phone .ab-stack{margin-top:auto;display:flex;flex-direction:column;gap:8px}
.ab-phone .ab-stack .ab-strip{position:relative;display:flex;align-items:center;gap:10px;background:var(--ink);border:2px solid var(--paper);padding:8px 10px;color:var(--paper);font-family:var(--display);font-size:16px;letter-spacing:.05em;text-transform:uppercase;transform:rotate(-1deg)}
.ab-phone .ab-stack .ab-strip:nth-child(2){transform:rotate(1deg);margin-left:12px;background:var(--red);border-color:var(--ink);color:var(--white);box-shadow:3px 3px 0 var(--ink)}
.ab-phone .ab-stack .ab-strip:nth-child(3){transform:rotate(-.5deg);margin-left:-4px;background:var(--paper);color:var(--ink);border-color:var(--ink);box-shadow:3px 3px 0 var(--red)}
.ab-phone .ab-stack .ab-strip svg{width:20px;height:20px;flex:0 0 auto}
.ab-phone .ab-stack .ab-strip small{margin-left:auto;font-family:var(--mono);font-size:10px;letter-spacing:.06em;opacity:1}
.ab-phone .ab-stack .ab-strip:nth-child(2) small{color:var(--white)}
.ab-phone .ab-stack .ab-strip span{font-family:inherit}
.ab-web-demo{display:grid;grid-template-columns:270px 1fr;gap:20px;align-items:stretch}
.ab-rail-wrap{position:relative;background:var(--ink);border:2px solid var(--paper);box-shadow:6px 6px 0 var(--red);padding:16px 12px 18px;display:flex;flex-direction:column;gap:14px;min-height:520px}
.ab-rail-wrap .m-rail__link svg{width:22px;height:22px}
.ab-rail-head{display:flex;align-items:center;gap:10px;border-bottom:2px solid var(--red);padding-bottom:10px}
.ab-rail-head svg{width:44px;height:44px;flex:0 0 auto}
.ab-rail-head b{font-family:var(--display);font-size:24px;letter-spacing:.06em;text-transform:uppercase;line-height:1;transform:rotate(-2deg)}
.ab-rail-head b em{font-family:var(--serif);font-style:italic;text-transform:none;color:var(--gold)}
.ab-rail-foot{margin-top:auto;display:flex;align-items:center;justify-content:space-between;gap:10px;border-top:2px solid rgba(245,241,232,.25);padding-top:10px}
.ab-rail-foot .ab-meta{font-family:var(--mono);font-size:11px;letter-spacing:.06em;color:var(--meta-ink);text-transform:uppercase}
.ab-rail-foot .m-fab{width:48px;height:48px}
.ab-inline-demo{position:relative;border:2px solid var(--paper);padding:20px 22px;display:flex;flex-direction:column;gap:14px;justify-content:center;box-shadow:6px 6px 0 var(--gold);overflow:hidden;min-height:520px}
.ab-inline-demo .m-bg__scrim{position:absolute;inset:0;z-index:0;background:linear-gradient(90deg,rgba(10,10,10,.88),rgba(10,10,10,.62))}
.ab-inline-demo > *{position:relative;z-index:1}
.ab-inline-demo h3{margin:0;font-family:var(--display);font-size:28px;letter-spacing:.05em;text-transform:uppercase}
.ab-inline-demo p{margin:0;font-size:13.5px;color:var(--meta-ink);max-width:520px}
.ab-cmd-stack{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:12px}
.ab-cmd{display:flex;align-items:center;gap:12px;min-height:52px;padding:8px 18px 8px 10px;background:var(--ink);color:var(--paper);border:2px solid var(--paper);text-decoration:none;font-family:var(--display);font-size:24px;letter-spacing:.05em;text-transform:uppercase;transform:rotate(-1.2deg) skewX(-7deg);box-shadow:5px 5px 0 var(--red);transition:transform 140ms ease, background-color 140ms ease, color 140ms ease}
.ab-cmd-stack li:nth-child(2) .ab-cmd{transform:rotate(1deg) skewX(-7deg);margin-left:26px;background:var(--paper);color:var(--ink);border-color:var(--ink);box-shadow:5px 5px 0 var(--ink)}
.ab-cmd-stack li:nth-child(3) .ab-cmd{transform:rotate(-.6deg) skewX(-7deg);margin-left:8px;background:var(--red);color:var(--white);border-color:var(--ink)}
.ab-cmd-stack li:nth-child(4) .ab-cmd{transform:rotate(1.4deg) skewX(-7deg);margin-left:34px}
.ab-cmd-stack li:nth-child(5) .ab-cmd{transform:rotate(-1deg) skewX(-7deg);margin-left:14px;background:var(--paper);color:var(--ink);border-color:var(--ink);box-shadow:5px 5px 0 var(--red)}
.ab-cmd:hover{transform:rotate(0deg) skewX(-7deg) scale(1.02);z-index:2}
.ab-cmd:focus-visible{outline:3px solid var(--cyan);outline-offset:4px}
.ab-cmd[aria-current="true"]{box-shadow:0 0 0 3px var(--cyan), 5px 5px 0 var(--gold)}
.ab-cmd__ic{display:grid;place-items:center;width:32px;height:32px;flex:0 0 auto;background:var(--red);color:var(--white);border:1.5px solid currentColor;transform:skewX(7deg)}
.ab-cmd__ic svg{width:20px;height:20px}
.ab-cmd__txt{transform:skewX(7deg)}
.ab-cmd__meta{margin-left:auto;font-family:var(--mono);font-size:11px;letter-spacing:.06em;opacity:1;transform:skewX(7deg)}
.ab-cmd-stack li:nth-child(3) .ab-cmd__meta{color:var(--white)}
.m-rail__meta{opacity:1}
.m-rail__link[aria-current="page"] .m-rail__meta{color:var(--white);opacity:1}
.ab-fab-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}
.ab-fab-card{background:var(--ink);border:2px solid var(--paper);padding:14px;display:flex;flex-direction:column;align-items:center;gap:10px;box-shadow:5px 5px 0 var(--red)}
.ab-fab-card .ab-fab-stage{display:flex;align-items:center;justify-content:center;gap:16px;min-height:92px}
.ab-fab-note-ic{width:64px;height:64px;display:block;flex:0 0 auto}
.ab-fab-note-ic svg{width:64px;height:64px;display:block}
.ab-fab-card .m-fab{width:64px;height:64px}
.ab-fab-card .m-fab svg{width:26px;height:26px}
.ab-notes{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:15px}
.ab-notes .ab-card h3{margin:0;font-family:var(--display);font-size:17px;letter-spacing:.06em;text-transform:uppercase;color:var(--red-deep)}
.ab-notes .ab-card{background:var(--paper);color:var(--ink);border-color:var(--ink)}
.ab-notes ul{margin:0;padding-left:18px;font-size:13px}
.ab-notes li{margin-bottom:4px}
.ab-anatomy{margin:0;padding-left:18px;font-size:13.5px;color:var(--meta-ink)}
.ab-anatomy li{margin-bottom:5px}
.ab-anatomy b{color:var(--paper)}
.ab-anatomy code,.ab-card p code{font-family:var(--mono);font-size:12px;color:var(--gold)}
.ab-card.paper p code,.ab-card.paper .ab-anatomy code{color:var(--red-deep)}
.ab-hub{display:flex;flex-wrap:wrap;gap:10px;align-items:center;padding:8px 2px}
.ab-hubgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:8px 0 10px}
.ab-hubgrid span{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-height:54px;padding:6px 4px;background:var(--paper);color:var(--ink);border:2px solid var(--ink);clip-path:polygon(0 0,calc(100% - 8px) 0,100% 8px,100% 100%,8px 100%,0 calc(100% - 8px));box-shadow:3px 3px 0 var(--ink);font-family:var(--display);font-size:12px;letter-spacing:.04em;text-transform:uppercase;line-height:1;text-align:center}
.ab-hubgrid span svg{width:18px;height:18px}
.ab-hubgrid .red{background:var(--red);color:var(--white);box-shadow:3px 3px 0 var(--gold)}
${ANIM_CSS}
.ab-hub .m-sticker{font-size:15px;padding:5px 10px 4px}
.ab-card ul{font-size:13.5px}
</style>
</head>
<body>
<main class="ab-sheet">
  <header class="ab-head">
    <div class="ab-letter" aria-hidden="true">C</div>
    <div>
      <p class="ab-kicker">Mementos · Components proposal · 2026-12-31 · mobile + web</p>
      <h1 class="ab-h1">Nav, FABs &amp; Disorder</h1>
      <p class="ab-intro"><b>Loud, tilted, handwritten-ish chrome — readable notes inside.</b> Persona-style disorder lives in the chrome: skewed plates, ransom labels, hard offset shadows and tiny mono meta. The content zone stays calm and predictable. The mobile bottom bar keeps the locked Mementos spec: full-width straight paper bar, one floating red focus circle (no ring/shadow), label always visible. Implemented with plain HTML/CSS/JS from the asset kit — no library needed; SVG frames and CSS are both provided.</p>
    </div>
    <aside class="ab-note">
      <b>Purpose-fit rule</b>
      <p>Game energy at the edges; notes-app clarity in the middle. One loud accent per screen, 44px minimum targets, visible focus ring everywhere, reduced-motion respected.</p>
    </aside>
  </header>

  <h2 class="ab-sec">01 · Mobile bottom navigation + FAB (live demo)</h2>
  <p class="ab-lede">Click a tab to move the focus circle (keyboard: Tab then Enter). The quick-note Capture FAB is a Notes-page component: 56px at <code>bottom:128px</code>, above the tallest focus disk so it never collides with Menu or the rightmost tab. It is shown in section 03 and is not placed on other pages or on web.</p>
  <div class="ab-phones">
    <div class="ab-phone" role="group" aria-label="Mobile Today screen demo">
      <div class="m-bg" style="background-image:url('../../assets/backgrounds/bg-today-subway.png')"><span class="m-bg__scrim"></span></div>
      <div class="ab-phone-content">
        <div class="ab-phone-title">
          <span class="m-sticker m-sticker--red">Today</span>
          <span class="ab-date">WED 31 · 2026</span>
        </div>
        <div class="ab-mini-plate">
          <h3>Next up</h3>
          <p>Study deck · 12 cards due · 18 min. Inbox · 12 new captures wait for triage.</p>
        </div>
        <div class="ab-mini-plate dark">
          <h3>Keep going</h3>
          <p>4-day streak · LV 12 Seeker · 240 XP to LV 13.</p>
        </div>
        <div class="ab-stack" aria-hidden="true">
          <div class="ab-strip">${inlineSvg('icons/inbox.svg')}<span>Inbox</span><small>12 new</small></div>
          <div class="ab-strip">${inlineSvg('icons/study.svg')}<span>Study</span><small>5 due</small></div>
          <div class="ab-strip">${inlineSvg('icons/notes.svg')}<span>Notes</span><small>48</small></div>
        </div>
      </div>
      ${mobileNav}
    </div>
    <div style="flex:1;min-width:520px;display:flex;flex-direction:column;gap:14px">
      <div class="ab-card">
        <span class="ab-cap" style="margin:0">Anatomy (mobile 390px)</span>
        <ul class="ab-anatomy">
          <li><b>Bar</b> 80px tall, full-width, paper <code>#f5f1e8</code>, top corners 20px, flush to bottom, safe-area inset padding.</li>
          <li><b>Focus</b> 56×56px red circle, 16px padding, absolutely positioned at <code>top:-28px</code> so it floats half above the bar edge; a 68px ink disk at <code>top:-34px</code> forms the cut-out behind it; no border/ring/shadow.</li>
          <li><b>Label</b> always visible; on focus it turns red-deep and shifts down 14px on a paper tag — the only "disorder" on the bar. Red-deep on paper 6.53:1.</li>
          <li><b>Items</b> centred in the 80px bar for every slot, so nothing looks raised; targets ≥44×48px, labels 11px display uppercase.</li>
          <li><b>FAB</b> quick-note component for the mobile <b>Notes page only</b> (56px, <code>bottom:128px</code> right 14px — clears all nav focus disks); shown in section 03; web uses the top-bar Capture button instead.</li>
          <li><b>Classes</b> <code>.m-nav</code>, <code>.m-nav__item</code>, <code>.m-nav__label</code>, <code>[aria-current="page"]</code>.</li>
        </ul>
      </div>
      <div class="ab-card" style="box-shadow:5px 5px 0 var(--gold)">
        <span class="ab-cap" style="margin:0">Centre hub plate grid (3×2, dark scrim)</span>
        <div class="ab-hubgrid" aria-hidden="true">
          <span>${inlineSvg('icons/projects.svg')}Projects</span><span>${inlineSvg('icons/list.svg')}Knowledge</span><span>${inlineSvg('icons/calendar.svg')}Calendar</span>
          <span>${inlineSvg('icons/profile.svg')}Profile</span><span class="red">${inlineSvg('icons/plus.svg')}Capture</span><span>${inlineSvg('icons/workspace.svg')}Workspace</span>
        </div>
        <span class="ab-cap">Opened from the centre <b>Menu</b> item over a dark scrim; only plates or navbar stay clickable, and tapping outside / Esc closes it. The grid lists only sections outside the navbar: Today, Inbox and Study never appear; Notes leaves the grid while it owns the last navbar slot, and moves back into the grid when another section (Projects, Knowledge, Calendar, Profile, Workspace) takes that slot and focus. Capture is an action and never takes a slot.</span>
      </div>
      <div class="ab-card paper">
        <span class="ab-cap" style="margin:0">Use SVG or CSS?</span>
        <p style="margin:0;font-size:13.5px">Use the SVG frames (<code>buttons/*.svg</code>, <code>icons/*.svg</code>, <code>decor/*.svg</code>) when you need a fixed illustration/empty state; use the CSS classes (<code>.m-btn</code>, <code>.m-fab</code>, <code>.m-sticker</code>, <code>.m-plate</code>, <code>.m-nav</code>, <code>.m-rail</code>) for live controls, because they carry hover, pressed, disabled, focus and responsive behavior.</p>
      </div>
    </div>
  </div>

  <h2 class="ab-sec">02 · Desktop web rail + command stack</h2>
  <p class="ab-lede">Web keeps the collapsible Split Command rail, now with the Mk II icon (link <code>../../assets/icon/mementos-icon-v2.svg</code>), sticker labels and the ransom command stack for quick navigation. Click items to move focus.</p>
  <div class="ab-web-demo">
    <div class="ab-rail-wrap">
      <div class="ab-rail-head">
        ${inlineSvg('icon/mementos-icon-v2.svg')}
        <b>Mementos<em>.</em></b>
      </div>
      ${railHtml}
      <div class="ab-rail-foot">
        <span class="ab-meta">LV 12 · 1,240 XP</span>
        <button class="m-fab m-fab--ink" type="button" aria-label="Quick capture">${inlineSvg('icons/capture.svg')}</button>
      </div>
    </div>
    <div class="ab-inline-demo m-bg" style="background:url('../../assets/backgrounds/bg-title-slabs-wide.png') center/cover no-repeat var(--ink)">
      <span class="m-bg__scrim"></span>
      <h3>Command stack</h3>
      <p>Tilted word-blocks with real spacing between them, so every label stays readable; hover straightens the item, and the selected state adds two functional cues besides colour: a cyan outline plus a gold offset shadow — never a black/white-only selection.</p>
      ${cmdStackHtml}
    </div>
  </div>

  <h2 class="ab-sec">03 · Floating action buttons</h2>
  <p class="ab-lede">Sizes 44 / 56 / 64px; each captures one intention. The <b>New note</b> FAB (Notes page mobile only) switches state clearly: closed = red cut-corner plus plate, open = ink cut-corner X plate, fanning a speed-dial menu of six typed actions (Quick note, Note, Checklist, Task, Reminder, Study card) with Calendar sync and Project / Notebook / tags relations — same actions and order as the web top-bar New menu. Other FABs: Music = ink octagon with red shadow; Study = gold plate + ink bolt.</p>
  <div class="ab-fab-grid">
    <div class="ab-fab-card">
      <div class="ab-fab-stage"><span class="ab-fab-note-ic">${inlineSvg('buttons/fab-new-note.svg')}</span><span class="ab-fab-note-ic">${inlineSvg('buttons/fab-new-note-open.svg')}</span></div>
      <span class="m-sticker m-sticker--red" style="font-size:14px;padding:4px 10px 3px">New note</span>
      <span class="ab-cap" style="text-align:center">closed red plus → open ink X · 56px · Notes page mobile only · opens 6-action create menu (Calendar sync + relations); web uses top-bar New menu</span>
    </div>
    <div class="ab-fab-card">
      <div class="ab-fab-stage"><button class="m-fab m-fab--ink" type="button" aria-label="Music toggle demo">${inlineSvg('icons/music.svg')}</button></div>
      <span class="m-sticker" style="font-size:14px;padding:4px 10px 3px">Music</span>
      <span class="ab-cap" style="text-align:center">.m-fab--ink · 48–56px · opt-in audio, aria-pressed reflects state</span>
    </div>
    <div class="ab-fab-card">
      <div class="ab-fab-stage"><button class="m-fab m-fab--gold" type="button" aria-label="Start study demo">${inlineSvg('icons/bolt.svg')}</button></div>
      <span class="m-sticker m-sticker--gold" style="font-size:14px;padding:4px 10px 3px">Study</span>
      <span class="ab-cap" style="text-align:center">.m-fab--gold · 56px · start review session</span>
    </div>
    <div class="ab-fab-card">
      <div class="ab-fab-stage">
        <button class="m-fab m-fab--round m-fab--sm" type="button" aria-label="Small round FAB demo">${inlineSvg('icons/plus.svg')}</button>
        <button class="m-fab m-fab--round" type="button" aria-label="Round FAB demo">${inlineSvg('icons/star.svg')}</button>
      </div>
      <span class="m-sticker m-sticker--cyan" style="font-size:14px;padding:4px 10px 3px">More</span>
      <span class="ab-cap" style="text-align:center">.m-fab--round · 44px and 56px · secondary actions only</span>
    </div>
  </div>

  <div class="ab-notes">
    <div class="ab-card">
      <h3>Interaction &amp; a11y rules</h3>
      <ul>
        <li>Every control ≥44×44px on touch; icons are decorative (aria-hidden) inside labeled buttons.</li>
        <li>Focus ring: 3px cyan + 2px ink halo, offset ≥2px, never clipped by the nav.</li>
        <li>Selected/current state never colour alone: circle + label plate + cyan/gold outline.</li>
        <li>Hover translate is 1–3px and 120–160ms; reduced-motion disables it.</li>
        <li>Notes FAB (mobile only): red plus plate closed → ink X plate open, 38px round action icons + labels; six types, same order as web top-bar New menu. Never stack it over hub or nav; no FAB on web.</li>
        <li>Hover/active: translate 1–3px, scale 1.02–1.08 or colour shift (120–160ms) on clickable days, tabs, plates and buttons; calendar days lift and gain a gold border; reduced-motion disables all of it.</li>
      </ul>
    </div>
    <div class="ab-card">
      <h3>Files</h3>
      <ul>
        <li>SVG: <code>buttons/btn-*.svg</code>, <code>buttons/fab-new-note*.svg</code>, <code>buttons/fab-*.svg</code>, <code>buttons/nav-label-plate.svg</code>, <code>icons/sprite.svg</code>, <code>decor/spark-gold.svg</code></li>
        <li>CSS: <code>assets/mementos-assets.css</code> → <code>.m-nav</code>, <code>.m-rail</code>, <code>.m-fab</code>, <code>.m-btn</code>, <code>.m-sticker</code>, <code>.m-plate</code></li>
        <li>Final proposals using these: <code>25-web-final-v2.html</code> (web) and <code>26-mobile-final-v2.html</code> (mobile)</li>
        <li>Library choice: CSS + native JS only; no runtime library required.</li>
      </ul>
    </div>
  </div>

  <footer class="ab-foot">
    <span>Mementos components proposal · assets/** · manifest.json</span>
    <span>No external URLs · local backgrounds only</span>
  </footer>
</main>
<script>
(function () {
  var nav = document.querySelector('[data-nav]');
  if (nav) {
    nav.addEventListener('click', function (ev) {
      var item = ev.target.closest('[data-nav-id]');
      if (!item || !nav.contains(item)) return;
      var id = item.getAttribute('data-nav-id');
      if (id === 'hub') {
        ev.preventDefault();
        var hub = nav.querySelector('[aria-current="page"]');
        if (hub) { hub.setAttribute('aria-current', ''); hub.removeAttribute('aria-current'); }
        return;
      }
      ev.preventDefault();
      var all = nav.querySelectorAll('[data-nav-id]');
      all.forEach(function (a) { a.removeAttribute('aria-current'); });
      item.setAttribute('aria-current', 'page');
    });
  }
  var rail = document.querySelector('[data-rail]');
  if (rail) {
    rail.addEventListener('click', function (ev) {
      var link = ev.target.closest('[data-rail-id]');
      if (!link) return;
      ev.preventDefault();
      rail.querySelectorAll('[data-rail-id]').forEach(function (a) { a.removeAttribute('aria-current'); });
      link.setAttribute('aria-current', 'page');
    });
  }
  var stack = document.querySelector('[data-stack]');
  if (stack) {
    stack.addEventListener('click', function (ev) {
      var link = ev.target.closest('.ab-cmd');
      if (!link) return;
      ev.preventDefault();
      stack.querySelectorAll('.ab-cmd').forEach(function (a) { a.removeAttribute('aria-current'); });
      link.setAttribute('aria-current', 'true');
    });
    stack.addEventListener('keydown', function (ev) {
      if (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp') return;
      var links = Array.prototype.slice.call(stack.querySelectorAll('.ab-cmd'));
      var i = links.indexOf(document.activeElement);
      if (i === -1) return;
      ev.preventDefault();
      var next = ev.key === 'ArrowDown' ? (i + 1) % links.length : (i - 1 + links.length) % links.length;
      links[next].focus();
    });
  }
})();
</script>
</body>
</html>
`;
writeFileSync(join(DESIGN, '24-components-nav-fab.html'), art24);
console.log('wrote 24-components-nav-fab.html', art24.length);
