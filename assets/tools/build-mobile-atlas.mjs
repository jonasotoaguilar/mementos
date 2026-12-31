#!/usr/bin/env node
// Builds artboard 28 — Final proposal v2: ALL mobile views atlas (10 scenes).
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { calendarMobileJs } from './calendar-mobile.mjs';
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
const title = (name, cls = '') => `<span class="title-sticker ${cls}">${inlineSvg(`text/sticker-${name}.svg`)}</span>`;
const spark = (cls = '') => inlineSvg('decor/spark-gold.svg', `sp ${cls}`);
const zap = (cls = '') => inlineSvg('decor/zap-burst.svg', `zap ${cls}`);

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
    <button class="m-nav__item" type="button" data-nav-id="hub" aria-haspopup="true" aria-expanded="${active === 'hub' ? 'true' : 'false'}"${cur('hub')}>${inlineSvg('icons/menu.svg')}<span class="m-nav__label">Menu</span></button>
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
  return `<div class="hub-layer" data-hub${opts.open ? '' : ' hidden'}>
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
const FAB_CLOSED = `<svg viewBox="0 0 64 64" class="fab-ic fab-ic-closed" aria-hidden="true"><path d="M16 12H54L66 24V64H24L8 48V16Z" fill="#0a0a0a"/><path d="M10 6H50L62 18V58H20L4 42V12Z" fill="#f5f1e8" stroke="#0a0a0a" stroke-width="4" stroke-linejoin="miter"/><path d="M13 10H48L57 19V54H22L9 41V14Z" fill="#e60012"/><path d="M33 22V44M22 33H44" stroke="#ffffff" stroke-width="7" stroke-linecap="square"/></svg>`;
const FAB_OPEN = `<svg viewBox="0 0 64 64" class="fab-ic fab-ic-open" aria-hidden="true"><path d="M16 12H54L66 24V64H24L8 48V16Z" fill="#0a0a0a"/><path d="M10 6H50L62 18V58H20L4 42V12Z" fill="#f5f1e8" stroke="#0a0a0a" stroke-width="4" stroke-linejoin="miter"/><path d="M13 10H48L57 19V54H22L9 41V14Z" fill="#0a0a0a"/><path d="M24 23L44 45M44 23L24 45" stroke="#ffffff" stroke-width="7" stroke-linecap="square"/><path d="M48 10L50 16L56 18L50 20L48 26L46 20L40 18L46 16Z" fill="#ffd23f" stroke="#0a0a0a" stroke-width="2"/></svg>`;
function fabNoteBtn(open = false) {
  return `<button class="fab-note" type="button" data-fab-btn aria-label="${open ? 'Close create menu' : 'Create new'}" aria-haspopup="menu" aria-expanded="${open}">${FAB_CLOSED}${FAB_OPEN}</button>`;
}
const fab = fabNoteBtn(false);
const FAB_ACTIONS = [['quick', 'Quick note', 'edit', 'primary'], ['note', 'Note', 'notes', ''], ['checklist', 'Checklist', 'list', ''], ['task', 'Task', 'check', ''], ['reminder', 'Reminder', 'bell', ''], ['study', 'Study card', 'study', '']];
const CS_REL = `<div class="cs-rel"><h4>Relate &amp; tag</h4><div class="cs-row"><label class="cs-field"><span class="cs-lbl">Project</span><select><option>No project</option><option>Mementos 2.0</option><option selected>Sprint 14</option><option>Personal</option></select></label><label class="cs-field"><span class="cs-lbl">Notebook / deck</span><select><option>No notebook</option><option selected>Zettelkasten</option><option>TypeScript patterns</option><option>Linear algebra</option></select></label></div><label class="cs-field"><span class="cs-lbl">Tags</span><input type="text" placeholder="design, mobile"></label></div>`;
const CS_DATE = `<div class="cs-row"><label class="cs-field"><span class="cs-lbl">Date</span><input type="date" value="2026-12-31"></label><label class="cs-field"><span class="cs-lbl">Time</span><input type="time" value="09:00"></label></div><label class="cs-sync"><input type="checkbox" checked><span><b>Sync to Calendar</b>Calendar event · Wed 31 Dec, 09:00</span></label>`;
function csForm(type, title, icon, initial, fields, submitLabel, hint) {
  return `<form class="cs-form" data-cs-type="${type}"${initial === type ? '' : ' hidden'}>
    <div class="cs-head"><span class="ic">${inlineSvg('icons/' + icon + '.svg')}</span><div class="ttl"><span class="cs-kicker">NEW · ${type.toUpperCase()}</span><h3>${title}</h3></div><button class="cs-x" type="button" data-fab-close aria-label="Close">×</button></div>
    <div class="cs-body">${fields}</div>
    <div class="cs-foot"><span class="cs-status" data-cs-status role="status"></span><button class="m-btn m-btn--secondary" type="button" data-fab-close>Cancel</button><button class="m-btn" type="submit">${submitLabel}</button></div>
    ${hint ? `<p class="cs-hint">${hint}</p>` : ''}
  </form>`;
}
function fabOverlay(menuOpen = false, sheetType = null) {
  const open = menuOpen || Boolean(sheetType);
  return `<div class="fab-layer" data-fab-layer${open ? '' : ' hidden'}>
    <div class="fab-scrim" data-fab-close aria-hidden="true"></div>
    <div class="fab-menu" role="menu" aria-label="Create new"${menuOpen ? '' : ' hidden'}>
      ${FAB_ACTIONS.map(([id, label, icon, cls], i) => `<button class="fab-action${cls ? ' primary' : ''}" type="button" role="menuitem" data-fab-action="${id}" style="--i:${i}"><span class="fab-action-lbl">${label}</span><span class="fab-action-ic">${inlineSvg('icons/' + icon + '.svg')}</span></button>`).join('')}
    </div>
    <section class="create-sheet" data-create-sheet aria-label="Create new"${sheetType ? '' : ' hidden'}>
      ${csForm('quick', 'Quick note', 'edit', sheetType, `<label class="cs-field"><span class="cs-lbl">Quick note</span><textarea placeholder="Write a thought, paste a link…">Read queue — local-first sync notes…</textarea></label>${CS_REL}`, 'Save to Inbox', 'Lands in Inbox · triage later; can be promoted to a note, task or study card.')}
      ${csForm('note', 'Note', 'notes', sheetType, `<label class="cs-field"><span class="cs-lbl">Title</span><input type="text" value="Sprint 14 — scope"></label><label class="cs-field"><span class="cs-lbl">Body</span><textarea placeholder="Markdown…">2 in progress · 1 blocked · review Wednesday.</textarea></label>${CS_REL}`, 'Create note')}
      ${csForm('checklist', 'Checklist', 'list', sheetType, `<label class="cs-field"><span class="cs-lbl">Title</span><input type="text" placeholder="List title"></label><label class="cs-field"><span class="cs-lbl">Items — one per line</span><textarea>- [ ] Triage inbox captures&#10;- [ ] Review 12 cards&#10;- [ ] Prep Sprint 14 demo</textarea></label>${CS_REL}`, 'Create checklist')}
      ${csForm('task', 'Task', 'check', sheetType, `<label class="cs-field"><span class="cs-lbl">Title</span><input type="text" value="Ship P5 asset system"></label><label class="cs-field"><span class="cs-lbl">Details</span><textarea placeholder="Optional context…"></textarea></label>${CS_DATE}${CS_REL}`, 'Create task')}
      ${csForm('reminder', 'Reminder', 'bell', sheetType, `<label class="cs-field"><span class="cs-lbl">Remind me about</span><input type="text" value="Study block — FSRS scheduler"></label>${CS_DATE}${CS_REL}<p class="cs-hint">Reminders with date + time sync to Calendar; choose Project / Notebook and tags so it lands in context.</p>`, 'Save reminder')}
      ${csForm('study', 'Study card', 'study', sheetType, `<label class="cs-field"><span class="cs-lbl">Front · question</span><textarea placeholder="Question or cue…">What makes a note “permanent” in a Zettelkasten workflow?</textarea></label><label class="cs-field"><span class="cs-lbl">Back · answer</span><textarea placeholder="Answer…">Written in your own words and linked to at least one existing note.</textarea></label>${CS_REL}<p class="cs-hint">Agent-generated cards stay DRAFT until reviewed; source reference links back to the note.</p>`, 'Create card')}
    </section>
  </div>`;
}

function scene(num, name, purpose, focus, phoneHtml, open = false, extraClass = '') {
  return `<article class="scene">
    <div class="scene-cap"><b>${num} · ${name}</b><span>${purpose}</span><em>Focus: ${focus}</em></div>
    <div class="phone${open ? ' hub-open' : ''}${extraClass ? ' ' + extraClass : ''}">${phoneHtml}</div>
  </article>`;
}
function phoneShell(bg, content, opts = {}) {
  const veil = opts.veil || 'linear-gradient(180deg,rgba(10,10,10,.56) 0%,rgba(10,10,10,.8) 46%,rgba(10,10,10,.94) 100%)';
  return `<div class="p-bg" style="background-image:url('../../assets/backgrounds/bg-${bg}.png')" aria-hidden="true"></div><span class="p-veil" style="background:${veil}" aria-hidden="true"></span><div class="p-content">${content}</div>${opts.extra || ''}${opts.nav ? phoneNav(opts.nav) + hubLayer({ slot: HUB_DESTS[opts.nav] ? opts.nav : 'notes', open: Boolean(opts.hubOpen) }) : ''}${opts.overlay || ''}`;
}

// ---------------- 01 TODAY ----------------
const scToday = phoneShell('today-subway', `
  <div class="head-row">${title('today')}<span class="head-meta">WED 31 DEC</span></div>
  <section class="card rot-l">
    <div class="card-h"><h3>Next up</h3><span class="tag red">STUDY</span></div>
    <p class="p-line"><b>Zettelkasten deck</b> · 12 cards due · 18 min</p>
    <div class="bar-row"><span class="bar"><i style="width:42%"></i></span><span class="mono">5 OF 12 REVIEWED</span></div>
    <div class="btn-row"><button class="m-btn" type="button">Start</button><button class="m-btn m-btn--secondary" type="button">Later</button></div>
  </section>
  <div class="p-stack">
    <div class="p-strip">${inlineSvg('icons/inbox.svg')}<span>Inbox</span><small>12 NEW</small></div>
    <div class="p-strip red">${inlineSvg('icons/notes.svg')}<span>Notes</span><small>48 DOCS</small></div>
  </div>
  <section class="card ink rot-r">
    <div class="card-h"><h3>Today's pace</h3><span class="tag gold">4-DAY STREAK</span></div>
    <p class="p-line light">7 of 12 planned items done · study reviews due later today. No penalties for missed days.</p>
  </section>
  ${spark('sp-a')}`, { nav: 'today' });

// ---------------- 02 INBOX ----------------
const scInbox = phoneShell('inbox-letters', `
  <div class="head-row">${title('inbox')}<span class="head-meta">12 CAPTURES</span></div>
  <div class="sel-strip">
    <span class="tag cyan">SELECTED</span>
    <b>Reading queue — local-first sync</b>
    <span class="mono">NOTE · CAPTURED 2H AGO · WEB</span>
  </div>
  <section class="card rot-r">
    <div class="card-h"><h3>Capture strips</h3><span class="tag">TRIAGE</span></div>
    <ul class="rows">
      <li><b>Ticket: JSON export</b><span>promote → Projects</span><i>1h</i></li>
      <li><b>“Deformed type” reference</b><span>photo · Workshop</span><i>3h</i></li>
      <li><b>FSRS tuning note</b><span>link → Study deck</span><i>5h</i></li>
    </ul>
    <div class="btn-row"><button class="m-btn" type="button">Triage</button><span class="tag gold">KEEP</span><span class="tag paper">ARCHIVE</span></div>
  </section>
  <section class="card ink rot-l">
    <div class="card-h"><h3>Tag suggestions</h3><span class="tag gold">HEURISTIC</span></div>
    <p class="p-line light">Never auto-files — only suggests. #reading · #sync · #local-first.</p>
  </section>
  <section class="card rot-r">
    <div class="card-h"><h3>Selected capture</h3><span class="tag gold">PREVIEW</span></div>
    <p class="p-line">Keep captures one-tap; sorting can wait. Promote sync model, export ticket and FSRS tuning this week.</p>
    <div class="row-tags"><span class="tag paper">#READING</span><span class="tag paper">#SYNC</span></div>
  </section>
  ${zap('zap-a')}`, { nav: 'inbox' });

// ---------------- 03 NOTES ----------------
const NOTES_CONTENT = `
  <div class="head-row">${title('notes')}<span class="head-meta">48 DOCS · 3 OPEN</span></div>
  <div class="p-search">${inlineSvg('icons/search.svg')}<span>Filter notes…</span></div>
  <section class="card rot-l">
    <div class="card-h"><h3>Zettelkasten workflow</h3><span class="tag">#STUDY</span></div>
    <p class="p-line">Permanent notes are written in your own words and linked to at least one existing note.</p>
    <div class="row-tags"><span class="tag paper">EDITED 20M</span><span class="tag paper">12 CARDS</span></div>
  </section>
  <section class="card ink rot-r">
    <div class="card-h"><h3>Sprint 14 — scope</h3><span class="tag gold">#PROJECTS</span></div>
    <p class="p-line light">2 in progress · 1 blocked · review on Wednesday.</p>
  </section>
  <section class="card rot-l2">
    <div class="card-h"><h3>Mementos agent notes</h3><span class="tag">#WORKSPACE</span></div>
    <p class="p-line">Agents read through the same API; writes require explicit authorization.</p>
  </section>`;
const scNotes = phoneShell('notes-notebook', NOTES_CONTENT, { nav: 'notes', extra: fabNoteBtn(false), overlay: fabOverlay(false, null) });
const scFabMenu = phoneShell('notes-notebook', NOTES_CONTENT, { nav: 'notes', extra: fabNoteBtn(true), overlay: fabOverlay(true, null) });
const scFabSheet = phoneShell('notes-notebook', NOTES_CONTENT, { nav: 'notes', extra: fabNoteBtn(false), overlay: fabOverlay(false, 'reminder') });

// ---------------- 04 PROJECTS ----------------
const scProjects = phoneShell('projects-blueprint', `
  <div class="head-row">${title('projects')}<span class="head-meta">SPRINT 14 · 4 LIVE</span></div>
  <div class="tab-strip" role="tablist" aria-label="Project tabs">
    <span class="ptab">Overview</span><span class="ptab">Notes</span><span class="ptab on">Issues</span><span class="ptab">Roadmap</span>
  </div>
  <div class="lens-row"><span class="lens on">Board</span><span class="lens">Backlog</span><span class="lens">Roadmap</span><span class="lens">Ticket</span></div>
  <section class="card ink rot-l lane">
    <div class="lane-h"><h3>In progress</h3><span class="tag red">WIP 2 / 3</span></div>
    <article class="ticket">
      <div class="ticket-top"><span class="mono">SPK-14</span><span class="tag red">BLOCKED</span></div>
      <b>P5 asset system</b>
      <div class="ticket-meta"><span class="prio">L</span><span class="tag paper">DESIGN</span><span class="tag paper">MOBILE</span><i>JAN 04</i></div>
    </article>
    <article class="ticket">
      <div class="ticket-top"><span class="mono">SPK-12</span><span class="tag gold">READY</span></div>
      <b>FSRS tuning</b>
      <div class="ticket-meta"><span class="prio">M</span><span class="tag paper">STUDY</span><i>JAN 02</i></div>
    </article>
  </section>
  <section class="card rot-r lane">
    <div class="lane-h"><h3>Review</h3><span class="tag">WIP 2 / 3</span></div>
    <article class="ticket paper">
      <div class="ticket-top"><span class="mono">SPK-11</span><span class="tag">IN REVIEW</span></div>
      <b>Bottom nav spec</b>
      <div class="ticket-meta"><span class="prio">S</span><span class="tag paper">MOBILE</span><i>DEC 31</i></div>
    </article>
    <article class="ticket paper">
      <div class="ticket-top"><span class="mono">SPK-16</span><span class="tag">IN REVIEW</span></div>
      <b>Study modes</b>
      <div class="ticket-meta"><span class="prio">M</span><span class="tag paper">STUDY</span><i>JAN 05</i></div>
    </article>
  </section>
  <section class="card rot-l2 lane">
    <div class="lane-h"><h3>Backlog</h3><span class="tag">3</span></div>
    <article class="ticket paper">
      <div class="ticket-top"><span class="mono">SPK-09</span><span class="tag paper">READY</span></div>
      <b>JSON export</b>
      <div class="ticket-meta"><span class="prio">M</span><span class="tag paper">API</span><i>JAN 06</i></div>
    </article>
    <p class="lane-more">+2 more tickets in Backlog lens</p>
  </section>
  ${zap('zap-b')}`, { nav: 'projects' });

// ---------------- 05 STUDY ----------------
const scStudy = phoneShell('study-classroom', `
  <div class="head-row">${title('study')}<span class="head-meta">12 DUE · FSRS</span></div>
  <section class="card rot-l qcard">
    <div class="card-h"><h3>Question 1 / 12</h3><span class="tag red">REVIEW</span></div>
    <p class="q-text">What makes a note “permanent” in a Zettelkasten workflow?</p>
    <p class="src mono">${inlineSvg('icons/link.svg')} FSRS scheduler · ch. 3 · p. 142</p>
    <div class="p-answer" id="stAnswer" hidden><p><b>Answer:</b> it is written in your own words and linked to at least one existing note.</p></div>
    <div class="btn-row"><button class="m-btn m-btn--secondary" type="button" id="stReveal" aria-expanded="false" aria-controls="stAnswer">Reveal answer</button></div>
  </section>
  <div class="rate-grid" aria-label="FSRS ratings">
    <span class="rate r1"><b>Again</b><i>1d · 0 XP</i></span>
    <span class="rate r2"><b>Hard</b><i>3d · 4 XP</i></span>
    <span class="rate r3"><b>Good</b><i>7d · 8 XP</i></span>
    <span class="rate r4"><b>Easy</b><i>14d · 12 XP</i></span>
  </div>
  <div class="modes" aria-label="Study modes">
    <span class="mode on">Review</span><span class="mode">Quiz</span><span class="mode">Free recall</span><span class="mode">Practice</span><span class="mode">Focus</span><span class="mode">Mixed</span><span class="mode">Exam</span>
  </div>
  <section class="card ink rot-r">
    <div class="card-h"><h3>Deck health</h3><span class="tag gold">78% MATURE</span></div>
    <div class="bar-row"><span class="bar"><i style="width:78%;background:var(--gold)"></i></span><span class="mono" style="color:var(--paper)">78%</span></div>
  </section>`, { nav: 'study' });

// ---------------- 06 CALENDAR ----------------
const HOL = new Set([8, 25]);
function dayColor(d) { const dow = new Date(Date.UTC(2026, 11, d)).getUTCDay(); if (HOL.has(d) || dow === 0) return 'red'; if (dow === 6) return 'cyan'; return 'white'; }
const CAL_PAIRS = [['outline','tile'],['tile','outline'],['badge','outline'],['slab','badge'],['outline','outline'],['tile','tile'],['slab','outline'],['badge','tile'],['outline','badge'],['slab','slab'],['tile','badge']];
function dayStyles(n) {
  if (n < 10) { const single = ['tile','outline','badge','slab','outline','tile','badge','slab','outline']; return [single[(n - 1) % single.length], 'outline']; }
  return CAL_PAIRS[(n * 3 + 2) % CAL_PAIRS.length];
}
function digits(n, color) {
  const styles = dayStyles(n);
  return String(n).split('').map((c, i) => {
    const style = styles[i % styles.length];
    const file = style === 'outline' ? `calendar/digit-${color}-${c}.svg` : `calendar/digit-${color}-${style}-${c}.svg`;
    const rot = ((((n * 11 + i * 17 - 3) % 27) + 27) % 27) - 13;
    const lift = ((((n * 7 + i * 5) % 9) + 9) % 9) - 4;
    const sc = (0.94 + (((n + i * 3) % 5) * 0.03)).toFixed(2);
    return `<span class="cal-dig" style="--r:${rot}deg;--y:${lift}px;--s:${sc}"><img src="../../assets/${file}" alt=""></span>`;
  }).join('');
}
let calCells = `<span class="cal-cell empty"><span class="cal-ghost">30</span></span>`;
for (let d = 1; d <= 31; d++) {
  const color = dayColor(d);
  const today = d === 31;
  const label = new Date(Date.UTC(2026, 11, d)).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  calCells += `<button class="cal-cell${today ? ' today' : ''}" type="button" aria-label="${label}${today ? ' · today' : ''}${HOL.has(d) ? ' · holiday' : ''}" data-cal-color="${color}"><span class="cal-num">${digits(d, color)}</span>${today ? inlineSvg('decor/spark-gold.svg', 'cal-spark') : ''}${today ? '<span class="cal-ev now">STUDY · 12</span>' : HOL.has(d) ? '<span class="cal-ev hol">HOLIDAY</span>' : d === 12 ? '<span class="cal-ev">2 EVENTS</span>' : ''}</button>`;
}
for (const g of [1, 2, 3]) calCells += `<span class="cal-cell empty"><span class="cal-ghost">${g}</span></span>`;
const scCalendar = phoneShell('calendar-skyline', `
  <div class="pm-head">
    <span class="cal-month"><img class="month-plate-img" data-cal-month-img src="../../assets/calendar/month-december.svg" alt="December"></span>
    <span class="pm-year" data-cal-year>2026</span>
    <span class="spacer"></span>
    <button class="pm-nav" type="button" data-cal-prev aria-label="Previous month"><span>‹</span></button>
    <button class="pm-nav" type="button" data-cal-next aria-label="Next month"><span>›</span></button>
  </div>
  <div class="weekdays-mob" aria-hidden="true">${['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'].map((w, i) => `<span class="${i === 5 ? 'sat' : i === 6 ? 'sun' : ''}">${w}</span>`).join('')}</div>
  <div class="cal-grid" role="group" aria-label="December 2026">${calCells}</div>
  <section class="m-notes" aria-label="Month notes">
    <div class="m-notes-h"><h3><button type="button" class="cal-month-toggle" data-cal-month-title aria-pressed="false" title="Show the whole month">December notes</button></h3><span class="tag gold" data-cal-count>FROM TODAY · 3</span></div>
    <div class="m-scroll" tabindex="0" role="region" aria-label="Month notes, scrollable list">
      <article class="m-note red is-today"><span class="note-flag">★ TODAY</span><b>Wed 31 · 09:00 Study block — FSRS scheduler</b><span>TODAY · 12 DUE · LINKED NOTE “FSRS SCHEDULER”</span></article>
      <article class="m-note is-today"><span class="note-flag">★ TODAY</span><b>Wed 31 · 11:30 Triage inbox captures</b><span>TODAY · 12 NEW · INBOX</span></article>
      <article class="m-note is-today"><span class="note-flag">★ TODAY</span><b>Wed 31 · 15:00 Sprint 14 review</b><span>TODAY · 4 TICKETS · DUE JAN 08</span></article>
    </div>
  </section>`,
  { nav: 'calendar' });

// ---------------- 07 PROFILE ----------------
function pFacts() {
  return `<dl class="p-facts"><div><dt>Display name</dt><dd>A. Rivera</dd></div><div><dt>Handle</dt><dd>@arivera</dd></div><div><dt>Birthday</dt><dd>14 March 1996</dd></div><div><dt>Age</dt><dd>30 <span class="faint">(derived)</span></dd></div></dl><p class="hint">Private to this workspace · edit name, birthday, timezone anytime.</p><div class="btn-row"><button class="m-btn" type="button">Edit profile</button></div>`;
}
const pfTabs = [['identity', 'Identity'], ['attributes', 'Attributes'], ['progression', 'Progression'], ['medals', 'Medals'], ['ledger', 'Ledger']];
const pfPanels = {
  identity: pFacts(),
  attributes: `<ul class="p-skills"><li><b>Knowledge</b><span class="bar"><i style="width:72%"></i></span><em>72</em></li><li><b>Recall</b><span class="bar"><i style="width:58%"></i></span><em>58</em></li><li><b>Practice</b><span class="bar"><i style="width:64%"></i></span><em>64</em></li><li><b>Consistency</b><span class="bar"><i style="width:81%"></i></span><em>81</em></li></ul><p class="hint">Earned from the XP ledger — effort, never mastery.</p>`,
  progression: `<div class="p-lv"><span class="big">${inlineSvg('numbers/ink-1.svg')}${inlineSvg('numbers/ink-2.svg')}</span><div><b>LV 12 → 13 · Seeker</b><span class="mono">1,240 XP · 240 TO GO</span><span class="bar" style="margin-top:4px"><i style="width:72%;background:var(--gold)"></i></span></div></div><p class="hint">No penalties for missed days. Level-up splash is skippable with reduced motion.</p>`,
  medals: `<ul class="p-medals"><li class="on"><b>First light</b><span>JAN 2026</span></li><li class="on"><b>7-day scholar</b><span>FEB 2026</span></li><li class="on"><b>Clean sweep</b><span>NOV 2026</span></li><li class="off"><b>30-day streak</b><span>18 / 30</span></li></ul>`,
  ledger: `<ul class="p-ledger"><li><b>+12 Review · Easy</b><em>WED 08:42</em></li><li><b>+30 Ticket done · M</b><em>TUE 17:10</em></li><li><b>+8 Review · Good</b><em>TUE 08:05</em></li><li><b>+0 Review · Again</b><em>TUE 08:04</em></li></ul>`,
};
const scProfile = phoneShell('profile-burst', `
  <div class="pf-m-id">
    <div class="pf-m-photo">${inlineSvg('icon/mementos-icon-v2.svg')}</div>
    <div class="pf-m-txt"><h2>A. RIVERA</h2><p>LV 12 · SEEKER · AGE 30</p></div>
    ${spark('sp-pf')}
  </div>
  <div class="pf-m-facts"><span>14 March 1996</span><i>·</i><span>Buenos Aires (GMT−3)</span><button class="m-btn m-btn--secondary" type="button">Edit</button></div>
  <div class="pf-tabs" role="tablist" aria-label="Profile sections">
    ${pfTabs.map(([id, label], i) => `<button class="pf-tab${i === 0 ? ' is-active' : ''}" type="button" role="tab" id="mp-tab-${id}" aria-controls="mp-panel-${id}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}" data-mp-tab="${id}">${label}</button>`).join('')}
  </div>
  <div class="pf-panels">
    ${pfTabs.map(([id, label], i) => `<section class="card pf-panel" role="tabpanel" id="mp-panel-${id}" aria-labelledby="mp-tab-${id}"${i === 0 ? '' : ' hidden'} data-mp-panel="${id}"><div class="card-h"><h3>${label}</h3><span class="tag">${id.toUpperCase()}</span></div>${pfPanels[id]}</section>`).join('')}
  </div>
  <div class="pf-next"><span class="k">NEXT RANK</span><b>LV 13 · SCRIBE</b><span class="track"><i></i></span><span class="mono">240 XP TO GO</span></div>`, { nav: 'profile' });

// ---------------- 08 WORKSPACE ----------------
const scWorkspace = phoneShell('workspace-train', `
  <div class="head-row">${title('workspace')}<span class="head-meta">3 SPACES</span></div>
  <section class="card rot-l">
    <div class="card-h"><h3>Spaces</h3><span class="tag gold">SYNCED</span></div>
    <ul class="rows">
      <li>${inlineSvg('icons/workspace.svg')}<div><b>Personal workspace</b><span>this device · synced</span></div></li>
      <li>${inlineSvg('icons/spark.svg')}<div><b>Agents</b><span>2 tools online · scoped access</span></div></li>
      <li>${inlineSvg('icons/list.svg')}<div><b>Templates</b><span>6 workspace templates</span></div></li>
    </ul>
  </section>
  <section class="card ink rot-r">
    <div class="card-h"><h3>Scoped API</h3><span class="tag red">READ-ONLY</span></div>
    <p class="p-line light">Agents use the same API and permissions as you. Reads are open; writes require explicit authorization.</p>
    <div class="row-tags"><span class="tag paper">#API</span><span class="tag paper">#MARKDOWN</span><span class="tag gold">EXPORT</span></div>
  </section>
  <section class="card rot-l2">
    <div class="card-h"><h3>Templates</h3><span class="tag">6 SAVED</span></div>
    <ul class="rows"><li><b>Meeting note</b><span>DATE · ATTENDEES · DECISIONS</span></li><li><b>Lecture · Cornell</b><span>CUE · NOTES · SUMMARY</span></li></ul>
  </section>
  ${zap('zap-c')}`, { nav: 'workspace' });

// ---------------- 09 CAPTURE ----------------
const scCapture = phoneShell('capture-zap', `
  <div class="cap-sheet">
    <div class="cap-top">${title('capture')}${spark('sp-cap')}</div>
    <p class="cap-tag">One tap, zero categories. Triage later — the note keeps its identity when promoted.</p>
    <div class="cap-input" role="textbox" aria-label="Capture text (demo)"><span>Write a thought, paste a link, or drop a Markdown fragment…</span></div>
    <div class="row-tags"><span class="tag paper">#STUDY</span><span class="tag paper">#PROJECT</span><span class="tag gold">+ TEMPLATE</span></div>
    <div class="cap-actions"><button class="m-btn m-btn--secondary" type="button">Cancel</button><button class="m-btn" type="button">Save capture</button></div>
    <p class="cap-note">${inlineSvg('icons/capture.svg')} Offline captures queue locally and sync when back online.</p>
  </div>`, { veil: 'linear-gradient(150deg,rgba(10,10,10,.88),rgba(10,10,10,.7) 55%,rgba(10,10,10,.9))' });

// ---------------- 10 TITLE / SIGN IN ----------------
const scTitle = phoneShell('title-slabs', `
  <div class="ti-top"><div class="ti-icon">${inlineSvg('icon/mementos-icon-v2.svg')}</div>${spark('sp-ti')}</div>
  <div class="ti-word">${inlineSvg('text/wordmark-mementos-ransom.svg')}</div>
  <p class="ti-sub">Your private, local-first workspace for notes, projects, study and everyday life.</p>
  <section class="ti-card">
    <div class="ti-card-h"><h3>Sign in</h3><span class="tag">PRIVATE</span></div>
    <label class="ti-label">Email or username<input type="text" value="arivera" readonly aria-label="Email or username (demo)"></label>
    <label class="ti-label">Password<input type="password" value="••••••••••" readonly aria-label="Password (demo)"></label>
    <button class="m-btn" type="button">Sign in</button>
    <button class="m-btn m-btn--secondary" type="button">Use passkey</button>
  </section>
  <p class="ti-foot">Private workspace · loopback + Tailscale only</p>`, { veil: 'linear-gradient(180deg,rgba(10,10,10,.44) 0%,rgba(10,10,10,.62) 55%,rgba(10,10,10,.88))' });

const scMenu = phoneShell('notes-notebook', `
  <div class="head-row">${title('notes')}<span class="head-meta">48 DOCS · 3 OPEN</span></div>
  <div class="p-search">${inlineSvg('icons/search.svg')}<span>Filter notes…</span></div>
  <section class="card rot-l"><div class="card-h"><h3>Zettelkasten workflow</h3><span class="tag">#STUDY</span></div><p class="p-line">Permanent notes are written in your own words and linked to at least one existing note.</p></section>
  <section class="card ink rot-r"><div class="card-h"><h3>Sprint 14 — scope</h3><span class="tag gold">#PROJECTS</span></div><p class="p-line light">2 in progress · 1 blocked · review on Wednesday.</p></section>`,
  { nav: 'hub', hubOpen: true, extra: fab });

