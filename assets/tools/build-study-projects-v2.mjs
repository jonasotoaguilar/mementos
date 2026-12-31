#!/usr/bin/env node
// Builds artboard 30 — Study & Projects v2: PRD-grounded, creative P5-structured (web + mobile, interactive).
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ANIM_CSS } from './anim-css.mjs';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const DESIGN = join(HERE, '..', '..', 'design', 'mementos-p5');
const ASSETS = join(HERE, '..');
const assetCss = readFileSync(join(ASSETS, 'mementos-assets.css'), 'utf8');
let uid = 0;
function inlineSvg(rel, cls = '') {
  let raw = readFileSync(join(ASSETS, rel), 'utf8').replace(/<\?xml[^>]*\?>/g, '').trim();
  for (const id of [...raw.matchAll(/\bid="([^"]+)"/g)].map(m => m[1])) {
    const nid = `u${++uid}_${id}`;
    raw = raw.replaceAll(`id="${id}"`, `id="${nid}"`).replaceAll(`url(#${id})`, `url(#${nid})`).replaceAll(`href="#${id}"`, `href="#${nid}"`);
  }
  raw = raw.replace(/<svg([^>]*?)\swidth="[^"]*"\sheight="[^"]*"/, '<svg$1');
  return raw.replace(/<svg([^>]*?)>/, (m, a) => `<svg${a.replace(/\s*role="img"/, '').replace(/\s*aria-label="[^"]*"/, '')}${cls ? ` class="${cls}"` : ''} aria-hidden="true" focusable="false">`);
}
function titleSticker(name) { return `<span class="st-title">${inlineSvg(`text/sticker-${name}.svg`)}</span>`; }

const MODES = [
  ['review', 'Review', 'study', 'FSRS due cards', 'Spaced retrieval, one card at a time.', 'Best for today’s 12 due reviews; intervals follow ts-fsrs.'],
  ['quiz', 'Quiz', 'check', 'Multiple choice', 'Practice testing with option plates A–D.', 'Best for exam warm-up and quick topic checks.'],
  ['free', 'Free recall', 'edit', 'Blank page', 'Active recall + self-explanation — write what you remember.', 'Best before rereading; answer reveals only after you commit.'],
  ['practice', 'Practice', 'bolt', 'Worked examples', 'Stepwise problems with self-explanation prompts.', 'Best for procedures, math, code and exercises.'],
  ['focus', 'Focus', 'spark', 'Single deck', 'One deck, no timers, no streak guilt.', 'Best for 10-minute calm sessions on one notebook.'],
  ['mixed', 'Mixed', 'grid', 'Interleaving', 'Shuffles decks and topics to strengthen discrimination.', 'Best for a cumulative weekly review.'],
  ['exam', 'Exam sim', 'flag', 'Timed · no feedback', 'Timed exam simulation; feedback only after submit.', 'Best for final readiness checks — never guilt-driven.'],
];
const modeMenu = MODES.map(([id, label, icon, hint], i) => `<button class="sv-mode${i === 0 ? ' is-active' : ''}" type="button" role="tab" id="sv-tab-${id}" aria-controls="svModePanel" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}" data-sv-mode="${id}">${inlineSvg(`icons/${icon}.svg`)}<span class="sv-mode-txt"><b>${label}</b><em>${hint}</em></span></button>`).join('');

const studyStage = `
<section class="sv-stage" aria-label="Study v2 web proposal">
  <div class="sv-bg" style="background-image:url('../../assets/backgrounds/bg-study-classroom-wide.png')" aria-hidden="true"></div>
  <div class="sv-veil" aria-hidden="true"></div>
  <div class="sv-inner">
    <div class="sv-left">
      <div class="sv-hero">
        <span class="bubble-plate">${titleSticker('study')}<span class="sv-tag gold">FSRS</span></span>
        <div class="sv-due" aria-label="12 cards due today">
          <span class="sv-num">${inlineSvg('calendar/digit-white-1.svg')}${inlineSvg('calendar/digit-white-2.svg')}</span>
          <div class="sv-due-lbl"><b>Cards due today</b><span class="mono">7 session modes · adaptive schedule</span></div>
        </div>
      </div>
      <div class="sv-menu-wrap">
        <div class="sv-menu-h"><b>Session modes</b><span class="mono">All 7 visible · focus drives preview</span></div>
        <div class="sv-menu" role="tablist" aria-orientation="vertical" aria-label="Study session modes">${modeMenu}</div>
      </div>
      <div class="sv-health"><span class="gold">DECK HEALTH</span><b>78% mature</b><span class="mono">5 leech cards · FSRS on ts-fsrs</span></div>
    </div>
    <div class="sv-right">
      <div class="sv-banner"><span class="spark"></span><h2>Session preview</h2><span class="sv-pill" id="svModeName">Review</span></div>
      <section class="sv-preview" id="svModePanel" role="tabpanel" aria-live="polite">
        <div class="sv-brief"><p id="svModeBrief"><b>Spaced retrieval, one card at a time.</b> <span id="svModeBest">Best for today’s 12 due reviews; intervals follow ts-fsrs.</span></p><span class="sv-method-tag" id="svModeHint">FSRS DUE CARDS</span></div>
        <article class="sv-card">
          <div class="sv-card-top"><span class="sv-qmeta">Question 1 / 12</span><span class="sv-src-chip">${inlineSvg('icons/link.svg')} FSRS scheduler · ch. 3 · p. 142</span></div>
          <p class="sv-q">What makes a note “permanent” in a Zettelkasten workflow?</p>
          <div class="sv-answer" id="svAnswer" hidden><p><b>Answer:</b> it is written in your own words and linked to at least one existing note.</p></div>
          <div class="sv-card-foot"><button class="m-btn m-btn--secondary" type="button" id="svReveal" aria-expanded="false" aria-controls="svAnswer">Reveal answer</button><span class="sv-draft">${inlineSvg('decor/stamp-frame.svg')}<span>Agent card · <b>DRAFT</b> until reviewed</span></span></div>
        </article>
        <ul class="sv-ratings" aria-label="FSRS rating plates">
          <li class="rt r1"><b>Again</b><span>1d · 0 XP</span></li>
          <li class="rt r2"><b>Hard</b><span>3d · 4 XP</span></li>
          <li class="rt r3"><b>Good</b><span>7d · 8 XP</span></li>
          <li class="rt r4"><b>Easy</b><span>14d · 12 XP</span></li>
        </ul>
        <p class="sv-legend">Active recall · spaced repetition · practice testing · self-explanation · interleaving — highlighting and rereading stay complementary, never the main workflow. No XP for time spent.</p>
      </section>
      <div class="sv-bottom">
        <div class="sv-ink"><b>Progress by topic</b><ul class="sv-bars"><li><span>Retention</span><i><u style="width:82%"></u></i><em>82%</em></li><li><span>Recall</span><i><u style="width:71%"></u></i><em>71%</em></li><li><span>Practice</span><i><u style="width:64%"></u></i><em>64%</em></li></ul><small>From review records — never time spent equals mastery.</small></div>
        <div class="sv-note"><b>Notebooks</b><ul><li><b>Zettelkasten</b> · 12 due <span class="mono">— reviewed 08:42</span></li><li><b>TypeScript patterns</b> · 0 due <span class="mono">— tom. 19:10</span></li><li><b>Linear algebra</b> · 4 due <span class="mono">— mon. 07:20</span></li></ul></div>
      </div>
    </div>
  </div>
</section>`;

// -------------------- PROJECTS BOARD DATA --------------------
const TICKETS = [
  { col: 'backlog', id: 'SPK-09', t: 'JSON export', p: 'M', tags: ['API'], due: 'JAN 06' },
  { col: 'backlog', id: 'SPK-08', t: 'Weekly review template', p: 'S', tags: ['WORKSPACE'], due: 'JAN 09' },
  { col: 'backlog', id: 'SPK-06', t: 'Offline queue', p: 'M', tags: ['SYNC'], due: 'JAN 12' },
  { col: 'ready', id: 'SPK-13', t: 'Agent tool scopes', p: 'L', tags: ['AUTH', 'API'], due: 'JAN 07' },
  { col: 'ready', id: 'SPK-15', t: 'Icon raster export', p: 'S', tags: ['DESIGN'], due: 'JAN 03' },
  { col: 'progress', id: 'SPK-14', t: 'P5 asset system', p: 'L', tags: ['DESIGN', 'MOBILE'], due: 'JAN 04', blocked: true, selected: true },
  { col: 'progress', id: 'SPK-12', t: 'FSRS tuning', p: 'M', tags: ['STUDY'], due: 'JAN 02' },
  { col: 'review', id: 'SPK-11', t: 'Bottom nav spec', p: 'S', tags: ['MOBILE'], due: 'DEC 31' },
  { col: 'review', id: 'SPK-16', t: 'Study modes', p: 'M', tags: ['STUDY'], due: 'JAN 05' },
  { col: 'done', id: 'SPK-10', t: 'Capture sheet', p: 'M', tags: ['INBOX'], due: 'DEC 29' },
  { col: 'done', id: 'SPK-07', t: 'Mk II icon mark', p: 'M', tags: ['BRAND'], due: 'DEC 28' },
  { col: 'done', id: 'SPK-05', t: 'Ransom numerals', p: 'S', tags: ['DESIGN'], due: 'DEC 27' },
  { col: 'done', id: 'SPK-04', t: 'Study swipe deck', p: 'M', tags: ['STUDY'], due: 'DEC 22' },
];
const COLS = [
  ['backlog', 'Backlog', '3', false],
  ['ready', 'Ready', '2', false],
  ['progress', 'In Progress', '2 / 3', true],
  ['review', 'Review', '2 / 3', false],
  ['done', 'Done', '4', false],
];
function ticketCard(t) {
  return `<article class="pj-card${t.blocked ? ' blocked' : ''}${t.selected ? ' selected' : ''}">
    <div class="pj-card-top"><span class="mono">${t.id}</span>${t.blocked ? '<span class="hazard">BLOCKED</span>' : ''}</div>
    <b>${t.t}</b>
    <div class="pj-card-meta"><span class="prio">${t.p}</span>${t.tags.map(x => `<span class="pj-tag">${x}</span>`).join('')}<i>${t.due}</i></div>
  </article>`;
}
const boardCols = COLS.map(([key, label, wip, hot]) => `<div class="pj-col">
  <div class="pj-col-h"><h3>${label}</h3><span class="pj-wip${hot ? ' hot' : ''}">WIP ${wip}</span></div>
  ${TICKETS.filter(t => t.col === key).map(ticketCard).join('')}
  ${hot ? '<p class="pj-wip-note">WIP limit 3 — 2 in progress, explicit counter in text, never colour alone.</p>' : ''}
</div>`).join('');

