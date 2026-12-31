#!/usr/bin/env node
// Builds artboard 23 — per-page background gallery (mobile 9:16 + web 16:9) with scrim guidance.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const DESIGN = join(HERE, '..', '..', 'design', 'mementos-p5');
const ASSETS = join(HERE, '..');
const assetCss = readFileSync(join(ASSETS, 'mementos-assets.css'), 'utf8');
let uid = 0;
function inlineSvg(rel) {
  let raw = readFileSync(join(ASSETS, rel), 'utf8').replace(/<\?xml[^>]*\?>/g, '').trim();
  for (const id of [...raw.matchAll(/\bid="([^"]+)"/g)].map(m => m[1])) {
    const nid = `u${++uid}_${id}`;
    raw = raw.replaceAll(`id="${id}"`, `id="${nid}"`).replaceAll(`url(#${id})`, `url(#${nid})`).replaceAll(`href="#${id}"`, `href="#${nid}"`);
  }
  raw = raw.replace(/<svg([^>]*?)\swidth="[^"]*"\sheight="[^"]*"/, '<svg$1');
  return raw.replace(/<svg([^>]*?)>/, (m, a) => `<svg${a.replace(/\s*role="img"/, '').replace(/\s*aria-label="[^"]*"/, '')} aria-hidden="true" focusable="false">`);
}

const PAGES = [
  { id: 'today', title: 'Today', portrait: 'bg-today-subway.png', wide: 'bg-today-subway-wide.png', motif: 'Empty subway platform in one-point perspective, crimson safety line, ceiling lights and halftone shadows.', calm: 'Mobile: upper third. Web: left half. Use <code>.m-bg__scrim</code>; keep panels on paper or ink at 70%+ scrim.', sample: 'Next up · Study 12 cards · LV 12', stickerCls: 'm-sticker--red' },
  { id: 'inbox', title: 'Inbox', portrait: 'bg-inbox-letters.png', wide: 'bg-inbox-letters-wide.png', motif: 'Torn cream paper strips, envelopes and one crimson seal burst over deep ink.', calm: 'Mobile: lower half. Web: left two-thirds. Envelopes are decoration — content lists sit on paper strips with ink text.', sample: '12 new captures · triage 4', stickerCls: 'm-sticker--paper' },
  { id: 'notes', title: 'Notes', portrait: 'bg-notes-notebook.png', wide: 'bg-notes-notebook-wide.png', motif: 'Dark desk, open cream notebook with ruled pages, red pencil and gold clip glint.', calm: 'Mobile: upper half. Web: left two-thirds. Editor sheet uses paper background — background only frames it, no scrim needed over panels.', sample: 'Notes · 48 docs · 3 drafts', stickerCls: 'm-sticker--red' },
  { id: 'projects', title: 'Projects', portrait: 'bg-projects-blueprint.png', wide: 'bg-projects-blueprint-wide.png', motif: 'Hazard stripes, dark blueprint grid, steel beams, scaffolding and a star-maze corner tile.', calm: 'Mobile: lower third. Web: left half. Keep kanban columns on ink plates at 80% scrim so red stripes do not fight status colours.', sample: 'Sprint 14 · 4 in progress', stickerCls: 'm-sticker--gold' },
  { id: 'study', title: 'Study', portrait: 'bg-study-classroom.png', wide: 'bg-study-classroom-wide.png', motif: 'Empty classroom at night: desk silhouettes, tall windows glowing crimson, ceiling lights.', calm: 'Mobile: top. Web: left and centre. Flashcard deck sits on the centre with the focus scrim; rating chips keep their own filled colours.', sample: '5 due · 12 cards · 18 min', stickerCls: 'm-sticker--paper' },
  { id: 'calendar', title: 'Calendar', portrait: 'bg-calendar-skyline.png', wide: 'bg-calendar-skyline-wide.png', motif: 'Night skyline of angular buildings with red window dots under a deep crimson sky.', calm: 'Mobile: top sky. Web: upper-left sky. Day numerals sit directly on the skyline with ink/paper outlines; event metadata uses paper panels.', sample: 'Dec 2026 · WED 31 · 3 events', stickerCls: 'm-sticker--red' },
  { id: 'profile', title: 'Profile', portrait: 'bg-profile-burst.png', wide: 'bg-profile-burst-wide.png', motif: 'Crimson starburst, concentric ring arcs, torn cream ribbon and gold spark over halftone.', calm: 'Mobile: outer ink margins. Web: left two-thirds. Data plates stay paper-white ("white side = information side").', sample: 'LV 12 Seeker · 1,240 XP', stickerCls: 'm-sticker--gold' },
  { id: 'workspace', title: 'Workspace', portrait: 'bg-workspace-train.png', wide: 'bg-workspace-train-wide.png', motif: 'Empty subway train interior: benches, handrails, red stripe, blank ad-card frames.', calm: 'Mobile: upper ceiling. Web: left dark wall. Overlay panels on ink/paper plates; avoid text directly over the bright light bands.', sample: '3 spaces · 2 agents online', stickerCls: 'm-sticker--paper' },
  { id: 'capture', title: 'Capture / hub', portrait: 'bg-capture-zap.png', wide: 'bg-capture-zap-wide.png', motif: 'Red lightning shards over ink halftone with torn white paper edges and a gold spark.', calm: 'Mobile: upper ink area. Web: left half. Use the strong focus scrim behind the capture sheet; keep one bright red action (Save).', sample: 'Capture · quick note · bookmark', stickerCls: 'm-sticker--red' },
  { id: 'title', title: 'Title / onboarding', portrait: 'bg-title-slabs.png', wide: 'bg-title-slabs-wide.png', motif: 'Diagonal crimson/ink/cream cut-paper slabs over halftone, one gold spark.', calm: 'Mobile: upper-left dark field. Web: left half. Headline and CTA sit on the calm dark field with soft scrim and display type.', sample: 'Mementos · your private workspace', stickerCls: 'm-sticker--gold' }
];