const scenes = [
  scene('01', 'Today', 'One agenda: due reviews, tasks and inbox nudge.', 'red Start · one next-step card.', scToday),
  scene('02', 'Inbox', 'Triage captures without organizing at capture time.', 'selected strip · red Triage.', scInbox),
  scene('03', 'Notes', 'Browse notes and open the calm editor.', 'note title · tags · edited meta.', scNotes),
  scene('04', 'Projects', 'Agile board with Kanban lane, WIP and blocked flag.', 'In progress lane · SPK-14.', scProjects),
  scene('05', 'Study', 'FSRS review session with 7 methodology modes.', 'question card · rating plates.', scStudy),
  scene('06', 'Calendar', 'Fixed month grid + scrollable month notes.', 'day numerals · today gold spark.', scCalendar),
  scene('07', 'Profile', 'Configurable P5 command-menu dossier.', 'focused menu tab → detail block.', scProfile),
  scene('08', 'Workspace', 'Spaces, agents and scoped API trust surface.', 'space names · read-only tag.', scWorkspace),
  scene('09', 'Capture', 'One-tap quick capture sheet opened from the Notes FAB menu (Quick note) or hub Capture.', 'input plate · red Save capture.', scCapture),
  scene('10', 'Menu hub · open', 'Centre hub deploys the remaining sections as six cut-corner plates over a dark scrim; only plates or navbar are clickable, tapping outside closes. Picking one swaps it into the last navbar slot and moves Notes into the hub.', '3×2 hub plates · dimmed page behind.', scMenu, true),
  scene('11', 'Title / Sign in', 'Sparse pre-auth entry with Mk II mark.', 'ransom wordmark · sign-in card.', scTitle),
  scene('12', 'Notes · FAB menu open', 'Closed FAB is a red cut-corner plus plate; open it becomes an ink X plate (clear state change) and fans out smaller round actions: Quick note, Note, Checklist, Task, Reminder, Study card.', 'ink X FAB · 38px action circles with labels.', scFabMenu, false, 'fab-open'),
  scene('13', 'Reminder · create sheet', 'Every creation type relates to Project / Notebook and tags; Task and Reminder also set date + time with Sync to Calendar on.', 'date + time · Sync to Calendar · relations.', scFabSheet, false, 'sheet-open'),
];