const backlogRows = TICKETS.map(t => `<li class="pj-row${t.selected ? ' selected' : ''}">
  <span class="mono">${t.id}</span><b>${t.t}</b><span class="prio">${t.p}</span><span class="pj-tag">${t.tags.join(' · ')}</span>${t.blocked ? '<span class="hazard">BLOCKED</span>' : '<span class="pj-tag">' + t.col + '</span>'}<i>${t.due}</i>
</li>`).join('');

const ticketDetail = `<div class="pj-ticket">
  <article class="pj-ticket-main">
    <div class="pj-tk-head"><span class="mono">SPK-14</span><span class="pj-status">IN PROGRESS</span><span class="prio">L</span><span class="hazard">BLOCKED</span><span class="pj-tag">DESIGN</span><span class="pj-tag">MOBILE</span></div>
    <h3>P5 asset system</h3>
    <p class="pj-tk-note">Body lives in the linked note — ticket keeps a reference, not a copy.</p>
    <div class="pj-tk-link">${inlineSvg('icons/notes.svg')}<span><b>Linked note · P5 asset system — scope</b><em class="mono">edited 20 min ago · revision 3</em></span>${inlineSvg('icons/external.svg')}</div>
    <ul class="pj-rels"><li><b>Blocks</b> SPK-11 Bottom nav spec</li><li><b>Blocked by</b> SPK-15 Icon raster export</li><li><b>Relates to</b> SPK-10 Capture sheet</li></ul>
  </article>
  <aside class="pj-ticket-side">
    <h4>Inspector</h4>
    <ul class="pj-kv"><li><span>Project</span><b>Sprint 14 · Mementos</b></li><li><span>Deadline</span><b>Jan 4, 2026</b></li><li><span>GitHub</span><b>#214 · synced 2 min ago</b></li></ul>
    <div class="pj-publish"><b>Publish selected</b><span>Preview the rendered body, run duplicate search and secret/private-path warnings before anything leaves the workspace.</span><div class="btn-row"><button class="m-btn m-btn--secondary" type="button">Preview publish</button></div></div>
    <ul class="pj-activity"><li><b>You</b> moved to In Progress <span class="mono">09:12</span></li><li><b>Agent</b> added label design <span class="mono">08:40</span></li></ul>
  </aside>
</div>`;

const projectsStage = `
<section class="pj-stage" aria-label="Projects v2 web proposal">
  <div class="pj-bg" style="background-image:url('../../assets/backgrounds/bg-projects-blueprint-wide.png')" aria-hidden="true"></div>
  <div class="pj-veil" aria-hidden="true"></div>
  <div class="pj-inner">
    <div class="pj-hero">
      <span class="bubble-plate">${titleSticker('projects')}<span class="sv-tag gold">SPRINT 14</span></span>
      <span class="pj-sticky">Sprint 14 · ends Jan 8<br><b>4 live · 1 blocked</b></span>
      <span class="pj-arrow" aria-hidden="true">${inlineSvg('decor/arrow-skew.svg')}</span>
      <button class="m-btn pj-new" type="button">${inlineSvg('icons/plus.svg')} New ticket</button>
    </div>
    <div class="pj-proj-tabs" aria-label="Project tabs"><span class="pj-ptab">Overview</span><span class="pj-ptab">Notes</span><span class="pj-ptab on">Issues</span><span class="pj-ptab">Roadmap</span><span class="pj-ptab">Activity</span><span class="pj-ptab">Settings</span></div>
    <div class="pj-lens-row"><span class="pj-lens-label">ISSUES · LENSES</span>
      <button class="pj-lens is-active" type="button" role="tab" aria-selected="true" aria-controls="pj-panel-board" id="pj-tab-board" data-pj-lens="board">Board</button>
      <button class="pj-lens" type="button" role="tab" aria-selected="false" aria-controls="pj-panel-backlog" id="pj-tab-backlog" data-pj-lens="backlog">Backlog</button>
      <button class="pj-lens" type="button" role="tab" aria-selected="false" aria-controls="pj-panel-roadmap" id="pj-tab-roadmap" data-pj-lens="roadmap">Roadmap</button>
      <button class="pj-lens" type="button" role="tab" aria-selected="false" aria-controls="pj-panel-ticket" id="pj-tab-ticket" data-pj-lens="ticket">Ticket</button>
      <span class="pj-lens-hint mono">Kanban statuses configurable · Blocked is an independent flag</span>
    </div>
    <div class="pj-views">
      <section class="pj-panel" id="pj-panel-board" role="tabpanel" aria-labelledby="pj-tab-board" data-pj-panel="board"><div class="pj-board">${boardCols}</div></section>
      <section class="pj-panel" id="pj-panel-backlog" role="tabpanel" aria-labelledby="pj-tab-backlog" data-pj-panel="backlog" hidden><ul class="pj-list">${backlogRows}</ul><p class="pj-footnote">List lens shows priority, labels, status and Blocked as text — sortable and keyboard friendly.</p></section>
      <section class="pj-panel" id="pj-panel-roadmap" role="tabpanel" aria-labelledby="pj-tab-roadmap" data-pj-panel="roadmap" hidden>
        <div class="pj-miles">
          <article class="pj-mile on"><span class="mono">SPRINT 14 · ENDS JAN 8</span><h3>P5 asset system + nav v2</h3><div class="bar"><i style="width:64%"></i></div><p><b>64%</b> · 4 tickets open · 1 blocked · goal: final proposals reviewed.</p></article>
          <article class="pj-mile"><span class="mono">SPRINT 15 · JAN 22</span><h3>Study FSRS + quiz modes</h3><div class="bar"><i style="width:20%"></i></div><p><b>20%</b> · 2 tickets · goal: review, quiz and free-recall sessions end to end.</p></article>
          <article class="pj-mile"><span class="mono">HARDENING · FEB 5</span><h3>Offline queue + backups</h3><div class="bar"><i style="width:0%"></i></div><p><b>0%</b> · 0 tickets · goal: restore drill docs and export verification.</p></article>
        </div></section>
      <section class="pj-panel" id="pj-panel-ticket" role="tabpanel" aria-labelledby="pj-tab-ticket" data-pj-panel="ticket" hidden>${ticketDetail}</section>
    </div>
  </div>
</section>`;