const scrimLab = `
<section class="ab-lab">
  <div class="ab-lab-card shot raw" style="background-image:url('../../assets/backgrounds/bg-notes-notebook-wide.png')">
    <div class="ab-lab-copy"><span class="m-sticker m-sticker--paper">Raw · no scrim</span><p>Background only. Never put body text here — bright paper pages break contrast.</p></div>
  </div>
  <div class="ab-lab-card shot" style="background-image:url('../../assets/backgrounds/bg-notes-notebook-wide.png')">
    <span class="m-bg__scrim m-bg__scrim--soft"></span>
    <div class="ab-lab-copy"><span class="m-sticker m-sticker--red">Soft scrim · 35→70%</span><p>Display headlines (≥24px bold) can sit on it; body copy moves to a paper or ink panel.</p></div>
  </div>
  <div class="ab-lab-card shot" style="background-image:url('../../assets/backgrounds/bg-notes-notebook-wide.png')">
    <span class="m-bg__scrim m-bg__scrim--focus"></span>
    <div class="ab-lab-copy"><span class="m-sticker m-sticker--gold">Focus scrim · panel</span><p>Radial 25→86% ink: the eye lands on the centre card; decoration recesses to the edges.</p></div>
  </div>
  <div class="ab-lab-card shot" style="background-image:url('../../assets/backgrounds/bg-notes-notebook-wide.png')">
    <span class="m-bg__scrim m-bg__scrim--blur"></span>
    <div class="ab-lab-copy"><span class="m-sticker">Blur + saturate(.6)</span><p><code>backdrop-filter: blur(10px) saturate(.6)</code> over ink 55% for sheets, dialogs and scrims behind forms.</p></div>
  </div>
</section>
<p class="ab-note-line"><b>Contrast math:</b> white text stays ≥ 4.5:1 over the brightest possible background once an ink scrim of at least <b>55%</b> covers it (worst case pure white composite → ~5.0:1; over our paper #f5f1e8 ≈ 5.3:1). Use ≥ 70% under body copy, ≥ 55% for large display, or put text on an opaque paper/ink plate (ink on paper 17.56:1, white on red 4.80:1, red-deep on paper 6.53:1, gold on ink 13.71:1). Cyan is a state/emphasis colour only; never body text on paper.</p>`;