const BASE = `
*,*::before,*::after{box-sizing:border-box}
[hidden]{display:none!important}
:root{--ink:#0a0a0a;--paper:#f5f1e8;--white:#fff;--red:#e60012;--red-deep:#b00010;--cyan:#35ddf0;--gold:#ffd23f;--meta-paper:#5a5752;--meta-ink:#b8b4ab;--display:Impact,"Haettenschweiler","Arial Narrow Bold","Arial Black",sans-serif;--serif:Georgia,"Times New Roman",serif;--body:system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;--mono:"Courier New",ui-monospace,SFMono-Regular,Menlo,monospace}
html,body{margin:0;padding:0}
body{background:var(--ink);color:var(--paper);font-family:var(--body);font-size:15px;line-height:1.5}
:focus-visible{outline:3px solid var(--cyan);outline-offset:2px;box-shadow:0 0 0 2px var(--ink)}
code{font-family:var(--mono);font-size:12px;color:var(--red-deep)}
.intro code{color:var(--gold)}
.wrap{width:1440px;margin:0 auto;padding:24px 40px 40px;position:relative}
.head{display:flex;gap:20px;align-items:flex-start;border-bottom:2px solid var(--red);padding-bottom:16px}
.letter{flex:0 0 auto;width:78px;height:78px;display:grid;place-items:center;background:var(--red);color:var(--white);border:3px solid var(--paper);box-shadow:5px 5px 0 var(--paper);font-family:var(--display);font-size:50px;line-height:1;transform:rotate(-4deg) skewX(-6deg)}
.kicker{font-family:var(--mono);font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--meta-ink);margin:0 0 7px}
.final-tag{display:inline-block;background:var(--red);color:var(--white);border:2px solid var(--ink);box-shadow:3px 3px 0 var(--paper);font-family:var(--display);font-size:14px;letter-spacing:.1em;text-transform:uppercase;padding:4px 10px;transform:rotate(-1.5deg);margin:0 0 8px}
.h1{font-family:var(--display);font-size:58px;line-height:.92;margin:0;text-transform:uppercase;letter-spacing:.02em;color:var(--white)}
.h1 em{font-family:var(--serif);font-style:italic;color:var(--gold);text-transform:none;font-size:.86em}
.intro{max-width:830px;margin:10px 0 0;color:var(--meta-ink);font-size:15px}
.intro b{color:var(--white)}
.note{flex:0 0 330px;margin-left:auto;background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:5px 5px 0 var(--red);padding:12px 14px;transform:rotate(1.2deg)}
.note b{display:block;font-family:var(--display);font-size:14px;letter-spacing:.09em;text-transform:uppercase;color:var(--red-deep);margin-bottom:3px}
.note p{margin:0;font-size:13px;line-height:1.45}
.moves{list-style:none;display:flex;flex-wrap:wrap;gap:8px;margin:16px 0 0;padding:0}
.moves li{background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:3px 3px 0 var(--red);padding:6px 11px;font-family:var(--display);font-size:13px;letter-spacing:.06em;text-transform:uppercase}
.moves li:nth-child(2n){transform:rotate(-1.2deg)}
.moves li:nth-child(2n+1){transform:rotate(1deg)}
.foot{margin-top:18px;border-top:2px solid var(--red);padding-top:10px;display:flex;justify-content:space-between;gap:14px;flex-wrap:wrap;font-family:var(--mono);font-size:11px;letter-spacing:.05em;color:var(--meta-ink);text-transform:uppercase}
`;