// -------------------- MOBILE PHONES --------------------
const HUB_DESTS = { projects: ['Projects', 'projects.svg'], knowledge: ['Knowledge', 'list.svg'], calendar: ['Calendar', 'calendar.svg'], profile: ['Profile', 'profile.svg'], workspace: ['Workspace', 'workspace.svg'] };
const HUB_ORDER = { projects: 1, knowledge: 2, calendar: 3, profile: 4, capture: 5, workspace: 6 };
function navItem(id, label, icon, cur, extra = '') {
  return `<a class="m-nav__item" href="#${id}" data-nav-id="${id}"${cur}${extra}>${inlineSvg('icons/' + icon)}<span class="m-nav__label">${label}</span></a>`;
}
function phoneNav(active) {
  const dest = HUB_DESTS[active] ? active : null;
  const last = dest ? { id: dest, label: HUB_DESTS[dest][0], icon: HUB_DESTS[dest][1] } : { id: 'notes', label: 'Notes', icon: 'notes.svg' };
  const cur = id => (id === active ? ' aria-current="page"' : '');
  const lastCur = (dest || active === 'notes') ? ' aria-current="page"' : '';
  return `<nav class="m-nav" aria-label="Mobile primary navigation" data-initial-slot="${dest || 'notes'}">
    ${navItem('today', 'Today', 'today.svg', cur('today'))}
    ${navItem('inbox', 'Inbox', 'inbox.svg', cur('inbox'))}
    <button class="m-nav__item" type="button" data-nav-id="hub" aria-haspopup="true" aria-expanded="false"${cur('hub')}>${inlineSvg('icons/menu.svg')}<span class="m-nav__label">Menu</span></button>
    ${navItem('study', 'Study', 'study.svg', cur('study'))}
    ${navItem(last.id, last.label, last.icon, lastCur, ' data-slot="last"')}
  </nav>`;
}
function hubPlate(id, label, icon, order, hidden) {
  return `<a class="hub-plate" href="#${id}" data-hub-plate data-dest="${id}" style="order:${order}"${hidden ? ' hidden' : ''}>${inlineSvg('icons/' + icon)}<span>${label}</span></a>`;
}
function hubLayer(opts = {}) {
  const slot = opts.slot && HUB_DESTS[opts.slot] ? opts.slot : 'notes';
  const hide = id => id === slot;
  return `<div class="hub-layer" data-hub hidden>
    <div class="hub-scrim" data-hub-close aria-hidden="true"></div>
    <nav class="hub-menu" aria-label="More sections">
      ${hubPlate('projects', 'Projects', 'projects.svg', 1, hide('projects'))}
      ${hubPlate('knowledge', 'Knowledge', 'list.svg', 2, hide('knowledge'))}
      ${hubPlate('calendar', 'Calendar', 'calendar.svg', 3, hide('calendar'))}
      ${hubPlate('profile', 'Profile', 'profile.svg', 4, hide('profile'))}
      <button class="hub-plate red" type="button" data-hub-plate data-dest="capture" style="order:5">${inlineSvg('icons/plus.svg')}<span>Capture</span></button>
      ${hubPlate('workspace', 'Workspace', 'workspace.svg', 6, hide('workspace'))}
      ${hubPlate('notes', 'Notes', 'notes.svg', HUB_ORDER[slot] || 1, slot === 'notes')}
    </nav>
  </div>`;
}
const mobileStudy = `<article class="sp-phone" aria-label="Mobile Study proposal">
  <div class="p-bg" style="background-image:url('../../assets/backgrounds/bg-study-classroom.png')" aria-hidden="true"></div><span class="p-veil" aria-hidden="true"></span>
  <div class="p-content">
    <div class="sp-head">${titleSticker('study')}<span class="sp-meta">12 DUE · FSRS</span></div>
    <section class="sp-card q">
      <div class="sp-ch"><h3>Question 1 / 12</h3><span class="sp-tag red">REVIEW</span></div>
      <p class="sp-q">What makes a note “permanent” in a Zettelkasten workflow?</p>
      <p class="sp-src">${inlineSvg('icons/link.svg')} FSRS scheduler · ch. 3 · p. 142</p>
      <div class="sp-answer" id="spAnswer" hidden><p><b>Answer:</b> written in your own words and linked to at least one existing note.</p></div>
      <div class="sp-btn-row"><button class="m-btn m-btn--secondary" type="button" id="spReveal" aria-expanded="false" aria-controls="spAnswer">Reveal answer</button></div>
    </section>
    <div class="sp-rates"><span class="sp-rate r1"><b>Again</b><i>1d · 0 XP</i></span><span class="sp-rate r2"><b>Hard</b><i>3d · 4 XP</i></span><span class="sp-rate r3"><b>Good</b><i>7d · 8 XP</i></span><span class="sp-rate r4"><b>Easy</b><i>14d · 12 XP</i></span></div>
    <div class="sp-modes"><span class="on">Review</span><span>Quiz</span><span>Free recall</span><span>Practice</span><span>Focus</span><span>Mixed</span><span>Exam</span></div>
    <section class="sp-card ink"><div class="sp-ch"><h3>Deck health</h3><span class="sp-tag gold">78% MATURE</span></div><div class="sp-bar"><i style="width:78%;background:var(--gold)"></i></div><p class="sp-hint">Progress by review records, never time spent. 5 leech cards.</p></section>
  </div>${phoneNav('study')}${hubLayer({ slot: 'notes' })}</article>`;

const mobileProjects = `<article class="sp-phone" aria-label="Mobile Projects proposal">
  <div class="p-bg" style="background-image:url('../../assets/backgrounds/bg-projects-blueprint.png')" aria-hidden="true"></div><span class="p-veil" aria-hidden="true"></span>
  <div class="p-content">
    <div class="sp-head">${titleSticker('projects')}<span class="sp-meta">SPRINT 14 · 4 LIVE</span></div>
    <div class="sp-ptabs"><span>Overview</span><span>Notes</span><span class="on">Issues</span><span>Roadmap</span></div>
    <div class="sp-lenses"><span class="on">Board</span><span>Backlog</span><span>Roadmap</span><span>Ticket</span></div>
    <section class="sp-card ink">
      <div class="sp-ch"><h3>In progress</h3><span class="sp-tag red">WIP 2 / 3</span></div>
      <article class="sp-ticket"><div class="sp-tk-top"><span class="mono">SPK-14</span><span class="hazard">BLOCKED</span></div><b>P5 asset system</b><div class="sp-tk-meta"><span class="prio">L</span><span class="sp-tag paper">DESIGN</span><span class="sp-tag paper">MOBILE</span><i>JAN 04</i></div></article>
      <article class="sp-ticket"><div class="sp-tk-top"><span class="mono">SPK-12</span><span class="sp-tag gold">READY</span></div><b>FSRS tuning</b><div class="sp-tk-meta"><span class="prio">M</span><span class="sp-tag paper">STUDY</span><i>JAN 02</i></div></article>
    </section>
    <section class="sp-card">
      <div class="sp-ch"><h3>Review</h3><span class="sp-tag">WIP 2 / 3</span></div>
      <article class="sp-ticket paper"><div class="sp-tk-top"><span class="mono">SPK-11</span><span class="sp-tag">IN REVIEW</span></div><b>Bottom nav spec</b><div class="sp-tk-meta"><span class="prio">S</span><span class="sp-tag paper">MOBILE</span><i>DEC 31</i></div></article>
      <article class="sp-ticket paper"><div class="sp-tk-top"><span class="mono">SPK-16</span><span class="sp-tag">IN REVIEW</span></div><b>Study modes</b><div class="sp-tk-meta"><span class="prio">M</span><span class="sp-tag paper">STUDY</span><i>JAN 05</i></div></article>
    </section>
  </div>
  ${phoneNav('projects')}${hubLayer({ slot: 'projects' })}</article>`;

const BASE = `
*,*::before,*::after{box-sizing:border-box}
[hidden]{display:none!important}
:root{--ink:#0a0a0a;--paper:#f5f1e8;--white:#fff;--red:#e60012;--red-deep:#b00010;--cyan:#35ddf0;--gold:#ffd23f;--meta-paper:#5a5752;--meta-ink:#b8b4ab;--display:Impact,"Haettenschweiler","Arial Narrow Bold","Arial Black",sans-serif;--serif:Georgia,"Times New Roman",serif;--body:system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;--mono:"Courier New",ui-monospace,SFMono-Regular,Menlo,monospace}
html,body{margin:0;padding:0}
body{background:var(--ink);color:var(--paper);font-family:var(--body);font-size:15px;line-height:1.5}
:focus-visible{outline:3px solid var(--cyan);outline-offset:2px;box-shadow:0 0 0 2px var(--ink)}
.wrap{width:1440px;margin:0 auto;padding:24px 40px 40px;position:relative}
.head{display:flex;gap:20px;align-items:flex-start;border-bottom:2px solid var(--red);padding-bottom:16px}
.letter{flex:0 0 auto;width:78px;height:78px;display:grid;place-items:center;background:var(--red);color:var(--white);border:3px solid var(--paper);box-shadow:5px 5px 0 var(--paper);font-family:var(--display);font-size:50px;line-height:1;transform:rotate(-4deg) skewX(-6deg)}
.kicker{font-family:var(--mono);font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--meta-ink);margin:0 0 7px}
.final-tag{display:inline-block;background:var(--red);color:var(--white);border:2px solid var(--ink);box-shadow:3px 3px 0 var(--paper);font-family:var(--display);font-size:14px;letter-spacing:.1em;text-transform:uppercase;padding:4px 10px;transform:rotate(-1.5deg);margin:0 0 8px}
.h1{font-family:var(--display);font-size:58px;line-height:.92;margin:0;text-transform:uppercase;letter-spacing:.02em;color:var(--white)}
.h1 em{font-family:var(--serif);font-style:italic;color:var(--gold);text-transform:none;font-size:.86em}
.intro{max-width:840px;margin:10px 0 0;color:var(--meta-ink);font-size:15px}
.intro b{color:var(--white)}
.note{flex:0 0 330px;margin-left:auto;background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:5px 5px 0 var(--red);padding:12px 14px;transform:rotate(1.2deg)}
.note b{display:block;font-family:var(--display);font-size:14px;letter-spacing:.09em;text-transform:uppercase;color:var(--red-deep);margin-bottom:3px}
.note p{margin:0;font-size:13px;line-height:1.45}
.moves{list-style:none;display:flex;flex-wrap:wrap;gap:8px;margin:16px 0 0;padding:0}
.moves li{background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:3px 3px 0 var(--red);padding:6px 11px;font-family:var(--display);font-size:13px;letter-spacing:.06em;text-transform:uppercase}
.moves li:nth-child(2n){transform:rotate(-1.2deg)}
.moves li:nth-child(2n+1){transform:rotate(1deg)}
.foot{margin-top:18px;border-top:2px solid var(--red);padding-top:10px;display:flex;justify-content:space-between;gap:14px;flex-wrap:wrap;font-family:var(--mono);font-size:11px;letter-spacing:.05em;color:var(--meta-ink);text-transform:uppercase}
h2.sec{font-family:var(--display);font-size:27px;letter-spacing:.05em;text-transform:uppercase;margin:28px 0 6px;display:flex;align-items:center;gap:12px}
h2.sec::after{content:"";flex:1;height:2px;background:var(--red);transform:skewX(-24deg)}
.lede{margin:0 0 12px;color:var(--meta-ink);font-size:13.5px;max-width:1100px}
.mono{font-family:var(--mono);font-size:11px;letter-spacing:.04em;text-transform:uppercase}
`;