const rows = PAGES.map(p => `
<article class="bg-row">
  <div class="bg-info">
    <span class="m-sticker ${p.stickerCls}">${p.title}</span>
    <p class="bg-motif">${p.motif}</p>
    <p class="bg-calm">${p.calm}</p>
    <code class="bg-file">mobile: ${p.portrait}<br>web: ${p.wide}</code>
  </div>
  <figure class="shot-mobile" style="background-image:url('../../assets/backgrounds/${p.portrait}')">
    <span class="bg-scrim-m"></span>
    <div class="mini-phone">
      <span class="mini-title">${p.title}</span>
      <div class="mini-card"><b>${p.sample}</b><span>Paper plate keeps data readable.</span></div>
      <div class="mini-nav" aria-hidden="true"><i></i><i></i><i class="on"></i><i></i><i></i></div>
    </div>
    <figcaption>mobile · 941×1672 · 9:16</figcaption>
  </figure>
  <figure class="shot-web" style="background-image:url('../../assets/backgrounds/${p.wide}')">
    <span class="bg-scrim-w"></span>
    <div class="mini-web">
      <div class="mini-rail" aria-hidden="true"><span class="on"></span><span></span><span></span><span></span><span></span></div>
      <div class="mini-main"><div class="mini-panel"><b>${p.title}</b><span>${p.sample}</span></div><div class="mini-panel small">Panel · ink scrim 70%+</div></div>
    </div>
    <figcaption>web · 1672×941 · 16:9</figcaption>
  </figure>
</article>`).join('');

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Mementos — Background system (mobile + web)</title>
<style>
*,*::before,*::after{box-sizing:border-box}
[hidden]{display:none!important}
:root{--ink:#0a0a0a;--paper:#f5f1e8;--white:#fff;--red:#e60012;--red-deep:#b00010;--cyan:#35ddf0;--gold:#ffd23f;--meta-paper:#5a5752;--meta-ink:#b8b4ab;--display:Impact,"Haettenschweiler","Arial Narrow Bold","Arial Black",sans-serif;--serif:Georgia,"Times New Roman",serif;--body:system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;--mono:"Courier New",ui-monospace,SFMono-Regular,Menlo,monospace}
html,body{margin:0;padding:0}
body{background:var(--ink);color:var(--paper);font-family:var(--body);font-size:15px;line-height:1.5}
:focus-visible{outline:3px solid var(--cyan);outline-offset:2px;box-shadow:0 0 0 2px var(--ink)}
code{font-family:var(--mono);font-size:12px;color:var(--gold)}
${assetCss}
.ab-lab-card .m-bg__scrim--soft{background:linear-gradient(180deg,rgba(10,10,10,.35) 0%,rgba(10,10,10,.70) 100%)}
.ab-lab-card .m-bg__scrim--focus{background:radial-gradient(120% 80% at 50% 35%,rgba(10,10,10,.25) 0%,rgba(10,10,10,.86) 100%)}
.ab-lab-card .m-bg__scrim--blur{background:rgba(10,10,10,.55);backdrop-filter:blur(10px) saturate(.6);-webkit-backdrop-filter:blur(10px) saturate(.6)}
.ab-sheet{width:1440px;margin:0 auto;padding:28px 40px 46px;background:var(--ink);position:relative;overflow:hidden}
.ab-head{display:flex;gap:18px;align-items:flex-start;border-bottom:2px solid var(--red);padding-bottom:16px}
.ab-letter{flex:0 0 auto;width:74px;height:74px;display:grid;place-items:center;background:var(--red);color:var(--white);border:3px solid var(--paper);box-shadow:5px 5px 0 var(--paper);font-family:var(--display);font-size:44px;line-height:1;transform:rotate(-4deg) skewX(-6deg)}
.ab-kicker{font-family:var(--mono);font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--meta-ink);margin:0 0 6px}
.ab-h1{font-family:var(--display);font-size:clamp(34px,4.2vw,54px);line-height:.92;margin:0;text-transform:uppercase;letter-spacing:.02em;color:var(--white);text-shadow:3px 3px 0 var(--red)}
.ab-intro{max-width:780px;margin:10px 0 0;color:var(--meta-ink);font-size:15px}
.ab-intro b{color:var(--white)}
.ab-note{flex:0 0 330px;margin-left:auto;background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:5px 5px 0 var(--red);padding:12px 14px;transform:rotate(1deg)}
.ab-note b{display:block;font-family:var(--display);font-size:14px;letter-spacing:.09em;text-transform:uppercase;color:var(--red-deep);margin-bottom:3px}
.ab-note p{margin:0;font-size:13px;line-height:1.45}
h2.ab-sec{font-family:var(--display);font-size:26px;letter-spacing:.05em;text-transform:uppercase;margin:30px 0 8px;display:flex;align-items:center;gap:12px;color:var(--paper)}
h2.ab-sec::after{content:"";flex:1;height:2px;background:var(--red);transform:skewX(-24deg)}
.ab-lede{margin:0 0 14px;color:var(--meta-ink);font-size:13.5px;max-width:1120px}
.ab-note-line{margin:12px 0 0;color:var(--meta-ink);font-size:13px;max-width:1120px}
.ab-note-line b{color:var(--paper)}
.ab-lab{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}
.ab-lab-card{position:relative;height:190px;border:2px solid var(--paper);overflow:hidden;box-shadow:5px 5px 0 var(--red);display:flex;align-items:flex-end}
.ab-lab-card .m-bg__scrim{position:absolute;inset:0;z-index:1}
.ab-lab-copy{position:relative;z-index:2;padding:14px;display:flex;flex-direction:column;gap:8px;align-items:flex-start}
.ab-lab-card.raw .ab-lab-copy{background:rgba(10,10,10,.9);border:2px solid var(--paper);margin:10px;padding:9px 11px}
.ab-lab-card.raw{align-items:center}
.ab-lab-copy .m-sticker{font-size:15px;padding:4px 10px 3px}
.ab-lab-copy p{margin:0;font-size:12.5px;line-height:1.4;color:var(--paper);text-shadow:0 1px 2px #000}
.bg-row{display:grid;grid-template-columns:300px 168px 1fr;gap:18px;align-items:center;padding:16px 0;border-bottom:1px dashed rgba(245,241,232,.22)}
.bg-info .m-sticker{font-size:19px;padding:5px 12px 4px;margin-bottom:10px}
.bg-motif{margin:0 0 7px;font-size:13px;color:var(--meta-ink)}
.bg-calm{margin:0 0 8px;font-size:12.5px;color:var(--paper)}
.bg-calm code{font-size:11px}
.bg-file{display:block;line-height:1.5;color:var(--gold);font-size:11px;word-break:break-word}
.shot-mobile,.shot-web{margin:0;position:relative;background-color:var(--ink);background-size:cover;background-position:center;border:2px solid var(--paper);overflow:hidden}
.shot-mobile{width:168px;height:299px;box-shadow:5px 5px 0 var(--red)}
.shot-web{height:299px;width:100%;box-shadow:5px 5px 0 var(--gold)}
.shot-mobile figcaption,.shot-web figcaption{position:absolute;left:8px;bottom:7px;z-index:4;font-family:var(--mono);font-size:9.5px;letter-spacing:.06em;text-transform:uppercase;color:var(--paper);background:var(--ink);border:1.5px solid var(--paper);padding:2px 6px}
.bg-scrim-m{position:absolute;inset:0;z-index:1;background:linear-gradient(180deg,rgba(10,10,10,.44) 0%,rgba(10,10,10,.80) 55%,rgba(10,10,10,.94) 100%)}
.bg-scrim-w{position:absolute;inset:0;z-index:1;background:linear-gradient(90deg,rgba(10,10,10,.86) 0%,rgba(10,10,10,.62) 55%,rgba(10,10,10,.28) 100%)}
.mini-phone{position:relative;z-index:2;height:100%;padding:12px 10px 8px;display:flex;flex-direction:column;gap:9px}
.mini-title{align-self:flex-start;font-family:var(--display);font-size:15px;letter-spacing:.05em;text-transform:uppercase;color:var(--white);background:var(--red);border:2px solid var(--ink);box-shadow:3px 3px 0 var(--ink);padding:3px 8px;transform:skewX(-8deg)}
.mini-card{margin-top:auto;background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:3px 3px 0 var(--red);padding:8px 9px;display:flex;flex-direction:column;gap:3px}
.mini-card b{font-family:var(--display);font-size:13px;letter-spacing:.04em;text-transform:uppercase;line-height:1.15;color:var(--red-deep)}
.mini-card span{font-size:10.5px;line-height:1.3}
.mini-nav{height:28px;display:flex;justify-content:space-around;align-items:center;background:var(--paper);border-radius:10px 10px 0 0;border:2px solid var(--ink);margin:0 -4px -4px;padding:0 6px}
.mini-nav i{width:12px;height:12px;border:2px solid var(--ink);opacity:.45;background:var(--ink)}
.mini-nav i.on{width:18px;height:18px;border-radius:50%;background:var(--red);border:2px solid var(--ink);opacity:1;margin-top:-9px}
.mini-web{position:relative;z-index:2;height:100%;display:grid;grid-template-columns:74px 1fr;gap:10px;padding:14px 14px 30px}
.mini-rail{background:rgba(10,10,10,.85);border:1.5px solid var(--paper);display:flex;flex-direction:column;gap:7px;padding:10px 8px}
.mini-rail span{height:18px;border:1.5px solid rgba(245,241,232,.4)}
.mini-rail span.on{background:var(--red);border-color:var(--ink);box-shadow:2px 2px 0 var(--paper)}
.mini-main{display:flex;flex-direction:column;gap:10px}
.mini-panel{background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:4px 4px 0 var(--red);padding:12px 14px;display:flex;flex-direction:column;gap:4px;max-width:330px}
.mini-panel b{font-family:var(--display);font-size:20px;letter-spacing:.05em;text-transform:uppercase;color:var(--red-deep);line-height:1}
.mini-panel span{font-family:var(--mono);font-size:10.5px;letter-spacing:.03em}
.mini-panel.small{background:rgba(10,10,10,.86);color:var(--paper);border-color:var(--paper);box-shadow:4px 4px 0 var(--gold);font-family:var(--mono);font-size:10.5px;padding:8px 12px;max-width:210px}
.bg-table{width:100%;border-collapse:collapse;font-size:12.5px;margin-top:14px}
.bg-table th,.bg-table td{text-align:left;border-bottom:1px solid rgba(245,241,232,.22);padding:8px 10px;vertical-align:top}
.bg-table th{font-family:var(--mono);font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;color:var(--meta-ink)}
.bg-table td code{font-size:11px;color:var(--paper)}
.ab-foot{margin-top:26px;border-top:2px solid var(--red);padding-top:12px;display:flex;justify-content:space-between;gap:14px;flex-wrap:wrap;font-family:var(--mono);font-size:11.5px;letter-spacing:.05em;color:var(--meta-ink);text-transform:uppercase}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{transition:none!important;animation:none!important}}
</style>
</head>
<body>
<main class="ab-sheet">
  <header class="ab-head">
    <div class="ab-letter" aria-hidden="true">B</div>
    <div>
      <p class="ab-kicker">Mementos · Background system · 2026-12-31 · mobile + web</p>
      <h1 class="ab-h1">Ten Rooms, One App</h1>
      <p class="ab-intro"><b>Every page gets its own backdrop.</b> Ten original scenes generated for Mementos, each shipped twice: portrait <b>941×1672 (9:16)</b> for mobile and landscape <b>1672×941 (16:9)</b> for web. Decoration is pushed to edges and dark zones; scrims, blur, desaturation and paper/ink plates keep the attention on what matters and text readable at WCAG AA.</p>
    </div>
    <aside class="ab-note">
      <b>Purpose-fit rule</b>
      <p>These are backdrops for a notes, projects and study app — not posters. Each background leaves a calm zone for UI and never carries text of its own. Use the scrim labs below before placing content directly over an image.</p>
    </aside>
  </header>

  <h2 class="ab-sec">Scrim &amp; attention lab</h2>
  <p class="ab-lede">Dimming, blurring, desaturating and sizing hierarchy are the tools that make loud red/ink scenes usable. Classes live in <code>assets/mementos-assets.css</code> (.m-bg, .m-bg__scrim, --soft, --focus, --blur).</p>
  ${scrimLab}

  <h2 class="ab-sec">Per-page backdrops · mobile portrait + web landscape</h2>
  ${rows}

  <h2 class="ab-sec">Quick reference</h2>
  <table class="bg-table">
    <thead><tr><th>Page / menu</th><th>Mobile (9:16)</th><th>Web (16:9)</th><th>Attention technique</th></tr></thead>
    <tbody>
      ${PAGES.map(p => `<tr><td><b>${p.title}</b></td><td><code>${p.portrait}</code></td><td><code>${p.wide}</code></td><td>${p.calm.replace(/<code>/g, '').replace(/<\/code>/g, '')}</td></tr>`).join('')}
    </tbody>
  </table>

  <footer class="ab-foot">
    <span>assets/backgrounds/** · manifest.json · mementos-assets.css</span>
    <span>Original generated art · no characters, logos or text · no external URLs</span>
  </footer>
</main>
</body>
</html>
`;
writeFileSync(join(DESIGN, '23-backgrounds-gallery.html'), html);
console.log('wrote 23-backgrounds-gallery.html', html.length);