const CSS = `
.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.atlas{display:grid;grid-template-columns:repeat(3,390px);gap:34px 35px;justify-content:space-between;margin-top:22px;align-items:start}
.scene{display:flex;flex-direction:column;gap:10px;min-width:0}
.scene-cap{min-height:78px;background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:4px 4px 0 var(--red);padding:8px 11px;transform:rotate(-.4deg)}
.scene:nth-child(2n) .scene-cap{box-shadow:4px 4px 0 var(--gold);transform:rotate(.5deg)}
.scene:nth-child(3n) .scene-cap{box-shadow:4px 4px 0 var(--cyan)}
.scene-cap b{display:block;font-family:var(--display);font-size:17px;letter-spacing:.05em;text-transform:uppercase;line-height:1.05;color:var(--red-deep)}
.scene-cap span{display:block;font-size:12px;line-height:1.35;color:var(--meta-paper);margin-top:2px}
.scene-cap em{display:block;font-family:var(--mono);font-size:9.5px;font-style:normal;letter-spacing:.06em;text-transform:uppercase;color:var(--ink);margin-top:4px}
.phone{position:relative;width:390px;height:844px;border:2px solid var(--paper);border-radius:26px;overflow:hidden;background:#0a0a0a;box-shadow:8px 8px 0 var(--red);flex:0 0 auto}
.scene:nth-child(2n) .phone{box-shadow:8px 8px 0 var(--gold)}
.scene:nth-child(3n) .phone{box-shadow:8px 8px 0 var(--cyan)}
.p-bg{position:absolute;inset:0;background-size:cover;background-position:center;z-index:0}
.p-veil{position:absolute;inset:0;z-index:1}
.p-content{position:absolute;inset:0;z-index:2;padding:14px 14px 146px;display:flex;flex-direction:column;gap:10px;overflow:hidden}
.head-row{display:flex;align-items:center;gap:10px;min-height:52px;flex:0 0 auto}
.title-sticker{display:block;flex:0 0 auto;filter:drop-shadow(4px 4px 0 var(--ink));transform:rotate(-2deg)}
.title-sticker svg{display:block;height:50px;width:auto}
.head-meta{margin-left:auto;font-family:var(--mono);font-size:9px;letter-spacing:.08em;color:var(--paper);background:var(--ink);border:1.5px solid var(--paper);padding:3px 6px;transform:rotate(1.5deg);white-space:nowrap}
.card{background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:5px 5px 0 var(--red);padding:11px 12px;position:relative;flex:0 0 auto}
.card.ink{background:rgba(10,10,10,.94);color:var(--paper);border-color:var(--paper);box-shadow:5px 5px 0 var(--gold)}
.card-h{display:flex;align-items:center;gap:8px;justify-content:space-between;border-bottom:2px solid currentColor;padding-bottom:6px;margin-bottom:8px}
.card-h h3{margin:0;font-family:var(--display);font-size:19px;letter-spacing:.05em;text-transform:uppercase;line-height:1;color:var(--red-deep)}
.card.ink .card-h h3{color:var(--gold)}
.tag{font-family:var(--mono);font-size:9px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;background:var(--ink);color:var(--paper);padding:2px 6px;white-space:nowrap;display:inline-block}
.tag.red{background:var(--red);color:var(--white)}
.tag.gold{background:var(--gold);color:var(--ink)}
.tag.paper{background:var(--paper);color:var(--ink);border:1.5px solid var(--ink)}
.tag.cyan{background:var(--cyan);color:var(--ink);border:1.5px solid var(--ink)}
.p-line{margin:0;font-size:13px;line-height:1.45}
.p-line.light{color:var(--meta-ink)}
.p-line b{font-weight:700}
.mono{font-family:var(--mono);font-size:10px;letter-spacing:.04em;text-transform:uppercase}
.bar-row{display:flex;align-items:center;gap:8px;margin-top:8px}
.bar{flex:1;height:12px;background:rgba(10,10,10,.12);border:2px solid currentColor;display:block;padding:1px;min-width:0}
.card.ink .bar{background:rgba(245,241,232,.12)}
.bar i{display:block;height:100%;background:var(--red)}
.btn-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:10px}
.btn-row .m-btn{min-height:44px;font-size:13px;padding:8px 14px}
.row-tags{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.rot-l{transform:rotate(-.7deg)}
.rot-r{transform:rotate(.7deg)}
.rot-l2{transform:rotate(-.4deg)}
.sp{position:absolute;width:34px;height:34px;pointer-events:none;color:var(--gold);filter:drop-shadow(2px 2px 0 var(--ink))}
.sp-a{right:14px;top:74px;transform:rotate(12deg)}
.sp-pf{right:2px;top:-4px;position:absolute;width:30px;height:30px}
.sp-cap{position:static;width:30px;height:30px;margin-left:auto}
.sp-ti{position:absolute;right:30px;top:34px;width:44px;height:44px;transform:rotate(14deg)}
.zap{position:absolute;right:-12px;bottom:132px;width:90px;height:auto;opacity:.92;pointer-events:none;filter:drop-shadow(3px 3px 0 var(--ink))}
.p-stack{display:flex;flex-direction:column;gap:9px}
.p-strip{display:flex;align-items:center;gap:10px;background:var(--ink);border:2px solid var(--paper);padding:8px 11px;color:var(--paper);font-family:var(--display);font-size:17px;letter-spacing:.05em;text-transform:uppercase;min-height:44px;transform:rotate(-1deg)}
.p-strip.red{background:var(--red);border-color:var(--ink);color:var(--white);box-shadow:3px 3px 0 var(--ink);transform:rotate(1deg);margin-left:12px}
.p-strip svg{width:20px;height:20px;flex:0 0 auto}
.p-strip small{margin-left:auto;font-family:var(--mono);font-size:9.5px;letter-spacing:.05em}
.p-search{display:flex;align-items:center;gap:8px;min-height:44px;background:rgba(10,10,10,.88);border:2px solid var(--paper);padding:6px 11px;font-family:var(--mono);font-size:11px;color:var(--meta-ink);transform:skewX(-4deg);flex:0 0 auto}
.p-search svg{width:17px;height:17px;color:var(--paper)}
/* inbox */
.sel-strip{background:var(--ink);border:2px solid var(--cyan);box-shadow:4px 4px 0 var(--gold);padding:9px 11px;display:flex;flex-direction:column;gap:4px;transform:rotate(-.5deg);flex:0 0 auto}
.sel-strip b{font-size:14px;line-height:1.25;color:var(--white)}
.sel-strip .mono{color:var(--meta-ink);font-size:9px}
.rows{list-style:none;margin:0 0 4px;padding:0;display:flex;flex-direction:column;gap:7px}
.rows li{display:flex;align-items:baseline;gap:8px;border-bottom:1px dashed rgba(90,87,82,.4);padding-bottom:6px;font-size:13px}
.card.ink .rows li{border-bottom-color:rgba(245,241,232,.22)}
.rows li b{flex:1;line-height:1.25}
.rows li span{display:block;font-family:var(--mono);font-size:9px;letter-spacing:.04em;color:var(--meta-paper);text-transform:uppercase}
.rows li i{font-family:var(--mono);font-size:9.5px;font-style:normal;color:var(--meta-paper)}
.rows li svg{width:20px;height:20px;flex:0 0 auto;color:var(--red-deep)}
.card.ink .rows li svg{color:var(--gold)}
.rows li div{display:flex;flex-direction:column}
.rows li > div b{font-size:13.5px}
/* projects */
.tab-strip{display:flex;gap:5px;flex:0 0 auto}
.ptab{flex:1;text-align:center;font-family:var(--display);font-size:12px;letter-spacing:.05em;text-transform:uppercase;padding:7px 4px 5px;background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:2px 2px 0 var(--ink);transform:rotate(-1deg)}
.ptab.on{background:var(--ink);color:var(--gold);border-color:var(--paper);box-shadow:2px 2px 0 var(--red);transform:rotate(.6deg)}
.lens-row{display:flex;gap:6px;flex:0 0 auto}
.lens{font-family:var(--mono);font-size:9.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;padding:4px 8px;border:2px solid var(--paper);color:var(--paper);background:rgba(10,10,10,.7)}
.lens.on{background:var(--red);border-color:var(--ink);color:var(--white);box-shadow:2px 2px 0 var(--paper);transform:rotate(-2deg)}
.lane{padding:10px 11px;display:flex;flex-direction:column;gap:8px}
.lane-h{display:flex;align-items:center;justify-content:space-between;gap:8px}
.lane-h h3{margin:0;font-family:var(--display);font-size:19px;letter-spacing:.05em;text-transform:uppercase;line-height:1;color:var(--gold)}
.card:not(.ink) .lane-h h3{color:var(--red-deep)}
.ticket{background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:3px 3px 0 var(--red-deep);padding:8px 10px;display:flex;flex-direction:column;gap:4px;transform:rotate(-.5deg)}
.card.ink .ticket{border-color: var(--ink)}
.ticket.paper{background:var(--paper)}
.ticket-top{display:flex;justify-content:space-between;align-items:center;gap:6px}
.ticket-top .mono{font-size:9.5px;font-weight:700;color:var(--red-deep)}
.ticket b{font-size:14px;line-height:1.2}
.ticket-meta{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.ticket-meta i{margin-left:auto;font-family:var(--mono);font-size:9px;font-style:normal;color:var(--meta-paper)}
.prio{display:inline-grid;place-items:center;width:22px;height:22px;background:var(--ink);color:var(--gold);font-family:var(--display);font-size:14px;border:1px solid var(--ink)}
/* study */
.qcard .q-text{margin:0;font-family:var(--display);font-size:25px;line-height:1.06;letter-spacing:.02em;text-transform:uppercase}
.src{display:flex;align-items:center;gap:5px;margin:8px 0 0;color:var(--meta-paper);font-size:9px}
.src svg{width:13px;height:13px}
.p-answer{margin-top:8px;background:var(--white);border:2px solid var(--ink);box-shadow:3px 3px 0 var(--gold);padding:7px 9px;font-size:12.5px;line-height:1.4}
.rate-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:7px;flex:0 0 auto}
.rate{display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:52px;border:2px solid var(--ink);transform:skewX(-6deg);padding:4px 2px}
.rate b{font-family:var(--display);font-size:14px;letter-spacing:.03em;text-transform:uppercase;line-height:1;transform:skewX(6deg)}
.rate i{font-family:var(--mono);font-size:7.5px;font-style:normal;letter-spacing:.02em;margin-top:3px;transform:skewX(6deg);white-space:nowrap}
.rate.r1{background:var(--red-deep);color:var(--white)}
.rate.r2{background:var(--red);color:var(--white)}
.rate.r3{background:var(--gold);color:var(--ink)}
.rate.r4{background:var(--cyan);color:var(--ink)}
.modes{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;flex:0 0 auto}
.mode{font-family:var(--display);font-size:11px;letter-spacing:.04em;text-transform:uppercase;text-align:center;padding:6px 3px 5px;background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:2px 2px 0 var(--ink);white-space:nowrap}
.mode.on{background:var(--red);color:var(--white);box-shadow:2px 2px 0 var(--gold);transform:rotate(-2deg)}
/* calendar */
.pm-head{display:flex;align-items:center;gap:4px;flex:0 0 auto}
.cal-month svg,.cal-month img{height:32px;width:auto;display:block}
.pm-year{font-family:var(--mono);font-size:9px;letter-spacing:.07em;color:var(--paper);background:var(--ink);border:1.5px solid var(--paper);padding:2px 5px}
.pm-head .spacer{flex:1}
.pm-meta{font-family:var(--mono);font-size:9px;letter-spacing:.07em;color:var(--paper);background:var(--ink);border:1.5px solid var(--paper);padding:2px 4px}
.pm-nav{flex:0 0 auto;width:44px;height:44px;display:grid;place-items:center;background:transparent;border:0;padding:0;cursor:pointer}
.pm-nav span{display:grid;place-items:center;width:30px;height:30px;background:var(--paper);color:var(--ink);border:2px solid var(--ink);border-radius:50%;box-shadow:2px 2px 0 var(--ink);font-family:var(--display);font-size:17px;line-height:1;transition:transform 140ms ease,background-color 140ms ease,box-shadow 140ms ease}
.pm-nav:hover span{background:var(--gold);transform:translateY(-2px) scale(1.06);box-shadow:3px 4px 0 var(--ink)}
.pm-nav:active span{transform:scale(.94)}
.pm-nav:focus-visible{outline:3px solid var(--cyan);outline-offset:2px;border-radius:50%}
.weekdays-mob{display:grid;grid-template-columns:repeat(7,1fr);gap:3px;align-items:center;flex:0 0 auto}
.weekdays-mob span{display:block;font-size:10px;color:#fff;text-align:center;text-shadow:1px 1px 0 var(--ink);line-height:1.2}
.weekdays-mob span:nth-child(1){font-family:var(--display);transform:rotate(-4deg);font-size:10.5px;letter-spacing:.03em}
.weekdays-mob span:nth-child(2){font-family:var(--serif);font-style:italic;font-weight:700;transform:rotate(2deg)}
.weekdays-mob span:nth-child(3){font-family:var(--body);font-weight:800;letter-spacing:.07em}
.weekdays-mob span:nth-child(4){font-family:var(--display);transform:rotate(3deg)}
.weekdays-mob span:nth-child(5){font-family:var(--serif);font-style:italic;font-weight:700;transform:rotate(-2deg)}
.weekdays-mob .sat{color:var(--cyan);font-family:var(--display);transform:rotate(4deg);letter-spacing:.05em}
.weekdays-mob .sun{color:#ff6b70;font-family:var(--serif);font-style:italic;font-weight:700;transform:rotate(-3deg);text-shadow:1px 1px 0 var(--ink),-1px -1px 0 var(--ink),1px -1px 0 var(--ink),-1px 1px 0 var(--ink)}
.cal-grid{display:grid;grid-template-columns:repeat(7,1fr);grid-auto-rows:58px;gap:4px 3px;flex:0 0 auto}
.cal-cell{position:relative;display:flex;align-items:center;justify-content:center;background:transparent;border:1.5px solid transparent;cursor:pointer;padding:0;min-width:0}
.cal-cell:hover{border-color:var(--paper);background:rgba(10,10,10,.5)}
.cal-cell:focus-visible{outline:3px solid var(--cyan);outline-offset:2px}
.cal-num{display:flex;align-items:center;justify-content:center;line-height:0;gap:0}
.cal-dig{display:block;height:30px;line-height:0;transform:rotate(calc(var(--r,0deg)*.55)) translateY(calc(var(--y,0px)*.4)) scale(var(--s,1));transform-origin:50% 55%}
.cal-dig svg,.cal-dig img{height:100%;width:auto;display:block}
.cal-dig + .cal-dig{margin-left:0}
.cal-cell.selected{border-color:var(--cyan);box-shadow:0 0 0 3px var(--cyan),4px 4px 0 var(--gold);background:rgba(10,10,10,.65);z-index:2}
.cal-empty-card{background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:4px 4px 0 var(--red);padding:10px 11px;transform:rotate(-.4deg)}
.cal-empty-card b{display:block;font-family:var(--display);font-size:16px;letter-spacing:.04em;text-transform:uppercase;line-height:1.1;color:var(--red-deep)}
.cal-empty-card span{display:block;margin-top:4px;font-family:var(--mono);font-size:8.5px;letter-spacing:.03em;line-height:1.45;text-transform:uppercase;color:var(--meta-paper)}
.cal-cell.today{background:rgba(10,10,10,.55);border-color:var(--gold)}
.cal-cell.today .cal-num{transform:translateY(-4px) scale(1.01)}
.cal-spark{position:absolute;top:-6px;right:-4px;width:15px;height:15px;filter:drop-shadow(2px 2px 0 var(--ink))}
.cal-ev{position:absolute;bottom:1px;left:50%;transform:translateX(-50%) rotate(-2deg);font-family:var(--mono);font-size:7px;letter-spacing:.02em;text-transform:uppercase;background:var(--paper);color:var(--ink);border:1px solid var(--ink);padding:0 3px;white-space:nowrap;line-height:1.4}
.cal-ev.now{background:var(--gold)}
.cal-ev.hol{background:var(--red);color:var(--white)}
.cal-cell.empty{pointer-events:none;opacity:1}
.cal-ghost{font-family:var(--display);font-size:26px;color:#8f8b84;-webkit-text-stroke:2px var(--ink)}
.m-notes{flex:1;min-height:0;display:flex;flex-direction:column;gap:6px;margin-top:2px}
.m-notes-h{display:flex;align-items:center;justify-content:space-between;gap:8px;flex:0 0 auto}
.m-notes-h h3{margin:0;font-family:var(--display);font-size:18px;letter-spacing:.05em;text-transform:uppercase;color:var(--white);line-height:1;text-shadow:2px 2px 0 var(--ink)}
.cal-month-toggle{display:inline-flex;align-items:center;font:inherit;color:inherit;text-shadow:inherit;background:none;border:0;padding:0;margin:0;cursor:pointer;letter-spacing:inherit;line-height:inherit;text-transform:inherit;min-height:28px}
.cal-month-toggle:hover{text-decoration:underline;text-decoration-color:var(--gold);text-decoration-thickness:2px;text-underline-offset:3px}
.cal-month-toggle:focus-visible{outline:3px solid var(--cyan);outline-offset:3px}
.m-scroll{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;display:flex;flex-direction:column;gap:8px;padding:2px 4px 8px 2px;scrollbar-width:thin;scrollbar-color:var(--gold) rgba(10,10,10,.5)}
.m-scroll:focus-visible{outline:3px solid var(--cyan);outline-offset:2px}
.m-note{flex:0 0 auto;border:2px solid var(--ink);padding:8px 10px;background:var(--paper);color:var(--ink);box-shadow:4px 4px 0 var(--red-deep);transform:rotate(-.4deg)}
.m-note:nth-child(2n){transform:rotate(.4deg);box-shadow:4px 4px 0 var(--ink)}
.m-note.red{background:var(--red-deep);color:var(--white);box-shadow:4px 4px 0 var(--gold)}
.m-note.is-today{border-color:var(--ink);box-shadow:4px 4px 0 var(--gold)}
.note-flag{display:inline-flex;align-items:center;gap:3px;font-family:var(--mono);font-size:7px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;background:var(--gold);color:var(--ink);border:1.5px solid var(--ink);padding:1px 4px;margin-bottom:4px;transform:rotate(-1.5deg)}
.m-note.red .note-flag{background:var(--ink);color:var(--gold);border-color:var(--paper)}
.m-note b{display:block;font-size:13px;line-height:1.25}
.m-note span{display:block;font-family:var(--mono);font-size:8px;letter-spacing:.06em;text-transform:uppercase;margin-top:3px;opacity:.85}
.m-note.red span{color:var(--paper);opacity:1}
/* profile phone */
.pf-m-id{display:flex;align-items:center;gap:10px;position:relative;flex:0 0 auto}
.pf-m-photo{flex:0 0 auto;width:68px;height:68px;border:2px solid var(--paper);box-shadow:4px 4px 0 var(--red);transform:rotate(-2deg);background:var(--paper);padding:5px}
.pf-m-photo svg{width:100%;height:100%;display:block}
.pf-m-txt h2{margin:0;font-family:var(--display);font-size:30px;line-height:.9;letter-spacing:.03em;text-transform:uppercase;color:var(--white);text-shadow:3px 3px 0 var(--red)}
.pf-m-txt p{margin:5px 0 0;font-family:var(--mono);font-size:9px;letter-spacing:.08em;text-transform:uppercase;color:var(--gold)}
.pf-m-facts{display:flex;align-items:center;gap:7px;flex-wrap:wrap;background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:4px 4px 0 var(--red);padding:6px 8px;font-size:12px;transform:rotate(-.5deg);flex:0 0 auto}
.pf-m-facts i{font-style:normal;color:var(--meta-paper)}
.pf-m-facts .m-btn{margin-left:auto;min-height:44px;padding:6px 11px;font-size:12px}
.pf-tabs{display:flex;flex-wrap:wrap;gap:5px;flex:0 0 auto}
.pf-tab{min-height:44px;padding:6px 9px;background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:3px 3px 0 var(--ink);font-family:var(--display);font-size:13px;letter-spacing:.04em;text-transform:uppercase;cursor:pointer;transform:rotate(-1.3deg)}
.pf-tab.is-active{background:var(--red);color:var(--white);box-shadow:0 0 0 3px var(--cyan),3px 3px 0 var(--gold);transform:rotate(0deg)}
.pf-panels{flex:1;min-height:0;overflow-y:auto;scrollbar-width:thin;scrollbar-color:var(--gold) rgba(10,10,10,.5)}
.pf-panel{padding:9px 10px}
.p-facts{display:grid;grid-template-columns:1fr 1fr;gap:5px 10px;margin:0}
.p-facts div{border-bottom:1px dashed rgba(90,87,82,.45);padding-bottom:4px}
.p-facts dt{font-family:var(--mono);font-size:8.5px;letter-spacing:.08em;text-transform:uppercase;color:var(--meta-paper)}
.p-facts dd{margin:1px 0 0;font-size:13px;font-weight:700}
.faint{font-weight:400;font-size:11px;color:var(--meta-paper)}
.hint{margin:7px 0 0;font-size:11.5px;line-height:1.4;color:var(--meta-paper)}
.p-skills{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
.p-skills li{display:flex;align-items:center;gap:7px;font-size:12px}
.p-skills b{min-width:78px}
.p-skills .bar{height:11px}
.p-skills em{font-family:var(--mono);font-size:10px;font-style:normal;min-width:20px;text-align:right}
.p-lv{display:flex;align-items:center;gap:10px}
.p-lv .big{display:flex;align-items:center;flex:0 0 auto}
.p-lv .big svg{height:52px;width:auto}
.p-lv > div{flex:1;display:flex;flex-direction:column;gap:2px;min-width:0}
.p-lv b{font-family:var(--display);font-size:17px;letter-spacing:.04em;text-transform:uppercase;line-height:1}
.p-medals{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:6px}
.p-medals li{border:2px solid var(--ink);padding:6px 7px;background:var(--white);box-shadow:2px 2px 0 var(--ink);min-height:56px;display:flex;flex-direction:column;gap:2px}
.p-medals li.on{background:var(--ink);color:var(--paper);box-shadow:2px 2px 0 var(--gold)}
.p-medals li.off{color:var(--meta-paper);box-shadow:2px 2px 0 var(--meta-paper);background:repeating-linear-gradient(135deg,rgba(10,10,10,.07) 0 5px,transparent 5px 10px)}
.p-medals b{font-family:var(--display);font-size:13px;letter-spacing:.03em;text-transform:uppercase;line-height:1.05}
.p-medals span{font-family:var(--mono);font-size:8px;letter-spacing:.03em}
.p-ledger{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:5px}
.p-ledger li{display:flex;justify-content:space-between;gap:8px;border-bottom:1px dashed rgba(90,87,82,.45);padding-bottom:5px;font-size:12.5px}
.p-ledger em{font-family:var(--mono);font-size:9px;font-style:normal;color:var(--meta-paper);white-space:nowrap}
.pf-next{display:flex;align-items:center;gap:7px;background:var(--ink);border:2px solid var(--paper);box-shadow:4px 4px 0 var(--red);padding:6px 9px;transform:rotate(-.5deg);flex:0 0 auto}
.pf-next .k{font-family:var(--mono);font-size:8px;letter-spacing:.1em;color:var(--gold);text-transform:uppercase;white-space:nowrap}
.pf-next b{font-family:var(--display);font-size:15px;letter-spacing:.04em;text-transform:uppercase;line-height:1;color:var(--white);white-space:nowrap}
.pf-next .track{flex:1;height:9px;border:1.5px solid var(--paper);padding:1px;min-width:24px}
.pf-next .track i{display:block;height:100%;width:72%;background:var(--gold)}
.pf-next .mono{font-size:8px;color:var(--paper);white-space:nowrap}
/* workspace */
/* capture sheet */
.cap-sheet{margin-top:34px;background:var(--paper);color:var(--ink);border:3px solid var(--ink);box-shadow:8px 8px 0 var(--red);padding:14px 14px 12px;display:flex;flex-direction:column;gap:10px;transform:rotate(-.6deg);position:relative}
.cap-sheet::before{content:"";position:absolute;left:30px;top:-16px;width:86px;height:20px;background:var(--gold);border:2px solid var(--ink);transform:rotate(-3deg)}
.cap-top{display:flex;align-items:center;gap:8px}
.cap-tag{margin:0;font-size:13px;line-height:1.45;color:var(--meta-paper)}
.cap-input{min-height:132px;background:var(--white);border:2px solid var(--ink);box-shadow:3px 3px 0 var(--ink);padding:10px;font-size:13.5px;color:var(--meta-paper);line-height:1.45}
.cap-actions{display:flex;gap:9px;justify-content:flex-end}
.cap-actions .m-btn{min-height:44px;font-size:13px}
.cap-note{display:flex;align-items:center;gap:6px;margin:0;font-family:var(--mono);font-size:8.5px;letter-spacing:.05em;text-transform:uppercase;color:var(--meta-paper)}
.cap-note svg{width:14px;height:14px}
/* title */
.ti-top{display:flex;align-items:flex-start;gap:10px;position:relative;margin-top:8px}
.ti-icon{width:134px;height:134px;border:3px solid var(--paper);box-shadow:8px 8px 0 var(--red);transform:rotate(-4deg);background:var(--ink)}
.ti-icon svg{width:100%;height:100%;display:block}
.ti-word{margin-top:14px;filter:drop-shadow(5px 5px 0 var(--ink))}
.ti-word svg{display:block;width:100%;height:auto}
.ti-sub{margin:0;font-size:13.5px;line-height:1.45;color:var(--meta-ink);max-width:320px}
.ti-card{background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:6px 6px 0 var(--red);padding:12px 13px;display:flex;flex-direction:column;gap:8px;transform:rotate(.5deg);margin-top:2px}
.ti-card-h{display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid var(--ink);padding-bottom:6px}
.ti-card-h h3{margin:0;font-family:var(--display);font-size:22px;letter-spacing:.05em;text-transform:uppercase;line-height:1;color:var(--red-deep)}
.ti-label{display:flex;flex-direction:column;gap:3px;font-family:var(--mono);font-size:9px;letter-spacing:.08em;text-transform:uppercase;color:var(--meta-paper)}
.ti-label input{font-family:var(--body);font-size:14px;color:var(--ink);background:var(--white);border:2px solid var(--ink);padding:8px 10px;min-height:44px;box-shadow:3px 3px 0 var(--ink)}
.ti-card .m-btn{min-height:44px;font-size:13px}
.ti-foot{margin:2px 0 0;font-family:var(--mono);font-size:9px;letter-spacing:.08em;text-transform:uppercase;color:var(--meta-ink);text-align:center}
/* Notes quick-create FAB: closed red plus plate vs open ink X plate; speed-dial actions smaller + distinct */
.fab-note{position:absolute;right:14px;bottom:128px;z-index:5;width:56px;height:56px;padding:0;border:0;background:transparent;cursor:pointer;display:block;filter:drop-shadow(0 5px 8px rgba(0,0,0,.5))}
.fab-open .fab-note{z-index:15}
.fab-note .fab-ic{width:56px;height:56px;display:block;transition:transform 130ms ease}
.fab-note .fab-ic-open{display:none}
.fab-note[aria-expanded="true"] .fab-ic-closed{display:none}
.fab-note[aria-expanded="true"] .fab-ic-open{display:block;transform:rotate(4deg) scale(.96)}
.fab-note:hover .fab-ic-closed{transform:translateY(-2px)}
.fab-note:focus-visible{outline:3px solid var(--cyan);outline-offset:4px}
.sheet-open .fab-note{display:none}
.fab-layer{position:absolute;inset:0;z-index:14}
.fab-layer[hidden]{display:none!important}
.fab-scrim{position:absolute;inset:0;z-index:1;background:rgba(8,8,8,.8);backdrop-filter:blur(2px) saturate(.55);-webkit-backdrop-filter:blur(2px) saturate(.55);cursor:pointer}
.fab-menu{position:absolute;right:18px;bottom:198px;z-index:2;display:flex;flex-direction:column;align-items:flex-end;gap:9px}
.fab-menu[hidden]{display:none!important}
.fab-menu::before{content:"";position:absolute;right:19px;top:18px;bottom:18px;width:2px;background:rgba(245,241,232,.45);z-index:-1}
.fab-action{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0;border:0;background:transparent;cursor:pointer;transform:rotate(var(--tilt,0deg))}
.fab-action:nth-child(odd){--tilt:-1.6deg}
.fab-action:nth-child(even){--tilt:1.4deg}
.fab-action-lbl{font-family:var(--mono);font-size:9px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;background:var(--ink);color:var(--paper);border:1.5px solid var(--paper);padding:3px 7px;box-shadow:2px 2px 0 var(--red);white-space:nowrap}
.fab-action-ic{width:38px;height:38px;display:grid;place-items:center;flex:0 0 auto;background:var(--paper);color:var(--ink);border:2px solid var(--ink);border-radius:50%;box-shadow:2px 2px 0 var(--ink)}
.fab-action-ic svg{width:17px;height:17px}
.fab-action.primary .fab-action-ic{background:var(--gold);color:var(--ink);box-shadow:2px 2px 0 var(--red)}
.fab-action:hover .fab-action-ic{transform:scale(1.06)}
.fab-action:focus-visible{outline:3px solid var(--cyan);outline-offset:3px}
.fab-action:focus-visible .fab-action-ic{box-shadow:0 0 0 4px var(--ink)}
.create-sheet{position:absolute;left:12px;right:12px;top:auto;bottom:92px;max-height:680px;z-index:3;background:var(--paper);color:var(--ink);border:3px solid var(--ink);box-shadow:8px 8px 0 var(--red);transform:rotate(-.4deg);overflow-y:auto;scrollbar-width:thin;scrollbar-color:var(--gold) rgba(10,10,10,.5)}
.create-sheet[hidden]{display:none!important}
.cs-form{margin:0;display:block}
.cs-form[hidden]{display:none!important}
.cs-head{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:8px;background:var(--ink);color:var(--white);padding:8px 10px;border-bottom:3px solid var(--ink)}
.cs-head .ic{width:34px;height:34px;display:grid;place-items:center;flex:0 0 auto;background:var(--red);border:2px solid var(--paper)}
.cs-head .ic svg{width:19px;height:19px;color:var(--white)}
.cs-head .ttl{flex:1;display:flex;flex-direction:column;gap:1px;min-width:0}
.cs-kicker{font-family:var(--mono);font-size:8px;letter-spacing:.12em;color:var(--gold)}
.cs-head h3{margin:0;font-family:var(--display);font-size:22px;letter-spacing:.04em;text-transform:uppercase;line-height:1;color:var(--white)}
.cs-x{width:44px;height:44px;display:grid;place-items:center;flex:0 0 auto;background:var(--paper);color:var(--ink);border:2px solid var(--ink);font-family:var(--display);font-size:20px;line-height:1;cursor:pointer}
.cs-x:focus-visible{outline:3px solid var(--cyan);outline-offset:2px}
.cs-body{padding:10px 12px 6px;display:flex;flex-direction:column;gap:8px}
.cs-field{display:flex;flex-direction:column;gap:3px;min-width:0}
.cs-lbl{font-family:var(--mono);font-size:8.5px;letter-spacing:.08em;text-transform:uppercase;color:var(--meta-paper)}
.cs-field input[type="text"],.cs-field input[type="date"],.cs-field input[type="time"],.cs-field select,.cs-field textarea{font-family:var(--body);font-size:12.5px;color:var(--ink);background:var(--white);border:2px solid var(--ink);padding:7px 8px;min-height:44px;width:100%;box-sizing:border-box}
.cs-field textarea{min-height:58px;resize:none;line-height:1.4}
.cs-field input:focus-visible,.cs-field select:focus-visible,.cs-field textarea:focus-visible{outline:3px solid var(--cyan);outline-offset:2px}
.cs-row{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.cs-sync{display:flex;align-items:center;gap:8px;min-height:44px;background:var(--ink);color:var(--paper);border:2px solid var(--ink);box-shadow:3px 3px 0 var(--gold);padding:7px 9px;font-size:11px;line-height:1.35;cursor:pointer}
.cs-sync input{width:24px;height:24px;flex:0 0 auto;accent-color:var(--gold)}
.cs-sync b{display:block;font-family:var(--display);font-size:14px;letter-spacing:.04em;text-transform:uppercase;color:var(--gold);line-height:1.1;font-weight:400}
.cs-rel{background:rgba(10,10,10,.06);border:2px dashed var(--ink);padding:8px 9px;display:flex;flex-direction:column;gap:6px}
.cs-rel h4{margin:0;font-family:var(--mono);font-size:8.5px;letter-spacing:.1em;text-transform:uppercase;color:var(--ink)}
.cs-foot{display:flex;align-items:center;gap:8px;justify-content:flex-end;padding:6px 12px 10px}
.cs-status{flex:1;font-family:var(--mono);font-size:8px;letter-spacing:.04em;text-transform:uppercase;color:var(--red-deep)}
.cs-foot .m-btn{min-height:44px;font-size:12px;padding:8px 13px}
.cs-hint{margin:0;padding:0 12px 12px;font-family:var(--mono);font-size:8px;letter-spacing:.03em;line-height:1.45;color:var(--meta-paper);text-transform:uppercase}
${ANIM_CSS}
/* centre hub menu expanded: 3×2 cut-corner plates over a dark scrim */
.lane-more{margin:0;font-family:var(--mono);font-size:8.5px;letter-spacing:.04em;text-transform:uppercase;color:var(--meta-paper)}
.phone .hub-layer{position:absolute;inset:0;z-index:8}
.phone .hub-scrim{position:absolute;inset:0;z-index:1;background:rgba(8,8,8,.8);backdrop-filter:blur(2px) saturate(.55);-webkit-backdrop-filter:blur(2px) saturate(.55);cursor:pointer}
.phone .hub-menu{position:absolute;left:12px;right:12px;bottom:120px;z-index:2;display:grid;grid-template-columns:repeat(3,1fr);gap:9px 8px}
.phone .hub-plate{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-height:64px;padding:8px 4px 7px;background:var(--paper);color:var(--ink);border:2px solid var(--ink);clip-path:polygon(0 0,calc(100% - 10px) 0,100% 10px,100% 100%,10px 100%,0 calc(100% - 10px));box-shadow:4px 4px 0 var(--ink);font-family:var(--display);font-size:14px;letter-spacing:.04em;line-height:1;text-transform:uppercase;cursor:pointer;text-decoration:none;text-align:center;transform:rotate(-.7deg)}
.phone .hub-plate:nth-child(3n+2){transform:rotate(.7deg)}
.phone .hub-plate svg{width:22px;height:22px;flex:0 0 auto}
.phone .hub-plate.red{background:var(--red);color:var(--white);box-shadow:4px 4px 0 var(--gold)}
.phone .hub-plate.ink{background:var(--ink);color:var(--paper);border-color:var(--paper);box-shadow:4px 4px 0 var(--red)}
.phone .hub-plate.ink svg{color:var(--gold)}
.phone .hub-plate:hover{transform:translateY(-2px) rotate(0deg)}
.phone .hub-plate:focus-visible{outline:3px solid var(--cyan);outline-offset:3px;box-shadow:0 0 0 5px var(--ink)}
/* locked Mementos nav + FAB inside phone */
.phone .m-nav{position:absolute;left:0;right:0;bottom:0;z-index:12}
.phone .p-fab{position:absolute;right:14px;bottom:128px;z-index:5;width:56px;height:56px}
.phone .p-fab svg{width:24px;height:24px;color:var(--white)}
.phone .p-fab .m-fab__spark{color:var(--gold)}
@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}
`;

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Mementos — Final proposal v2: all mobile views</title>
<style>
${BASE}
${assetCss}
${CSS}
</style>
</head>
<body>
<main class="wrap">
  <header class="head">
    <div class="letter" aria-hidden="true">A</div>
    <div>
      <p class="kicker">Mementos · Final proposal v2 · all mobile views · 2026-12-31</p>
      <span class="final-tag">Final v2 proposal · mobile atlas</span>
      <h1 class="h1">Every view, <em>one atlas</em></h1>
      <p class="intro"><b>All thirteen Mementos mobile scenes in the new system.</b> Each phone has its own portrait backdrop, cut-paper chrome and clear hierarchy: page sticker, one primary card or command menu, secondary strips, locked 80px nav with the floating red focus circle and 68px ink cut-out, and the expanded centre hub (3×2 plates over a dark scrim). The last navbar slot is the current hub destination; the hub lists only the sections outside the navbar, so Notes leaves the grid while it owns that slot and returns to it when another section replaces it. On Notes, the FAB switches from a red plus plate to an ink X plate when opened and fans out a smaller typed create menu (Quick note, Note, Checklist, Task, Reminder, Study card) — Task/Reminder set date + time and sync to Calendar, and every type relates to a Project / Notebook plus tags.</p>
    </div>
    <aside class="note">
      <b>Try it</b>
      <p>Switch tabs in each phone's nav; press <kbd>Menu</kbd> to open the hub over a dark scrim — only the plates or the navbar are clickable and tapping outside closes it. Pick a hub section (e.g. Projects): it replaces Notes in the last navbar slot and stays focused; open Menu again and Notes is now in the grid. On Notes, tap the red plus FAB to see the ink X open state and the typed create menu; pick Task or Reminder to see date/time → Calendar sync and relations.</p>
    </aside>
  </header>
  <ul class="moves" aria-label="What this atlas covers">
    <li>13 scenes · 390×844</li>
    <li>Per-page backdrops + scrims</li>
    <li>Locked floating-focus nav</li>
    <li>Quick-note FAB on Notes only</li>
    <li>FAB speed-dial: 6 create types</li>
    <li>Calendar sync + Project/Notebook/tags</li>
    <li>Profile command menu</li>
    <li>Study FSRS + 7 modes</li>
    <li>Projects Kanban lanes</li>
    <li>Calendar fixed grid + notes scroll</li>
    <li>Centre hub 3×2 menu + scrim</li>
  </ul>

  <h2 class="sr-only">Mobile views atlas</h2>
  <section class="atlas" aria-label="All mobile views">
    ${scenes.join('\n')}
  </section>

  <footer class="foot">
    <span>design/mementos-p5/28-mobile-all-views.html · generated by build-mobile-atlas.mjs · assets: backgrounds, icons, sticker text, calendar digits, numbers, decor, CSS</span>
    <span>Local assets only · no external URLs</span>
  </footer>