const CSS = `
.bubble-plate{position:relative;display:inline-flex;align-items:center;gap:10px;background:var(--ink);border:3px solid var(--paper);box-shadow:0 0 0 3px var(--ink),6px 6px 0 var(--red);padding:8px 14px 10px 12px;transform:rotate(-1.5deg)}
.bubble-plate::after{content:"";position:absolute;left:28px;bottom:-16px;width:0;height:0;border-left:18px solid transparent;border-right:8px solid var(--paper);border-top:16px solid var(--paper);transform:skewX(-20deg)}
.st-title svg{display:block;height:46px;width:auto}
.sv-tag{font-family:var(--mono);font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;padding:3px 8px;background:var(--paper);color:var(--ink);transform:rotate(2deg)}
.sv-tag.gold{background:var(--gold);color:var(--ink)}

/* ===== STUDY STAGE ===== */
.sv-stage{position:relative;width:1360px;height:780px;margin:16px auto 0;border:2px solid var(--paper);overflow:hidden;background:#0a0a0a;box-shadow:8px 8px 0 var(--red)}
.sv-bg,.pj-bg{position:absolute;inset:0;background-size:cover;background-position:center}
.sv-veil{position:absolute;inset:0;background:linear-gradient(90deg,rgba(10,10,10,.94) 0%,rgba(10,10,10,.86) 42%,rgba(10,10,10,.62) 100%)}
.sv-inner{position:relative;z-index:2;height:100%;display:grid;grid-template-columns:404px 1fr;gap:22px;padding:18px 22px 16px}
.sv-left{display:flex;flex-direction:column;gap:12px;min-width:0}
.sv-hero{display:flex;align-items:flex-start;justify-content:space-between;gap:10px}
.sv-due{background:var(--ink);border:2px solid var(--paper);box-shadow:5px 5px 0 var(--red);padding:7px 10px;display:flex;align-items:center;gap:9px;transform:rotate(1.4deg);position:relative}
.sv-due::before{content:"";position:absolute;left:14px;top:-12px;width:44px;height:16px;background:var(--gold);border:2px solid var(--ink);transform:rotate(-4deg)}
.sv-num{display:flex;align-items:center}
.sv-num svg{height:66px;width:auto}
.sv-due-lbl{display:flex;flex-direction:column;gap:2px;max-width:122px}
.sv-due-lbl b{font-family:var(--display);font-size:15px;letter-spacing:.04em;text-transform:uppercase;line-height:1;color:var(--gold)}
.sv-due-lbl .mono{font-size:8.5px;color:var(--meta-ink);line-height:1.3}
.sv-menu-wrap{display:flex;flex-direction:column;gap:6px}
.sv-menu-h{display:flex;align-items:baseline;justify-content:space-between;gap:8px}
.sv-menu-h b{font-family:var(--display);font-size:20px;letter-spacing:.05em;text-transform:uppercase;color:var(--white);line-height:1}
.sv-menu-h .mono{font-size:9px;color:var(--meta-ink)}
.sv-menu{display:flex;flex-direction:column;gap:7px}
.sv-mode{display:flex;align-items:center;gap:9px;min-height:46px;padding:5px 10px 5px 6px;background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:4px 4px 0 var(--ink);cursor:pointer;text-align:left;transform:rotate(-.7deg) skewX(-5deg);position:relative;transition:transform 120ms ease,background-color 120ms ease}
.sv-mode:nth-child(2n){transform:rotate(.6deg) skewX(-5deg);margin-left:12px}
.sv-mode:hover{background:var(--white);transform:rotate(0deg) skewX(-5deg) translateX(4px)}
.sv-mode svg{width:30px;height:30px;padding:6px;box-sizing:border-box;background:var(--red);color:var(--white);border:2px solid var(--ink);flex:0 0 auto;transform:skewX(5deg)}
.sv-mode-txt{display:flex;flex-direction:column;gap:1px;transform:skewX(5deg);min-width:0}
.sv-mode-txt b{font-family:var(--display);font-size:19px;letter-spacing:.04em;text-transform:uppercase;line-height:1;font-weight:400}
.sv-mode-txt em{font-family:var(--mono);font-size:8.5px;font-style:normal;letter-spacing:.05em;text-transform:uppercase;opacity:.8}
.sv-mode.is-active{background:var(--red);color:var(--white);box-shadow:0 0 0 3px var(--cyan),5px 5px 0 var(--gold);transform:rotate(0deg) skewX(-5deg) translateX(6px);z-index:2}
.sv-mode.is-active svg{background:var(--ink);color:var(--gold);border-color:var(--paper)}
.sv-mode.is-active em{color:var(--white);opacity:1}
.sv-health{margin-top:auto;display:flex;align-items:baseline;gap:10px;background:var(--ink);border:2px solid var(--paper);box-shadow:4px 4px 0 var(--red);padding:8px 11px;transform:rotate(-.5deg)}
.sv-health .gold{font-family:var(--mono);font-size:9px;letter-spacing:.1em;color:var(--gold);font-weight:700}
.sv-health b{font-family:var(--display);font-size:18px;letter-spacing:.04em;text-transform:uppercase;line-height:1}
.sv-health .mono{margin-left:auto;font-size:9px;color:var(--meta-ink)}
.sv-right{display:flex;flex-direction:column;gap:11px;min-width:0}
.sv-banner{display:flex;align-items:center;gap:10px;align-self:flex-start;background:var(--ink);color:var(--white);border:3px solid var(--paper);box-shadow:0 0 0 3px var(--ink),5px 5px 0 var(--gold);padding:6px 14px 6px 10px;transform:rotate(-1deg)}
.sv-banner .spark{width:24px;height:24px;color:var(--gold);flex:0 0 auto}
.sv-banner h2{margin:0;font-family:var(--display);font-size:28px;letter-spacing:.04em;text-transform:uppercase;line-height:1}
.sv-pill{font-family:var(--display);font-size:16px;letter-spacing:.05em;text-transform:uppercase;background:var(--red);color:var(--white);padding:4px 9px 3px;border:2px solid var(--ink);transform:rotate(2deg)}
.sv-preview{background:var(--paper);color:var(--ink);border:3px solid var(--ink);box-shadow:8px 8px 0 var(--red);padding:12px 14px 13px;position:relative;transform:rotate(.3deg)}
.sv-brief{display:flex;align-items:baseline;justify-content:space-between;gap:12px;border-bottom:2px dashed rgba(90,87,82,.45);padding-bottom:8px;margin-bottom:10px}
.sv-brief p{margin:0;font-size:13px;line-height:1.4;max-width:620px}
.sv-brief p b{font-family:var(--serif);font-style:italic;font-size:15px}
.sv-method-tag{font-family:var(--mono);font-size:9px;font-weight:700;letter-spacing:.08em;color:var(--white);background:var(--ink);padding:3px 7px;white-space:nowrap;transform:rotate(1.5deg)}
.sv-card{background:var(--ink);color:var(--paper);border:2px solid var(--ink);box-shadow:5px 5px 0 var(--gold);padding:11px 13px 11px;position:relative}
.sv-card-top{display:flex;align-items:center;gap:10px;justify-content:space-between;flex-wrap:wrap}
.sv-qmeta{font-family:var(--mono);font-size:9.5px;letter-spacing:.09em;text-transform:uppercase;color:var(--gold)}
.sv-src-chip{display:inline-flex;align-items:center;gap:5px;font-family:var(--mono);font-size:9px;letter-spacing:.04em;text-transform:uppercase;background:var(--paper);color:var(--ink);border:1.5px solid var(--ink);padding:2px 6px;transform:rotate(-1deg)}
.sv-src-chip svg{width:12px;height:12px}
.sv-q{margin:9px 0 0;font-family:var(--display);font-size:31px;line-height:1.04;letter-spacing:.02em;text-transform:uppercase;max-width:780px}
.sv-answer{margin-top:9px;background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:4px 4px 0 var(--gold);padding:8px 10px;font-size:13.5px;line-height:1.45}
.sv-answer p{margin:0}
.sv-card-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:11px;flex-wrap:wrap}
.sv-card-foot .m-btn{min-height:44px;font-size:13px}
.sv-draft{display:inline-flex;align-items:center;gap:7px;border:2px solid var(--red);color:var(--paper);padding:4px 8px 4px 4px;transform:rotate(1.5deg)}
.sv-draft svg{width:50px;height:28px;color:var(--red)}
.sv-draft span{font-family:var(--mono);font-size:8.5px;letter-spacing:.05em;text-transform:uppercase;line-height:1.3}
.sv-draft b{color:var(--gold)}
.sv-ratings{list-style:none;margin:11px 0 0;padding:0;display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
.rt{display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:46px;border:2px solid var(--ink);transform:skewX(-6deg);padding:3px 4px}
.rt b{font-family:var(--display);font-size:19px;letter-spacing:.04em;text-transform:uppercase;line-height:1;transform:skewX(6deg);font-weight:400}
.rt span{font-family:var(--mono);font-size:9px;letter-spacing:.03em;margin-top:2px;transform:skewX(6deg);white-space:nowrap}
.rt.r1{background:var(--red-deep);color:var(--white)}
.rt.r2{background:var(--red);color:var(--white)}
.rt.r3{background:var(--gold);color:var(--ink)}
.rt.r4{background:var(--cyan);color:var(--ink)}
.sv-legend{margin:9px 0 0;font-size:12px;line-height:1.4;color:var(--meta-paper)}
.sv-bottom{display:grid;grid-template-columns:1.15fr 1fr;gap:12px;margin-top:auto}
.sv-ink{background:rgba(10,10,10,.92);border:2px solid var(--paper);box-shadow:4px 4px 0 var(--gold);padding:9px 11px}
.sv-ink > b{display:block;font-family:var(--display);font-size:16px;letter-spacing:.05em;text-transform:uppercase;color:var(--gold);line-height:1;margin-bottom:6px}
.sv-bars{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:5px}
.sv-bars li{display:flex;align-items:center;gap:8px;font-family:var(--mono);font-size:9px;letter-spacing:.05em;text-transform:uppercase}
.sv-bars span{min-width:64px}
.sv-bars i{flex:1;height:10px;border:1.5px solid var(--paper);padding:1px;display:block}
.sv-bars u{display:block;height:100%;background:var(--gold);text-decoration:none}
.sv-ink small{display:block;margin-top:6px;font-size:10px;color:var(--meta-ink);line-height:1.35}
.sv-note{background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:4px 4px 0 var(--red);padding:9px 11px;transform:rotate(-.4deg)}
.sv-note > b{display:block;font-family:var(--display);font-size:16px;letter-spacing:.05em;text-transform:uppercase;color:var(--red-deep);line-height:1;margin-bottom:5px}
.sv-note ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px;font-size:12px}
.sv-note li{display:flex;justify-content:space-between;gap:8px;border-bottom:1px dashed rgba(90,87,82,.4);padding-bottom:3px}
.sv-note .mono{font-size:8.5px;color:var(--meta-paper);white-space:nowrap}

/* ===== PROJECTS STAGE ===== */
.pj-stage{position:relative;width:1360px;height:790px;margin:16px auto 0;border:2px solid var(--paper);overflow:hidden;background:#0a0a0a;box-shadow:8px 8px 0 var(--red)}
.pj-veil{position:absolute;inset:0;background:linear-gradient(180deg,rgba(10,10,10,.72) 0%,rgba(10,10,10,.86) 55%,rgba(10,10,10,.94) 100%)}
.pj-inner{position:relative;z-index:2;height:100%;display:flex;flex-direction:column;gap:9px;padding:15px 20px 14px}
.pj-hero{display:flex;align-items:center;gap:14px}
.pj-sticky{background:var(--gold);color:var(--ink);border:2px solid var(--ink);box-shadow:4px 4px 0 var(--ink);font-family:var(--mono);font-size:10px;letter-spacing:.04em;line-height:1.45;padding:7px 10px;transform:rotate(2deg)}
.pj-sticky b{font-family:var(--display);font-size:15px;letter-spacing:.04em;text-transform:uppercase}
.pj-arrow{width:34px;height:26px;color:var(--gold);transform:rotate(-8deg)}
.pj-arrow svg{width:100%;height:100%}
.pj-new{margin-left:auto;min-height:44px;font-size:14px}
.pj-new svg{width:18px;height:18px}
.pj-proj-tabs{display:flex;gap:7px;flex-wrap:wrap}
.pj-ptab{font-family:var(--display);font-size:16px;letter-spacing:.05em;text-transform:uppercase;background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:3px 3px 0 var(--ink);padding:6px 13px 5px;transform:rotate(-1deg);cursor:default}
.pj-ptab:nth-child(2n){transform:rotate(.8deg)}
.pj-ptab.on{background:var(--red);color:var(--white);box-shadow:0 0 0 3px var(--cyan),4px 4px 0 var(--gold);transform:rotate(0deg)}
.pj-lens-row{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
.pj-lens-label{font-family:var(--mono);font-size:9px;letter-spacing:.1em;color:var(--meta-ink);margin-right:2px}
.pj-lens{display:inline-flex;align-items:center;justify-content:center;font-family:var(--mono);font-size:10.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;min-height:44px;min-width:44px;padding:8px 12px;background:var(--ink);color:var(--paper);border:2px solid var(--paper);cursor:pointer;transform:skewX(-6deg)}
.pj-lens:hover{background:var(--paper);color:var(--ink)}
.pj-lens.is-active{background:var(--red);color:var(--white);border-color:var(--ink);box-shadow:3px 3px 0 var(--paper);transform:skewX(-6deg) rotate(-1deg)}
.pj-lens:focus-visible{outline:3px solid var(--cyan);outline-offset:3px}
.pj-lens-hint{margin-left:auto;font-size:8.5px;color:var(--meta-ink)}
.pj-views{flex:1;min-height:0;position:relative}
.pj-panel{position:absolute;inset:0;overflow:hidden}
.pj-board{display:grid;grid-template-columns:repeat(5,1fr);gap:10px;height:100%}
.pj-col{background:rgba(10,10,10,.9);border:2px solid var(--paper);box-shadow:4px 4px 0 var(--red-deep);padding:9px 9px 8px;display:flex;flex-direction:column;gap:8px;min-width:0}
.pj-col:nth-child(2n){transform:rotate(.4deg)}
.pj-col:nth-child(3){box-shadow:4px 4px 0 var(--gold);transform:rotate(-.4deg)}
.pj-col-h{display:flex;align-items:center;justify-content:space-between;gap:6px;border-bottom:2px solid var(--paper);padding-bottom:6px}
.pj-col-h h3{margin:0;font-family:var(--display);font-size:19px;letter-spacing:.04em;text-transform:uppercase;line-height:1;color:var(--white)}
.pj-wip{font-family:var(--mono);font-size:9px;letter-spacing:.04em;background:var(--ink);border:1.5px solid var(--meta-ink);color:var(--paper);padding:2px 5px;white-space:nowrap}
.pj-wip.hot{background:var(--red);border-color:var(--ink);color:var(--white)}
.pj-card{display:flex;flex-direction:column;gap:4px;background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:4px 4px 0 var(--ink);padding:8px 9px;transform:rotate(-.5deg);position:relative;clip-path:polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 0 100%)}
.pj-card:nth-of-type(2n){transform:rotate(.5deg)}
.pj-card.selected{box-shadow:0 0 0 3px var(--cyan),5px 5px 0 var(--gold);background:var(--white);z-index:2}
.pj-card-top{display:flex;align-items:center;justify-content:space-between;gap:6px}
.pj-card-top .mono{font-size:9.5px;font-weight:700;color:var(--red-deep)}
.pj-card b{font-size:13.5px;line-height:1.2}
.pj-card-meta{display:flex;align-items:center;gap:5px;flex-wrap:wrap}
.pj-card-meta i{margin-left:auto;font-family:var(--mono);font-size:8.5px;font-style:normal;color:var(--meta-paper);white-space:nowrap}
.prio{display:inline-grid;place-items:center;width:21px;height:21px;background:var(--ink);color:var(--gold);font-family:var(--display);font-size:13px;line-height:1;flex:0 0 auto}
.pj-tag{font-family:var(--mono);font-size:8px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;background:var(--ink);color:var(--paper);padding:2px 5px;white-space:nowrap}
.hazard{font-family:var(--mono);font-size:8.5px;font-weight:700;letter-spacing:.05em;padding:2px 5px 2px 11px;color:var(--ink);background:var(--gold);background-image:repeating-linear-gradient(135deg,var(--red) 0 4px,var(--ink) 4px 8px);background-size:8px 100%;background-repeat:no-repeat;background-position:left;border:1.5px solid var(--ink);white-space:nowrap}
${ANIM_CSS}
.pj-wip-note{margin:auto 0 0;background:var(--red);color:var(--white);border:2px solid var(--ink);padding:5px 6px;font-family:var(--mono);font-size:8px;letter-spacing:.03em;line-height:1.4;transform:rotate(-.6deg)}
/* backlog list */
.pj-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:7px}
.pj-row{display:flex;align-items:center;gap:12px;background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:4px 4px 0 var(--ink);padding:8px 12px;transform:rotate(-.3deg);font-size:13.5px}
.pj-row:nth-child(2n){transform:rotate(.3deg);margin-left:10px}
.pj-row.selected{background:var(--white);box-shadow:0 0 0 3px var(--cyan),5px 5px 0 var(--gold)}
.pj-row .mono{min-width:58px;font-weight:700;color:var(--red-deep);font-size:10px}
.pj-row b{flex:1;line-height:1.2}
.pj-row i{margin-left:auto;font-family:var(--mono);font-size:9px;font-style:normal;color:var(--meta-paper);white-space:nowrap}
.pj-footnote{margin:12px 0 0;font-size:12px;color:var(--meta-ink)}
/* roadmap */
.pj-miles{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}
.pj-mile{background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:5px 5px 0 var(--ink);padding:12px 14px;transform:rotate(-.6deg)}
.pj-mile:nth-child(2){transform:rotate(.7deg);box-shadow:5px 5px 0 var(--red-deep)}
.pj-mile:nth-child(3){transform:rotate(-.3deg);box-shadow:5px 5px 0 var(--meta-paper)}
.pj-mile.on{box-shadow:5px 5px 0 var(--red)}
.pj-mile .mono{font-size:9px;letter-spacing:.08em;color:var(--meta-paper)}
.pj-mile h3{margin:5px 0 9px;font-family:var(--display);font-size:23px;letter-spacing:.04em;text-transform:uppercase;line-height:1.02;color:var(--red-deep)}
.pj-mile .bar{height:14px;border:2px solid var(--ink);padding:1px;background:rgba(10,10,10,.1);display:block}
.pj-mile .bar i{display:block;height:100%;background:var(--red)}
.pj-mile p{margin:8px 0 0;font-size:12.5px;line-height:1.42;color:var(--meta-paper)}
.pj-mile p b{font-family:var(--display);font-size:17px;color:var(--ink);letter-spacing:.04em}
/* ticket detail */
.pj-ticket{display:grid;grid-template-columns:1fr 340px;gap:14px;height:100%}
.pj-ticket-main{background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:6px 6px 0 var(--red);padding:12px 15px;transform:rotate(-.3deg)}
.pj-tk-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.pj-tk-head .mono{font-size:11px;font-weight:700;color:var(--red-deep)}
.pj-status{font-family:var(--mono);font-size:9px;font-weight:700;letter-spacing:.06em;background:var(--ink);color:var(--gold);padding:3px 7px}
.pj-ticket-main h3{margin:9px 0 4px;font-family:var(--display);font-size:36px;letter-spacing:.03em;text-transform:uppercase;line-height:.95}
.pj-tk-note{margin:0;font-size:13px;color:var(--meta-paper)}
.pj-tk-link{display:flex;align-items:center;gap:10px;margin:12px 0 10px;background:var(--ink);color:var(--paper);border:2px solid var(--ink);box-shadow:4px 4px 0 var(--gold);padding:9px 11px;transform:rotate(-.4deg)}
.pj-tk-link svg{width:20px;height:20px;flex:0 0 auto;color:var(--gold)}
.pj-tk-link span{flex:1;display:flex;flex-direction:column;gap:2px}
.pj-tk-link b{font-size:13.5px}
.pj-tk-link em{font-family:var(--mono);font-size:9px;font-style:normal;color:var(--meta-ink)}
.pj-rels{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;font-size:13px}
.pj-rels li{border-left:4px solid var(--red);padding-left:9px}
.pj-rels b{font-family:var(--mono);font-size:9px;letter-spacing:.07em;text-transform:uppercase;color:var(--meta-paper);display:block}
.pj-ticket-side{background:rgba(10,10,10,.93);border:2px solid var(--paper);box-shadow:5px 5px 0 var(--gold);padding:11px 13px;display:flex;flex-direction:column;gap:9px}
.pj-ticket-side h4{margin:0;font-family:var(--display);font-size:19px;letter-spacing:.05em;text-transform:uppercase;color:var(--gold);line-height:1}
.pj-kv{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:5px;font-size:12px}
.pj-kv li{display:flex;justify-content:space-between;gap:8px;border-bottom:1px dashed rgba(245,241,232,.25);padding-bottom:4px}
.pj-kv span{font-family:var(--mono);font-size:9px;color:var(--meta-ink);text-transform:uppercase}
.pj-publish{background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:3px 3px 0 var(--red);padding:8px 10px}
.pj-publish > b{display:block;font-family:var(--display);font-size:16px;letter-spacing:.05em;text-transform:uppercase;line-height:1}
.pj-publish span{display:block;font-size:11.5px;line-height:1.4;margin:3px 0 6px;color:var(--meta-paper)}
.pj-publish .btn-row{margin-top:4px}
.pj-publish .m-btn{min-height:40px;font-size:12px}
.pj-activity{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px;font-size:11.5px;color:var(--meta-ink)}
.pj-activity b{color:var(--paper)}
.pj-activity .mono{font-size:8.5px;margin-left:6px}
.pj-footnote{color:var(--meta-ink)}

/* ===== MOBILE PHONES ===== */
.mobile-zone{display:grid;grid-template-columns:390px 390px 1fr;gap:30px;align-items:start;margin-top:10px}
.sp-phone{position:relative;width:390px;height:844px;border:2px solid var(--paper);border-radius:26px;overflow:hidden;background:#0a0a0a;box-shadow:8px 8px 0 var(--red)}
.sp-phone:nth-child(2){box-shadow:8px 8px 0 var(--gold)}
.sp-phone .p-bg{position:absolute;inset:0;background-size:cover;background-position:center;z-index:0}
.sp-phone .p-veil{position:absolute;inset:0;z-index:1;background:linear-gradient(180deg,rgba(10,10,10,.56),rgba(10,10,10,.82) 46%,rgba(10,10,10,.94))}
.sp-phone .p-content{position:absolute;inset:0;z-index:2;padding:14px 14px 130px;display:flex;flex-direction:column;gap:9px;overflow:hidden}
.sp-head{display:flex;align-items:center;gap:10px;min-height:52px;flex:0 0 auto}
.sp-head .st-title{display:block;filter:drop-shadow(4px 4px 0 var(--ink));transform:rotate(-2deg)}
.sp-head .st-title svg{display:block;height:50px;width:auto}
.sp-meta{margin-left:auto;font-family:var(--mono);font-size:9px;letter-spacing:.07em;color:var(--paper);background:var(--ink);border:1.5px solid var(--paper);padding:3px 6px;transform:rotate(1.5deg);white-space:nowrap}
.sp-card{background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:5px 5px 0 var(--red);padding:10px 11px;flex:0 0 auto}
.sp-card.ink{background:rgba(10,10,10,.94);color:var(--paper);border-color:var(--paper);box-shadow:5px 5px 0 var(--gold)}
.sp-card.q{transform:rotate(-.5deg)}
.sp-ch{display:flex;align-items:center;justify-content:space-between;gap:8px;border-bottom:2px solid currentColor;padding-bottom:6px;margin-bottom:7px}
.sp-ch h3{margin:0;font-family:var(--display);font-size:19px;letter-spacing:.05em;text-transform:uppercase;line-height:1;color:var(--red-deep)}
.sp-card.ink .sp-ch h3{color:var(--gold)}
.sp-tag{font-family:var(--mono);font-size:8.5px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;background:var(--ink);color:var(--paper);padding:2px 6px;white-space:nowrap}
.sp-tag.red{background:var(--red);color:var(--white)}
.sp-tag.gold{background:var(--gold);color:var(--ink)}
.sp-tag.paper{background:var(--paper);color:var(--ink);border:1.5px solid var(--ink)}
.sp-q{margin:0;font-family:var(--display);font-size:24px;line-height:1.07;letter-spacing:.02em;text-transform:uppercase}
.sp-src{display:flex;align-items:center;gap:5px;margin:7px 0 0;font-family:var(--mono);font-size:8.5px;letter-spacing:.04em;text-transform:uppercase;color:var(--meta-paper)}
.sp-src svg{width:13px;height:13px}
.sp-answer{margin-top:8px;background:var(--white);border:2px solid var(--ink);box-shadow:3px 3px 0 var(--gold);padding:7px 9px;font-size:12.5px;line-height:1.4}
.sp-answer p{margin:0}
.sp-btn-row{display:flex;gap:8px;margin-top:9px}
.sp-btn-row .m-btn{min-height:44px;font-size:13px}
.sp-rates{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;flex:0 0 auto}
.sp-rate{display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:50px;border:2px solid var(--ink);transform:skewX(-6deg);padding:3px 2px}
.sp-rate b{font-family:var(--display);font-size:14px;letter-spacing:.03em;text-transform:uppercase;line-height:1;transform:skewX(6deg);font-weight:400}
.sp-rate i{font-family:var(--mono);font-size:7px;font-style:normal;margin-top:3px;transform:skewX(6deg);white-space:nowrap}
.sp-rate.r1{background:var(--red-deep);color:var(--white)}
.sp-rate.r2{background:var(--red);color:var(--white)}
.sp-rate.r3{background:var(--gold);color:var(--ink)}
.sp-rate.r4{background:var(--cyan);color:var(--ink)}
.sp-modes{display:grid;grid-template-columns:repeat(4,1fr);gap:5px;flex:0 0 auto}
.sp-modes span{font-family:var(--display);font-size:11px;letter-spacing:.03em;text-transform:uppercase;text-align:center;background:var(--paper);border:2px solid var(--ink);box-shadow:2px 2px 0 var(--ink);padding:5px 2px 4px;white-space:nowrap;color:var(--ink)}
.sp-modes .on{background:var(--red);color:var(--white);box-shadow:2px 2px 0 var(--gold);transform:rotate(-2deg)}
.sp-bar{height:12px;border:2px solid var(--paper);padding:1px;display:block}
.sp-bar i{display:block;height:100%;background:var(--gold)}
.sp-hint{margin:6px 0 0;font-size:11px;line-height:1.4;color:var(--meta-ink)}
/* projects phone */
.sp-ptabs{display:flex;gap:5px;flex:0 0 auto}
.sp-ptabs span{flex:1;text-align:center;font-family:var(--display);font-size:12px;letter-spacing:.04em;text-transform:uppercase;background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:2px 2px 0 var(--ink);padding:7px 3px 5px;transform:rotate(-1deg)}
.sp-ptabs .on{background:var(--ink);color:var(--gold);border-color:var(--paper);box-shadow:2px 2px 0 var(--red);transform:rotate(.6deg)}
.sp-lenses{display:flex;gap:5px;flex:0 0 auto}
.sp-lenses span{font-family:var(--mono);font-size:9px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;padding:4px 7px;border:2px solid var(--paper);color:var(--paper);background:rgba(10,10,10,.7)}
.sp-lenses .on{background:var(--red);border-color:var(--ink);color:var(--white);box-shadow:2px 2px 0 var(--paper);transform:rotate(-2deg)}
.sp-ticket{background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:3px 3px 0 var(--red-deep);padding:7px 9px;display:flex;flex-direction:column;gap:4px;margin-top:7px;transform:rotate(-.5deg)}
.sp-ticket.paper{box-shadow:3px 3px 0 var(--ink)}
.sp-tk-top{display:flex;align-items:center;justify-content:space-between;gap:6px}
.sp-tk-top .mono{font-size:9px;font-weight:700;color:var(--red-deep)}
.sp-ticket b{font-size:13.5px;line-height:1.2}
.sp-tk-meta{display:flex;align-items:center;gap:5px;flex-wrap:wrap}
.sp-tk-meta i{margin-left:auto;font-family:var(--mono);font-size:8.5px;font-style:normal;color:var(--meta-paper)}
.sp-ticket .prio{display:inline-grid;place-items:center;width:20px;height:20px;background:var(--ink);color:var(--gold);font-family:var(--display);font-size:12px}
.sp-phone .hazard{font-family:var(--mono);font-size:8px;font-weight:700;padding:2px 4px 2px 9px;color:var(--ink);background:var(--gold);background-image:repeating-linear-gradient(135deg,var(--red) 0 3px,var(--ink) 3px 6px);background-size:6px 100%;background-repeat:no-repeat;background-position:left;border:1.5px solid var(--ink)}
/* locked Mementos nav */
.sp-phone .m-nav{position:absolute;left:0;right:0;bottom:0;z-index:12}
.sp-phone .hub-layer{position:absolute;inset:0;z-index:8}
.sp-phone .hub-scrim{position:absolute;inset:0;z-index:1;background:rgba(8,8,8,.8);backdrop-filter:blur(2px) saturate(.55);-webkit-backdrop-filter:blur(2px) saturate(.55);cursor:pointer}
.sp-phone .hub-menu{position:absolute;left:12px;right:12px;bottom:120px;z-index:2;display:grid;grid-template-columns:repeat(3,1fr);gap:9px 8px}
.sp-phone .hub-plate{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-height:64px;padding:8px 4px 7px;background:var(--paper);color:var(--ink);border:2px solid var(--ink);clip-path:polygon(0 0,calc(100% - 10px) 0,100% 10px,100% 100%,10px 100%,0 calc(100% - 10px));box-shadow:4px 4px 0 var(--ink);font-family:var(--display);font-size:14px;letter-spacing:.04em;line-height:1;text-transform:uppercase;cursor:pointer;text-decoration:none;text-align:center;transform:rotate(-.7deg)}
.sp-phone .hub-plate[hidden]{display:none!important}
.sp-phone .hub-plate:nth-child(3n+2){transform:rotate(.7deg)}
.sp-phone .hub-plate svg{width:22px;height:22px;flex:0 0 auto}
.sp-phone .hub-plate.red{background:var(--red);color:var(--white);box-shadow:4px 4px 0 var(--gold)}
.sp-phone .hub-plate:focus-visible{outline:3px solid var(--cyan);outline-offset:3px;box-shadow:0 0 0 5px var(--ink)}
/* right column rules */
.sp-side{display:flex;flex-direction:column;gap:12px;min-width:0}
.rule{background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:5px 5px 0 var(--red);padding:12px 14px}
.rule:nth-child(2){box-shadow:5px 5px 0 var(--cyan)}
.rule:nth-child(3){box-shadow:5px 5px 0 var(--gold)}
.rule h3{margin:0 0 5px;font-family:var(--display);font-size:16px;letter-spacing:.05em;text-transform:uppercase;color:var(--red-deep)}
.rule ul{margin:0;padding-left:17px;font-size:12.5px;line-height:1.45}
.rule li{margin-bottom:3px}
@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}
`;

const HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Mementos — Study & Projects v2</title>
<style>
${BASE}
${assetCss}
${CSS}
</style>
</head>
<body>
<main class="wrap">
  <header class="head">
    <div class="letter" aria-hidden="true">S</div>
    <div>
      <p class="kicker">Mementos · Final proposal v2 · Study &amp; Projects · 2026-12-31</p>
      <span class="final-tag">Final v2 proposal · study + projects</span>
      <h1 class="h1">Study &amp; Projects, <em>structured like a game</em></h1>
      <p class="intro"><b>Methodology first, P5 energy in the chrome.</b> Study is built on <code>PRD.md</code> STUDY-01..06 — FSRS scheduling, seven session modes, active recall, practice testing, self-explanation and interleaving — with a command menu of all seven modes driving one session-preview block. Projects follows PROJ-01..04 and GH-03..05 — project tabs, issue lenses (Board, Backlog, Roadmap, Ticket), Kanban statuses with WIP counters and an independent Blocked flag.</p>
    </div>
    <aside class="note">
      <b>Try it</b>
      <p>Study: move focus across the seven mode plates (↑↓ or click) — the preview brief updates; press <kbd>Reveal answer</kbd> to toggle the answer. Projects: switch the Board / Backlog / Roadmap / Ticket lenses.</p>
    </aside>
  </header>
  <ul class="moves" aria-label="What this proposal changes">
    <li>7 study modes as command plates</li>
    <li>FSRS ratings with XP + intervals</li>
    <li>Reveal answer on the card</li>
    <li>Board · Backlog · Roadmap · Ticket lenses</li>
    <li>Kanban WIP + independent Blocked flag</li>
    <li>Linked note + publish guard</li>
  </ul>

  <h2 class="sec">Study · Review session (web)</h2>
  <p class="lede">Left: all seven modes stay visible with the focused one red + cyan outline + gold offset; bottom deck health. Right: one preview block — brief, source-linked flashcard with reveal, rating plates with interval + XP hints, and progress by topic from review records only.</p>
  ${studyStage}

  <h2 class="sec">Projects · Issues lens (web)</h2>
  <p class="lede">Agile structure without stiff chrome: tilted project tabs, lens switches, Kanban columns as ink slabs with paper cut-corner tickets, WIP counters in text and the Blocked flag as a hazard chip (never colour alone). Ticket lens keeps the body in the linked note and guards publishing.</p>
  ${projectsStage}

  <h2 class="sec">Mobile · Study &amp; Projects</h2>
  <div class="mobile-zone">
    ${mobileStudy}
    ${mobileProjects}
    <div class="sp-side">
      <div class="rule"><h3>Study · PRD grounding</h3><ul>
        <li><b>FSRS via ts-fsrs</b> — intervals 1d / 3d / 7d / 14d on the rating plates; review history stored apart from Markdown.</li>
        <li><b>7 modes</b> — Review, Quiz, Free recall, Practice, Focus, Mixed, Exam simulation; mobile shows all seven in a compact strip.</li>
        <li><b>XP from evidence</b> — Recall Again 0 / Hard 4 / Good 8 / Easy 12; Practice from completed sessions; never for time spent.</li>
        <li><b>Drafts</b> — agent-generated cards stay DRAFT until reviewed; source references stay linked (ch. 3 · p. 142).</li>
        <li><b>No FAB</b> in the session — distraction-free recall; the quick-note FAB belongs only to the mobile Notes page.</li>
      </ul></div>
      <div class="rule"><h3>Projects · agile grounding</h3><ul>
        <li><b>Statuses</b> Backlog → Ready → In Progress → Review → Done; <b>Blocked</b> is an independent hazard chip, not a column.</li>
        <li><b>WIP limits</b> shown as explicit text counters (WIP 2 / 3) with a warning note, never colour alone.</li>
        <li><b>Lenses</b> Board, Backlog, Roadmap, Ticket over the same issue set; project tabs Overview / Notes / Issues / Roadmap / Activity / Settings.</li>
        <li><b>Ticket body</b> lives in the linked note; publish previews public content only and warns about secrets/private paths.</li>
      </ul></div>
      <div class="rule"><h3>Creative but readable</h3><ul>
        <li>Speech-bubble plates, diagonal paper/ink slashes, ransom due numeral 12, hazard chips, rotated cards with real spacing.</li>
        <li>No text is covered: plates keep gaps; cards are level inside while chrome tilts.</li>
        <li>Mobile keeps the locked 80px nav with the floating red focus circle; the current hub destination (Projects here) takes the last navbar slot and Notes moves into the hub menu. The quick-note FAB lives only on the Notes page, so neither Study nor Projects shows one.</li>
      </ul></div>
    </div>
  </div>

  <footer class="foot">
    <span>design/mementos-p5/30-study-projects-v2.html · reworks Study &amp; Projects final views · PRD STUDY-01..06, PROJ-01..04</span>
    <span>Local assets only · no external URLs</span>
  </footer>