</main>
<script>
(function () {
  // Centre hub menu: hub opens 3×2 plates over a scrim; the chosen section takes the last navbar slot and Notes moves into the hub.
  var HUB_ORDER = { projects: 1, knowledge: 2, calendar: 3, profile: 4, capture: 5, workspace: 6 };
  document.querySelectorAll('.phone').forEach(function (phone) {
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
    phone.dataset.slotDest = slotDest;
    phone.dataset.prevNav = slotDest;
    var bgEls = Array.prototype.slice.call(phone.querySelectorAll('.p-content, .p-fab'));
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
      bgEls.forEach(function (el) { el.inert = open; });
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
      if (!plateByDest[dest]) return false;
      if (dest === slotDest) return true;
      var plate = plateByDest[dest];
      var svg = plate.querySelector('svg');
      var label = plate.querySelector('span').textContent;
      slotEl.innerHTML = (svg ? svg.outerHTML : '') + '<span class="m-nav__label">' + label + '</span>';
      slotEl.setAttribute('data-nav-id', dest);
      slotEl.setAttribute('href', '#' + dest);
      slotDest = dest;
      phone.dataset.slotDest = dest;
      phone.dataset.prevNav = dest;
      syncPlates();
      return true;
    }
    syncPlates();
    if (!layer.hidden) {
      phone.classList.add('hub-open');
      hubBtn.setAttribute('aria-expanded', 'true');
      bgEls.forEach(function (el) { el.inert = true; });
    }
    hubBtn.addEventListener('click', function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      setOpen(layer.hidden, !layer.hidden);
    });
    layer.querySelector('[data-hub-close]').addEventListener('click', function () { setOpen(false, true); });
    plates.forEach(function (p) {
      p.addEventListener('click', function (ev) {
        ev.preventDefault();
        var dest = p.getAttribute('data-dest');
        if (dest === 'capture') {
          setOpen(false, false);
          var t = nav.querySelector('[aria-current="page"]') || slotEl;
          if (t) t.focus();
          return;
        }
        setSlot(dest);
        setOpen(false, false);
        setCurrent(slotEl);
        slotEl.focus();
      });
    });
    nav.addEventListener('click', function (ev) {
      var item = ev.target.closest('[data-nav-id]');
      if (!item || !nav.contains(item) || item === hubBtn) return;
      if (item.tagName === 'A') ev.preventDefault();
      setCurrent(item);
      phone.dataset.prevNav = item.getAttribute('data-nav-id');
      if (item === slotEl) phone.dataset.slotDest = slotEl.getAttribute('data-nav-id');
      if (!layer.hidden) setOpen(false, false);
    });
    phone.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && !layer.hidden) { ev.preventDefault(); setOpen(false, true); }
    });
  });
  // Interactive mobile calendar (default remaining from today, day filter, month toggle, prev/next month).
${calendarMobileJs({ rootSel: '.phone' })}
  // Notes FAB: closed red plus plate ↔ ink X plate; speed-dial typed create menu; sheet forms with Calendar sync + relations.
  document.querySelectorAll('.phone').forEach(function (phone) {
    var fabBtn = phone.querySelector('[data-fab-btn]');
    var fabLayer = phone.querySelector('[data-fab-layer]');
    if (!fabBtn || !fabLayer) return;
    var fabMenu = fabLayer.querySelector('.fab-menu');
    var sheet = fabLayer.querySelector('.create-sheet');
    var forms = Array.prototype.slice.call(fabLayer.querySelectorAll('.cs-form'));
    var bgEls = Array.prototype.slice.call(phone.querySelectorAll('.p-content'));
    function setFab(open) {
      fabBtn.setAttribute('aria-expanded', String(open));
      fabBtn.setAttribute('aria-label', open ? 'Close create menu' : 'Create new');
      phone.classList.toggle('fab-open', open);
    }
    function closeAll(refocus) {
      fabLayer.hidden = true;
      fabMenu.hidden = true;
      sheet.hidden = true;
      phone.classList.remove('sheet-open');
      bgEls.forEach(function (el) { el.inert = false; });
      setFab(false);
      if (refocus) fabBtn.focus();
    }
    function openMenu() {
      fabLayer.hidden = false;
      fabMenu.hidden = false;
      sheet.hidden = true;
      phone.classList.remove('sheet-open');
      bgEls.forEach(function (el) { el.inert = true; });
      setFab(true);
      var first = fabMenu.querySelector('.fab-action');
      if (first) first.focus();
    }
    function openSheet(type) {
      fabLayer.hidden = false;
      fabMenu.hidden = true;
      sheet.hidden = false;
      phone.classList.add('sheet-open');
      bgEls.forEach(function (el) { el.inert = true; });
      setFab(true);
      var target = forms.filter(function (f) { return f.getAttribute('data-cs-type') === type; })[0];
      forms.forEach(function (f) { f.hidden = f !== target; });
      if (target) { var first = target.querySelector('input, textarea, select'); if (first) first.focus(); }
    }
    if (!fabLayer.hidden) {
      bgEls.forEach(function (el) { el.inert = true; });
      if (!sheet.hidden) phone.classList.add('sheet-open');
      setFab(true);
    }
    fabBtn.addEventListener('click', function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      if (fabLayer.hidden) openMenu(); else closeAll(true);
    });
    fabLayer.addEventListener('click', function (ev) {
      if (ev.target.closest('[data-fab-close]')) { ev.preventDefault(); closeAll(true); }
    });
    fabLayer.querySelectorAll('[data-fab-action]').forEach(function (b) {
      b.addEventListener('click', function () { openSheet(b.getAttribute('data-fab-action')); });
    });
    forms.forEach(function (form) {
      form.addEventListener('submit', function (ev) { ev.preventDefault(); closeAll(true); });
    });
    phone.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && !fabLayer.hidden) { ev.preventDefault(); closeAll(true); }
    });
  });
  // Study reveal answer toggle.
  var reveal = document.getElementById('stReveal');
  var answer = document.getElementById('stAnswer');
  if (reveal && answer) {
    reveal.addEventListener('click', function () {
      var open = answer.hidden;
      answer.hidden = !open;
      reveal.setAttribute('aria-expanded', String(open));
      reveal.textContent = open ? 'Hide answer' : 'Reveal answer';
    });
  }
  // Profile phone command tabs -> separate detail block.
  var pf = document.querySelector('.scene .pf-panels');
  if (pf) {
    var tabs = Array.prototype.slice.call(document.querySelectorAll('[data-mp-tab]'));
    var panels = Array.prototype.slice.call(pf.querySelectorAll('[data-mp-panel]'));
    function select(id, focus) {
      tabs.forEach(function (t) {
        var on = t.getAttribute('data-mp-tab') === id;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        if (on && focus) t.focus();
      });
      panels.forEach(function (p) { p.hidden = p.getAttribute('data-mp-panel') !== id; });
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { select(t.getAttribute('data-mp-tab'), false); });
      t.addEventListener('keydown', function (ev) {
        var n = null;
        if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') n = (i + 1) % tabs.length;
        else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') n = (i - 1 + tabs.length) % tabs.length;
        else if (ev.key === 'Home') n = 0;
        else if (ev.key === 'End') n = tabs.length - 1;
        if (n !== null) { ev.preventDefault(); select(tabs[n].getAttribute('data-mp-tab'), true); }
      });
    });
  }
})();
</script>
</body>
</html>
`;
writeFileSync(join(DESIGN, '28-mobile-all-views.html'), html);
console.log('wrote 28-mobile-all-views.html', html.length);