</main>
<script>
(function () {
  // Study mode tabs -> detail block
  var modes = {
    review: ['Review', 'FSRS due cards', 'Spaced retrieval, one card at a time.', 'Best for today’s 12 due reviews; intervals follow ts-fsrs.'],
    quiz: ['Quiz', 'Multiple choice', 'Practice testing with option plates A–D.', 'Best for exam warm-up and quick topic checks.'],
    free: ['Free recall', 'Blank page', 'Active recall + self-explanation — write what you remember.', 'Best before rereading; answer reveals only after you commit.'],
    practice: ['Practice', 'Worked examples', 'Stepwise problems with self-explanation prompts.', 'Best for procedures, math, code and exercises.'],
    focus: ['Focus', 'Single deck', 'One deck, no timers, no streak guilt.', 'Best for 10-minute calm sessions on one notebook.'],
    mixed: ['Mixed', 'Interleaving', 'Shuffles decks and topics to strengthen discrimination.', 'Best for a cumulative weekly review.'],
    exam: ['Exam sim', 'Timed · no feedback', 'Timed exam simulation; feedback only after submit.', 'Best for final readiness checks — never guilt-driven.']
  };
  var svTabs = Array.prototype.slice.call(document.querySelectorAll('[data-sv-mode]'));
  var svName = document.getElementById('svModeName');
  var svBrief = document.getElementById('svModeBrief');
  var svHint = document.getElementById('svModeHint');
  function svSelect(id, focus) {
    var m = modes[id];
    if (!m) return;
    svTabs.forEach(function (t) {
      var on = t.getAttribute('data-sv-mode') === id;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    });
    svName.textContent = m[0];
    svBrief.innerHTML = '<b>' + m[2] + '</b> <span>' + m[3] + '</span>';
    svHint.textContent = m[1];
  }
  svTabs.forEach(function (t, i) {
    t.addEventListener('click', function () { svSelect(t.getAttribute('data-sv-mode'), false); });
    t.addEventListener('keydown', function (ev) {
      var n = null;
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowRight') n = (i + 1) % svTabs.length;
      else if (ev.key === 'ArrowUp' || ev.key === 'ArrowLeft') n = (i - 1 + svTabs.length) % svTabs.length;
      else if (ev.key === 'Home') n = 0;
      else if (ev.key === 'End') n = svTabs.length - 1;
      if (n !== null) { ev.preventDefault(); svSelect(svTabs[n].getAttribute('data-sv-mode'), true); }
    });
  });
  // Reveal answer (desktop + mobile)
  [['svReveal', 'svAnswer'], ['spReveal', 'spAnswer']].forEach(function (pair) {
    var b = document.getElementById(pair[0]), a = document.getElementById(pair[1]);
    if (!b || !a) return;
    b.addEventListener('click', function () {
      var open = a.hidden;
      a.hidden = !open;
      b.setAttribute('aria-expanded', String(open));
      b.textContent = open ? 'Hide answer' : 'Reveal answer';
    });
  });
  // Project lenses
  var pjTabs = Array.prototype.slice.call(document.querySelectorAll('[data-pj-lens]'));
  var pjPanels = Array.prototype.slice.call(document.querySelectorAll('[data-pj-panel]'));
  function pjSelect(id, focus) {
    pjTabs.forEach(function (t) {
      var on = t.getAttribute('data-pj-lens') === id;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', String(on));
      if (on && focus) t.focus();
    });
    pjPanels.forEach(function (p) { p.hidden = p.getAttribute('data-pj-panel') !== id; });
  }
  pjTabs.forEach(function (t, i) {
    t.addEventListener('click', function () { pjSelect(t.getAttribute('data-pj-lens'), false); });
    t.addEventListener('keydown', function (ev) {
      var n = null;
      if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') n = (i + 1) % pjTabs.length;
      else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') n = (i - 1 + pjTabs.length) % pjTabs.length;
      if (n !== null) { ev.preventDefault(); pjSelect(pjTabs[n].getAttribute('data-pj-lens'), true); }
    });
  });
  // Mobile nav + dynamic hub slot (selected destination replaces the last navbar slot; Notes moves into the hub)
  var HUB_ORDER = { projects: 1, knowledge: 2, calendar: 3, profile: 4, capture: 5, workspace: 6 };
  document.querySelectorAll('.sp-phone').forEach(function (phone) {
    var nav = phone.querySelector('.m-nav');
    var layer = phone.querySelector('[data-hub]');
    if (!nav || !layer) return;
    var hubBtn = nav.querySelector('[data-nav-id="hub"]');
    var slotEl = nav.querySelector('[data-slot="last"]');
    if (!hubBtn || !slotEl) return;
    var plates = Array.prototype.slice.call(layer.querySelectorAll('[data-hub-plate]'));
    var plateByDest = {};
    plates.forEach(function (p) { plateByDest[p.getAttribute('data-dest')] = p; });
    var slotDest = nav.getAttribute('data-initial-slot') || 'notes';
    phone.dataset.slotDest = slotDest; phone.dataset.prevNav = slotDest;
    var bgEls = [phone.querySelector('.p-content')];
    function syncPlates() {
      plates.forEach(function (p) {
        var dest = p.getAttribute('data-dest');
        p.hidden = dest === slotDest;
        if (dest === 'notes') p.style.order = String(HUB_ORDER[slotDest] || 1);
      });
    }
    function setCurrent(el) {
      nav.querySelectorAll('[data-nav-id]').forEach(function (n) { n.removeAttribute('aria-current'); });
      if (el) el.setAttribute('aria-current', 'page');
    }
    function setOpen(open, refocus) {
      layer.hidden = !open;
      phone.classList.toggle('hub-open', open);
      hubBtn.setAttribute('aria-expanded', String(open));
      bgEls.forEach(function (el) { if (el) el.inert = open; });
      if (open) {
        var cur = nav.querySelector('[aria-current="page"]');
        if (cur && cur !== hubBtn) phone.dataset.prevNav = cur.getAttribute('data-nav-id');
        setCurrent(hubBtn);
        var first = plates.filter(function (p) { return !p.hidden; })[0];
        if (first) first.focus();
      } else {
        if (hubBtn.getAttribute('aria-current') === 'page') {
          var prev = phone.dataset.prevNav || slotDest;
          var t = nav.querySelector('[data-nav-id="' + prev + '"]');
          setCurrent(t || slotEl);
        }
        if (refocus) hubBtn.focus();
      }
    }
    function setSlot(dest) {
      if (!plateByDest[dest] || dest === slotDest) return true;
      var plate = plateByDest[dest];
      var svg = plate.querySelector('svg');
      var label = plate.querySelector('span').textContent;
      slotEl.innerHTML = (svg ? svg.outerHTML : '') + '<span class="m-nav__label">' + label + '</span>';
      slotEl.setAttribute('data-nav-id', dest);
      slotEl.setAttribute('href', '#' + dest);
      slotDest = dest; phone.dataset.slotDest = dest; phone.dataset.prevNav = dest;
      syncPlates();
      return true;
    }
    syncPlates();
    hubBtn.addEventListener('click', function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      setOpen(layer.hidden, !layer.hidden);
    });
    layer.querySelector('[data-hub-close]').addEventListener('click', function () { setOpen(false, true); });
    plates.forEach(function (p) {
      p.addEventListener('click', function (ev) {
        ev.preventDefault();
        var dest = p.getAttribute('data-dest');
        if (dest === 'capture') { setOpen(false, false); var c = nav.querySelector('[aria-current="page"]') || slotEl; if (c) c.focus(); return; }
        setSlot(dest); setOpen(false, false); setCurrent(slotEl); slotEl.focus();
      });
    });
    nav.addEventListener('click', function (ev) {
      var item = ev.target.closest('[data-nav-id]');
      if (!item || !nav.contains(item) || item === hubBtn) return;
      if (item.tagName === 'A') ev.preventDefault();
      setCurrent(item); phone.dataset.prevNav = item.getAttribute('data-nav-id');
      if (item === slotEl) phone.dataset.slotDest = slotEl.getAttribute('data-nav-id');
      if (!layer.hidden) setOpen(false, false);
    });
    phone.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && !layer.hidden) { ev.preventDefault(); setOpen(false, true); }
    });
  });
})();
</script>
</body>
</html>
`;
writeFileSync(join(DESIGN, '30-study-projects-v2.html'), HTML);
console.log('wrote 30-study-projects-v2.html', HTML.length);
