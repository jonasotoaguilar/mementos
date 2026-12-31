#!/usr/bin/env node
// Builds artboard 29 — Profile v2: P5 Confidant dossier + command-menu detail (web + mobile).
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
function avatarSvg(prefix) {
  const ht = `pfht-${prefix}`;
  const dots = `pfdots-${prefix}`;
  const clip = `pfclip-${prefix}`;
  return `<svg viewBox="0 0 320 320" class="pf-avatar-svg" role="img" aria-label="Cut-paper profile portrait of A. Rivera">
  <defs>
    <pattern id="${ht}" width="10" height="10" patternUnits="userSpaceOnUse"><circle cx="5" cy="5" r="2.3" fill="#0a0a0a"/></pattern>
    <pattern id="${dots}" width="11" height="11" patternUnits="userSpaceOnUse"><circle cx="5" cy="5" r="2.4" fill="#e60012"/></pattern>
    <clipPath id="${clip}"><rect width="320" height="320"/></clipPath>
  </defs>
  <g clip-path="url(#${clip})">
    <rect width="320" height="320" fill="#f5f1e8"/>
    <polygon points="0,0 320,0 320,96 46,150 0,126" fill="#e60012"/>
    <polygon points="196,0 320,0 320,320 236,320" fill="url(#${ht})" opacity=".55"/>
    <polygon points="0,246 104,320 0,320" fill="#0a0a0a"/>
    <circle cx="268" cy="262" r="46" fill="#ffd23f"/>
    <g fill="#0a0a0a" stroke="#f5f1e8" stroke-width="10" stroke-linejoin="round" paint-order="stroke">
      <path d="M40 320 L58 254 Q70 222 118 210 L150 198 L174 198 L206 210 Q252 222 264 254 L280 320 Z"/>
      <path d="M138 180 L184 180 L188 216 L134 216 Z"/>
      <path d="M100 120 L84 56 L128 78 L152 32 L178 76 L224 50 L206 112 Q212 170 178 198 Q160 210 140 198 Q106 178 100 120 Z"/>
    </g>
    <path d="M126 124 L172 106 L194 134 L182 180 L146 192 L118 166 Z" fill="#f5f1e8"/>
    <path d="M116 100 L174 82 L164 130 L140 120 Z" fill="#0a0a0a"/>
    <polygon points="104,152 208,126 210,140 106,166" fill="#e60012"/>
    <polygon points="132,144 180,134 182,143 134,153" fill="#0a0a0a"/>
    <path d="M256 64 L263 82 L281 89 L263 96 L256 114 L249 96 L231 89 L249 82 Z" fill="#ffd23f" stroke="#0a0a0a" stroke-width="3"/>
    <rect x="0" y="214" width="96" height="40" fill="url(#${dots})"/>
  </g>
  <rect x="1.5" y="1.5" width="317" height="317" fill="none" stroke="#0a0a0a" stroke-width="3"/>
</svg>`;
}

const MENU = [
  ['identity', 'Identity', 'profile', 'name · birth · age'],
  ['attributes', 'Attributes', 'star', '5 skills'],
  ['progression', 'Progression', 'spark', 'LV 12 · XP'],
  ['medals', 'Medals', 'flag', '3 of 5'],
  ['ledger', 'Ledger', 'list', 'recent XP'],
];
const SKILLS = [['Knowledge', 72, 'R3'], ['Recall', 58, 'R2'], ['Practice', 64, 'R2'], ['Craft', 46, 'R2'], ['Consistency', 81, 'R3']];
const MEDALS = [['First light', 'Unlocked · Jan 2026'], ['7-day scholar', 'Unlocked · Feb 2026'], ['Clean sweep', 'Unlocked · Nov 2026'], ['30-day streak', 'Locked · 18 / 30'], ['Scribe', 'Locked · LV 13']];
const LEDGER = [['Wed 31 · 08:42', 'Review · Easy', '+12 XP', 'gold'], ['Tue 30 · 17:10', 'Ticket done · L', '+50 XP', ''], ['Tue 30 · 08:05', 'Review · Good', '+8 XP', 'gold'], ['Tue 30 · 08:04', 'Review · Again', '0 XP', ''], ['Mon 29 · 19:00', 'Planned session', '+20 XP', 'gold']];

function facts(scope) {
  return `<dl class="pf-facts">
    <div><dt>Display name</dt><dd data-pf-name>${scope === 'm' ? 'A. Rivera' : 'A. Rivera'}</dd></div>
    <div><dt>Handle</dt><dd data-pf-handle>@arivera</dd></div>
    <div><dt>Birthday</dt><dd data-pf-bday>14 March 1996</dd></div>
    <div><dt>Age</dt><dd data-pf-age>30 <span class="pf-faint">(derived)</span></dd></div>
    <div><dt>Timezone</dt><dd data-pf-tz>Buenos Aires · GMT−3</dd></div>
    <div><dt>Member since</dt><dd>Jan 2026</dd></div>
  </dl>
  <p class="pf-hint">Birthday derives the age automatically. Everything here is private to this workspace and editable at any time.</p>
  <div class="pf-actions"><button class="m-btn" type="button" data-pf-edit>${inlineSvg('icons/edit.svg', 'pf-btn-ic')}Edit profile</button><span class="mini-tag paper">SAVED · LOCAL</span></div>`;
}
function panelBody(id, scope) {
  if (id === 'identity') return facts(scope);
  if (id === 'attributes') {
    return `<p class="pf-lead">Five skill attributes earned from the append-only XP ledger — rank reflects effort, never mastery.</p>
      <ul class="pf-skills">${SKILLS.map(([name, val, rank]) => `<li><b>${name}</b><span class="pf-rank">${rank}</span><span class="pf-sbar"><i style="width:${val}%"></i></span><em>${val}</em></li>`).join('')}</ul>
      <p class="pf-hint">Recall XP: Again 0 · Hard 4 · Good 8 · Easy 12. No XP for time spent or opening notes.</p>`;
  }
  if (id === 'progression') {
    return `<div class="pf-lvrow"><span class="pf-big">${inlineSvg('numbers/ink-1.svg')}${inlineSvg('numbers/ink-2.svg')}</span><div class="pf-lvmeta"><b>LV 12 → 13 · Seeker</b><span class="mono">1,240 / 1,480 XP · 240 to go</span><span class="pf-xpbar"><i style="width:72%"></i></span></div><span class="pf-streak">4-DAY<br>STREAK</span></div>
      <p class="pf-hint">Level curve 100 + 50(L−1) + 10(L−1)². No penalties for missed days; progression can be turned off in Settings.</p>`;
  }
  if (id === 'medals') {
    return `<ul class="pf-medals">${MEDALS.map(([name, meta], i) => `<li class="${i < 3 ? 'on' : 'off'}"><span class="pf-medal-ic">${inlineSvg(i < 3 ? 'decor/spark-gold.svg' : 'icons/star.svg')}</span><b>${name}</b><span>${meta}</span></li>`).join('')}</ul>`;
  }
  return `<ul class="pf-ledger">${LEDGER.map(([when, src, xp, cls]) => `<li><span class="mono">${when}</span><b>${src}</b><em class="${cls}">${xp}</em></li>`).join('')}</ul>
    <p class="pf-hint">Append-only · awards idempotent · agents never self-claim XP.</p>`;
}

function profileBlock(scope) {
  const tabs = MENU.map(([id, label, icon, meta], i) => `<button class="pf-tab${i === 0 ? ' is-active' : ''}" type="button" role="tab" id="${scope}-tab-${id}" aria-controls="${scope}-panel-${id}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}" data-pf-tab="${id}">${inlineSvg(`icons/${icon}.svg`, 'pf-tab-ic')}<span class="pf-tab-txt"><b>${label}</b><em>${meta}</em></span></button>`).join('');
  const panels = MENU.map(([id, label], i) => `<section class="pf-panel" role="tabpanel" id="${scope}-panel-${id}" aria-labelledby="${scope}-tab-${id}"${i === 0 ? '' : ' hidden'} data-pf-panel="${id}">
    <header class="pf-panel-head"><h3>${label}</h3><span class="pf-panel-meta">${id === 'identity' ? 'PROFILE DATA' : id === 'attributes' ? 'SKILLS' : id === 'progression' ? 'LEVEL' : id === 'medals' ? 'AWARDS' : 'XP LOG'}</span></header>
    <div class="pf-panel-body">${panelBody(id, scope)}</div>
  </section>`).join('');
  return `<div class="pf-app" data-pf>
    <div class="pf-menu" role="tablist" aria-orientation="vertical" aria-label="Profile sections">${tabs}</div>
    <div class="pf-detail">${panels}</div>
  </div>`;
}

const BASE = `
*,*::before,*::after{box-sizing:border-box}
[hidden]{display:none!important}
:root{--ink:#0a0a0a;--paper:#f5f1e8;--white:#fff;--red:#e60012;--red-deep:#b00010;--cyan:#35ddf0;--gold:#ffd23f;--meta-paper:#5a5752;--meta-ink:#b8b4ab;--display:Impact,"Haettenschweiler","Arial Narrow Bold","Arial Black",sans-serif;--serif:Georgia,"Times New Roman",serif;--body:system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;--mono:"Courier New",ui-monospace,SFMono-Regular,Menlo,monospace}
html,body{margin:0;padding:0}
body{background:var(--ink);color:var(--paper);font-family:var(--body);font-size:15px;line-height:1.5}
:focus-visible{outline:3px solid var(--cyan);outline-offset:2px;box-shadow:0 0 0 2px var(--ink)}
code{font-family:var(--mono);font-size:12px;color:var(--red-deep)}
.intro code,.mz-note code{color:var(--gold)}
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
h2.sec{font-family:var(--display);font-size:26px;letter-spacing:.05em;text-transform:uppercase;margin:26px 0 10px;display:flex;align-items:center;gap:12px}
h2.sec::after{content:"";flex:1;height:2px;background:var(--red);transform:skewX(-24deg)}
.mini-tag{font-family:var(--mono);font-size:10px;font-weight:700;letter-spacing:.06em;background:var(--ink);color:var(--paper);padding:3px 7px;white-space:nowrap}
.mini-tag.gold{background:var(--gold);color:var(--ink)}
.mini-tag.red{background:var(--red);color:var(--white)}
.mini-tag.paper{background:var(--paper);color:var(--ink);border:1.5px solid var(--ink)}
.mono{font-family:var(--mono);font-size:11px;letter-spacing:.04em;text-transform:uppercase}
`;

const CSS = `
/* Desktop stage */
.pf-stage{position:relative;width:1360px;height:880px;margin:16px auto 0;border:2px solid var(--paper);overflow:hidden;background:#0a0a0a;box-shadow:8px 8px 0 var(--red)}
.pf-bg{position:absolute;inset:0;background:url('../../assets/backgrounds/bg-profile-burst-wide.png') center/cover no-repeat}
.pf-veil{position:absolute;inset:0;background:linear-gradient(90deg,rgba(10,10,10,.95) 0%,rgba(10,10,10,.86) 36%,rgba(10,10,10,.34) 70%,rgba(10,10,10,.52) 100%)}
.pf-slash{position:absolute;left:0;right:0;top:0;height:100%;background:linear-gradient(118deg,transparent 0 62%,rgba(230,0,18,.55) 62% 70%,transparent 70% 100%);opacity:.55;pointer-events:none}
.pf-desk{position:relative;z-index:2;height:100%;display:grid;grid-template-columns:446px 1fr;gap:20px;padding:18px 22px 16px}
.pf-id{position:relative;display:flex;flex-direction:column;min-width:0}
.pf-id-top{display:flex;align-items:center;gap:10px;margin-bottom:8px}
.pf-plate{display:inline-block;background:var(--ink);color:var(--paper);border:2px solid var(--paper);box-shadow:4px 4px 0 var(--red);font-family:var(--display);font-size:13px;letter-spacing:.1em;text-transform:uppercase;padding:5px 10px;transform:rotate(-1.5deg)}
.pf-photo{position:relative;width:330px;margin:2px 0 0 6px;transform:rotate(-2deg);border:3px solid var(--paper);box-shadow:10px 10px 0 var(--red);background:var(--paper)}
.pf-avatar-svg{display:block;width:100%;height:auto}
.pf-photo-cap{position:absolute;left:-14px;bottom:-18px;background:var(--ink);color:var(--white);border:2px solid var(--paper);box-shadow:4px 4px 0 var(--gold);padding:6px 12px 5px;transform:rotate(2deg) skewX(-6deg)}
.pf-photo-cap b{font-family:var(--display);font-size:21px;letter-spacing:.05em;text-transform:uppercase;line-height:1}
.pf-photo-cap span{display:block;font-family:var(--mono);font-size:9.5px;letter-spacing:.1em;color:var(--gold);margin-top:2px}
.pf-goldstar{position:absolute;right:26px;top:26px;width:52px;height:52px;color:var(--gold);transform:rotate(12deg);filter:drop-shadow(3px 3px 0 var(--ink))}
.pf-name{margin:26px 0 0;font-family:var(--display);font-size:56px;line-height:.9;letter-spacing:.02em;text-transform:uppercase;color:var(--white);text-shadow:4px 4px 0 var(--red),8px 8px 0 rgba(10,10,10,.6);transform:rotate(-1deg)}
.pf-handle{font-family:var(--mono);font-size:12px;letter-spacing:.1em;color:var(--gold);margin:8px 0 0 4px;text-transform:uppercase}
.pf-chips{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 0 2px}
.pf-chip{background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:4px 4px 0 var(--ink);padding:6px 10px;font-size:12.5px;line-height:1.25;transform:rotate(-.8deg)}
.pf-chip:nth-child(2n){transform:rotate(.9deg)}
.pf-chip b{display:block;font-family:var(--mono);font-size:9px;letter-spacing:.1em;text-transform:uppercase;color:var(--red-deep)}
.pf-id-actions{display:flex;align-items:center;gap:10px;margin-top:16px;flex-wrap:wrap}
.pf-id-actions .m-btn{min-height:44px;font-size:14px}
.pf-btn-ic{width:18px;height:18px;margin-right:6px;vertical-align:-3px}
.pf-privacy{font-family:var(--mono);font-size:9.5px;letter-spacing:.07em;text-transform:uppercase;color:var(--meta-ink);margin:10px 0 0 2px}

/* Right command side */
.pf-cmd{display:flex;flex-direction:column;min-width:0}
.pf-banner{display:flex;align-items:center;gap:12px;background:var(--ink);color:var(--white);border:3px solid var(--paper);box-shadow:0 0 0 3px var(--ink),6px 6px 0 var(--gold);padding:8px 16px 7px;transform:rotate(-1.1deg);position:relative;align-self:flex-start}
.pf-banner::after{content:"";position:absolute;left:26px;bottom:-15px;width:0;height:0;border-left:16px solid transparent;border-right:10px solid var(--paper);border-top:14px solid var(--paper);transform:skewX(-18deg)}
.pf-banner h2{margin:0;font-family:var(--display);font-size:31px;letter-spacing:.04em;text-transform:uppercase;line-height:1}
.pf-banner h2 em{color:var(--red);font-style:normal}
.pf-banner .spark{width:26px;height:26px;color:var(--gold);flex:0 0 auto}
.pf-banner .mini-tag{margin-left:6px}
.pf-app{display:grid;grid-template-columns:292px 1fr;gap:18px;margin-top:16px;flex:1;min-height:0;align-items:start}

/* Command menu */
.pf-menu{display:flex;flex-direction:column;gap:10px}
.pf-tab{display:flex;align-items:center;gap:10px;min-height:52px;padding:7px 12px 7px 8px;background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:5px 5px 0 var(--ink);cursor:pointer;text-align:left;transform:rotate(-.9deg) skewX(-5deg);font-family:var(--display);position:relative;transition:transform 130ms ease,background-color 130ms ease}
.pf-tab:nth-child(2n){transform:rotate(.8deg) skewX(-5deg);margin-left:12px}
.pf-tab:hover{transform:rotate(0deg) skewX(-5deg) translateX(4px);background:var(--white)}
.pf-tab-ic{width:32px;height:32px;padding:6px;flex:0 0 auto;background:var(--red);color:var(--white);border:2px solid var(--ink);transform:skewX(5deg);box-sizing:border-box}
.pf-tab-txt{display:flex;flex-direction:column;gap:2px;min-width:0;transform:skewX(5deg)}
.pf-tab-txt b{font-size:21px;line-height:1;letter-spacing:.04em;text-transform:uppercase;font-weight:400}
.pf-tab-txt em{font-family:var(--mono);font-size:9.5px;font-style:normal;letter-spacing:.06em;text-transform:uppercase;opacity:.78}
.pf-tab.is-active{background:var(--red);color:var(--white);border-color:var(--ink);box-shadow:0 0 0 3px var(--cyan),6px 6px 0 var(--gold);transform:rotate(0deg) skewX(-5deg) translateX(6px);z-index:2}
.pf-tab.is-active .pf-tab-ic{background:var(--ink);color:var(--gold);border-color:var(--paper)}
.pf-tab.is-active .pf-tab-txt em{opacity:1;color:var(--white)}
.pf-menu-tip{margin-top:6px;background:rgba(10,10,10,.9);border:2px solid var(--paper);box-shadow:4px 4px 0 var(--red);padding:9px 11px;font-size:12px;color:var(--meta-ink);line-height:1.45;transform:rotate(.6deg)}
.pf-menu-tip b{display:block;font-family:var(--display);font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--gold);margin-bottom:2px}
.pf-menu-tip kbd{font-family:var(--mono);font-size:10px;color:var(--paper);border:1.5px solid var(--meta-ink);padding:0 4px;margin:0 1px}

/* Detail block */
.pf-detail{position:relative;min-width:0}
.pf-panel{background:var(--paper);color:var(--ink);border:3px solid var(--ink);box-shadow:8px 8px 0 var(--red);transform:rotate(.4deg);min-height:400px;position:relative}
.pf-panel::before{content:"";position:absolute;right:-12px;top:36px;width:4px;height:120px;background:var(--red);transform:rotate(8deg);opacity:.9}
.pf-panel-head{display:flex;align-items:center;justify-content:space-between;gap:10px;background:var(--ink);color:var(--white);padding:8px 14px;border-bottom:3px solid var(--ink)}
.pf-panel-head h3{margin:0;font-family:var(--display);font-size:27px;letter-spacing:.05em;text-transform:uppercase;line-height:1;color:var(--white)}
.pf-panel-meta{font-family:var(--mono);font-size:10px;letter-spacing:.1em;color:var(--gold);border:1.5px solid var(--gold);padding:2px 7px;transform:rotate(-2deg);background:var(--ink)}
.pf-panel-body{padding:14px 16px 15px}
.pf-lead{margin:0 0 10px;font-family:var(--serif);font-style:italic;font-size:16.5px;line-height:1.3;color:var(--ink)}
.pf-facts{display:grid;grid-template-columns:1fr 1fr;gap:8px 18px;margin:0}
.pf-facts div{border-bottom:1px dashed rgba(90,87,82,.45);padding-bottom:6px}
.pf-facts dt{font-family:var(--mono);font-size:9.5px;letter-spacing:.09em;text-transform:uppercase;color:var(--meta-paper)}
.pf-facts dd{margin:2px 0 0;font-size:15px;font-weight:700;line-height:1.25}
.pf-faint{font-weight:400;font-size:12px;color:var(--meta-paper)}
.pf-hint{margin:11px 0 0;font-size:12.5px;line-height:1.45;color:var(--meta-paper)}
.pf-actions{display:flex;align-items:center;gap:10px;margin-top:12px;flex-wrap:wrap}
.pf-actions .m-btn{min-height:44px;font-size:14px}
.pf-skills{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:9px}
.pf-skills li{display:flex;align-items:center;gap:10px;font-size:13.5px}
.pf-skills b{min-width:96px;font-weight:700}
.pf-rank{font-family:var(--mono);font-size:10px;color:var(--red-deep);border:1.5px solid var(--ink);padding:1px 4px;transform:rotate(-2deg)}
.pf-sbar{flex:1;height:14px;border:2px solid var(--ink);background:rgba(10,10,10,.1);padding:1px;display:block}
.pf-sbar i{display:block;height:100%;background:var(--red)}
.pf-skills em{font-family:var(--mono);font-size:11px;font-style:normal;min-width:24px;text-align:right}
.pf-lvrow{display:flex;align-items:center;gap:14px;flex-wrap:wrap}
.pf-big{display:flex;align-items:center;flex:0 0 auto}
.pf-big svg{height:84px;width:auto}
.pf-lvmeta{flex:1;min-width:160px;display:flex;flex-direction:column;gap:3px}
.pf-lvmeta b{font-family:var(--display);font-size:20px;letter-spacing:.04em;text-transform:uppercase;line-height:1}
.pf-lvmeta .mono{color:var(--meta-paper);font-size:10.5px}
.pf-xpbar{display:block;height:16px;border:2px solid var(--ink);background:var(--ink);padding:2px;margin-top:3px}
.pf-xpbar i{display:block;height:100%;background:var(--gold)}
.pf-streak{flex:0 0 auto;background:var(--red);color:var(--white);border:2px solid var(--ink);box-shadow:3px 3px 0 var(--ink);font-family:var(--display);font-size:13px;letter-spacing:.06em;text-align:center;line-height:1.1;padding:6px 9px;transform:rotate(3deg)}
.pf-medals{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,1fr);gap:9px}
.pf-medals li{border:2px solid var(--ink);padding:9px 9px 8px;display:flex;flex-direction:column;gap:3px;background:var(--white);box-shadow:3px 3px 0 var(--ink);min-height:96px}
.pf-medals li.on{background:var(--ink);color:var(--paper);box-shadow:3px 3px 0 var(--gold)}
.pf-medals li.off{background:repeating-linear-gradient(135deg,rgba(10,10,10,.07) 0 6px,transparent 6px 12px);color:var(--meta-paper);box-shadow:3px 3px 0 var(--meta-paper)}
.pf-medal-ic{width:24px;height:24px;color:var(--gold);display:block}
.pf-medals b{font-family:var(--display);font-size:15px;letter-spacing:.04em;text-transform:uppercase;line-height:1.05}
.pf-medals span{font-family:var(--mono);font-size:9px;letter-spacing:.04em;text-transform:uppercase;line-height:1.35}
.pf-ledger{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
.pf-ledger li{display:flex;align-items:baseline;gap:10px;border-bottom:1px dashed rgba(90,87,82,.45);padding-bottom:6px;font-size:13px}
.pf-ledger .mono{color:var(--meta-paper);min-width:112px;font-size:10px}
.pf-ledger b{flex:1;font-weight:700}
.pf-ledger em{font-family:var(--mono);font-size:11.5px;font-style:normal;font-weight:700}
.pf-ledger em.gold{color:var(--red-deep);background:var(--gold);padding:0 4px}
.pf-string{display:flex;align-items:center;gap:12px;margin-top:14px;background:var(--ink);color:var(--paper);border:2px solid var(--paper);box-shadow:5px 5px 0 var(--red);padding:8px 12px;transform:rotate(-.8deg)}
.pf-string .k{font-family:var(--mono);font-size:9.5px;letter-spacing:.12em;color:var(--gold);text-transform:uppercase;white-space:nowrap}
.pf-string b{font-family:var(--display);font-size:18px;letter-spacing:.05em;text-transform:uppercase;line-height:1;white-space:nowrap}
.pf-string .track{flex:1;height:12px;border:2px solid var(--paper);padding:1px;min-width:60px}
.pf-string .track i{display:block;height:100%;width:72%;background:var(--gold)}
.pf-string .goto{font-family:var(--display);font-size:16px;color:var(--white);background:var(--red);padding:4px 9px 3px;border:2px solid var(--ink);transform:skewX(-8deg)}

/* Edit dialog */
.pf-dialog{position:absolute;inset:0;z-index:20;display:grid;place-items:center;background:rgba(10,10,10,.84);backdrop-filter:blur(5px) saturate(.7)}
.pf-dialog-card{width:560px;background:var(--paper);color:var(--ink);border:3px solid var(--ink);box-shadow:10px 10px 0 var(--red);transform:rotate(-.4deg);position:relative}
.pf-dialog-card::before{content:"";position:absolute;right:-14px;top:-14px;width:46px;height:46px;background:var(--gold);border:2px solid var(--ink);transform:rotate(8deg);z-index:-1}
.pf-dialog-head{display:flex;align-items:center;justify-content:space-between;gap:10px;background:var(--ink);color:var(--white);padding:9px 14px}
.pf-dialog-head h3{margin:0;font-family:var(--display);font-size:25px;letter-spacing:.05em;text-transform:uppercase;line-height:1}
.pf-dialog-head .mini-tag{background:var(--gold);color:var(--ink)}
.pf-form{display:grid;grid-template-columns:1fr 1fr;gap:10px 14px;padding:14px 16px 4px}
.pf-form label{display:flex;flex-direction:column;gap:4px;font-family:var(--mono);font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:var(--meta-paper)}
.pf-form input,.pf-form select,.pf-form textarea{font-family:var(--body);font-size:14px;color:var(--ink);background:var(--white);border:2px solid var(--ink);padding:8px 10px;min-height:44px;box-shadow:3px 3px 0 var(--ink)}
.pf-form textarea{min-height:64px;resize:none}
.pf-form .full{grid-column:1/-1}
.pf-form input:focus-visible,.pf-form select:focus-visible,.pf-form textarea:focus-visible{outline:3px solid var(--cyan);outline-offset:2px}
.pf-dialog-foot{display:flex;align-items:center;justify-content:flex-end;gap:10px;padding:10px 16px 14px;border-top:2px dashed rgba(90,87,82,.4);margin-top:10px}
.pf-dialog-foot .m-btn{min-height:44px;font-size:14px}
.pf-status{flex:1;font-family:var(--mono);font-size:10.5px;letter-spacing:.05em;color:var(--red-deep);text-transform:uppercase}
.pf-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}

/* Mobile */
.mobile-zone{display:grid;grid-template-columns:390px 1fr;gap:32px;align-items:start;margin-top:10px}
.pf-phone{position:relative;width:390px;height:844px;border:2px solid var(--paper);border-radius:26px;overflow:hidden;background:#0a0a0a;box-shadow:8px 8px 0 var(--red)}
.pf-phone .p-bg{position:absolute;inset:0;z-index:0;background:url('../../assets/backgrounds/bg-profile-burst.png') center/cover no-repeat}
.pf-phone .p-veil{position:absolute;inset:0;z-index:1;background:linear-gradient(180deg,rgba(10,10,10,.62) 0%,rgba(10,10,10,.8) 42%,rgba(10,10,10,.94) 100%)}
.pf-phone .p-content{position:absolute;inset:0;z-index:2;padding:14px 14px 142px;display:flex;flex-direction:column;gap:9px;overflow:hidden}
.pf-m-id{display:flex;gap:10px;align-items:center;position:relative}
.pf-m-photo{flex:0 0 auto;width:78px;height:78px;border:2px solid var(--paper);box-shadow:4px 4px 0 var(--red);transform:rotate(-2deg);background:var(--paper);overflow:hidden}
.pf-m-photo .pf-avatar-svg{width:100%;height:100%}
.pf-m-name{min-width:0}
.pf-m-name h2{margin:0;font-family:var(--display);font-size:30px;line-height:.9;letter-spacing:.03em;text-transform:uppercase;color:var(--white);text-shadow:3px 3px 0 var(--red)}
.pf-m-name p{margin:5px 0 0;font-family:var(--mono);font-size:9px;letter-spacing:.09em;text-transform:uppercase;color:var(--gold)}
.pf-m-spark{position:absolute;right:0;top:-4px;width:34px;height:34px;color:var(--gold);transform:rotate(12deg)}
.pf-m-facts{display:flex;align-items:center;gap:8px;flex-wrap:wrap;background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:4px 4px 0 var(--red);padding:7px 9px;transform:rotate(-.5deg)}
.pf-m-facts span{font-size:12px;line-height:1.25}
.pf-m-facts b{display:block;font-family:var(--mono);font-size:8px;letter-spacing:.08em;color:var(--red-deep);text-transform:uppercase}
.pf-m-facts .m-btn{margin-left:auto;min-height:44px;padding:8px 12px;font-size:12.5px}
.pf-m-tabs{display:flex;flex-wrap:wrap;gap:5px}
.pf-m-tab{display:inline-flex;align-items:center;gap:4px;min-height:44px;padding:4px 7px 4px 3px;background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:3px 3px 0 var(--ink);font-family:var(--display);font-size:13px;letter-spacing:.04em;text-transform:uppercase;cursor:pointer;transform:rotate(-1.5deg)}
.pf-m-tab svg{width:24px;height:24px;padding:4px;background:var(--red);color:var(--white);border:2px solid var(--ink);box-sizing:border-box}
.pf-m-tab.is-active{background:var(--red);color:var(--white);box-shadow:0 0 0 3px var(--cyan),3px 3px 0 var(--gold);transform:rotate(0deg)}
.pf-m-tab.is-active svg{background:var(--ink);color:var(--gold);border-color:var(--paper)}
.pf-phone .pf-detail{flex:1;min-height:0;overflow-y:auto;scrollbar-width:thin;scrollbar-color:var(--gold) rgba(10,10,10,.5)}
.pf-phone .pf-panel{border-width:2px;box-shadow:5px 5px 0 var(--red);transform:none;min-height:0}
.pf-phone .pf-panel-head{padding:6px 10px}
.pf-phone .pf-panel-head h3{font-size:20px}
.pf-phone .pf-panel-body{padding:10px 11px 12px}
.pf-phone .pf-facts{grid-template-columns:1fr 1fr;gap:6px 10px}
.pf-phone .pf-facts dd{font-size:13px}
.pf-phone .pf-hint{font-size:11.5px;margin-top:8px}
.pf-phone .pf-lead{font-size:13.5px}
.pf-phone .pf-skills li{font-size:12px;gap:7px}
.pf-phone .pf-skills b{min-width:78px}
.pf-phone .pf-big svg{height:54px}
.pf-phone .pf-medals{grid-template-columns:repeat(2,1fr);gap:7px}
.pf-phone .pf-medals li{min-height:78px;padding:7px}
.pf-phone .pf-ledger li{font-size:12px;gap:6px}
.pf-phone .pf-ledger .mono{min-width:78px;font-size:9px}
.pf-phone .pf-actions .m-btn{min-height:44px;font-size:13px}
/* locked Mementos nav (asset CSS); positioned inside the mock phone */
.pf-phone .m-nav{position:absolute;left:0;right:0;bottom:0;z-index:12}
.pf-phone .hub-layer{position:absolute;inset:0;z-index:8}
.pf-phone .hub-scrim{position:absolute;inset:0;z-index:1;background:rgba(8,8,8,.8);backdrop-filter:blur(2px) saturate(.55);-webkit-backdrop-filter:blur(2px) saturate(.55);cursor:pointer}
.pf-phone .hub-menu{position:absolute;left:12px;right:12px;bottom:120px;z-index:2;display:grid;grid-template-columns:repeat(3,1fr);gap:9px 8px}
.pf-phone .hub-plate{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-height:64px;padding:8px 4px 7px;background:var(--paper);color:var(--ink);border:2px solid var(--ink);clip-path:polygon(0 0,calc(100% - 10px) 0,100% 10px,100% 100%,10px 100%,0 calc(100% - 10px));box-shadow:4px 4px 0 var(--ink);font-family:var(--display);font-size:14px;letter-spacing:.04em;line-height:1;text-transform:uppercase;cursor:pointer;text-decoration:none;text-align:center;transform:rotate(-.7deg)}
.pf-phone .hub-plate[hidden]{display:none!important}
.pf-phone .hub-plate:nth-child(3n+2){transform:rotate(.7deg)}
.pf-phone .hub-plate svg{width:22px;height:22px;flex:0 0 auto}
.pf-phone .hub-plate.red{background:var(--red);color:var(--white);box-shadow:4px 4px 0 var(--gold)}
.pf-phone .hub-plate:focus-visible{outline:3px solid var(--cyan);outline-offset:3px;box-shadow:0 0 0 5px var(--ink)}

.mz-side{display:flex;flex-direction:column;gap:14px;min-width:0}
.rules-2{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.rule{background:var(--paper);color:var(--ink);border:2px solid var(--ink);box-shadow:5px 5px 0 var(--red);padding:13px 15px}
.rule:nth-child(2){box-shadow:5px 5px 0 var(--cyan)}
.rule:nth-child(3){box-shadow:5px 5px 0 var(--gold)}
.rule:nth-child(4){box-shadow:5px 5px 0 var(--red-deep)}
.rule h3{margin:0 0 6px;font-family:var(--display);font-size:17px;letter-spacing:.05em;text-transform:uppercase;color:var(--red-deep)}
.rule ul{margin:0;padding-left:18px;font-size:13px}
.rule li{margin-bottom:4px}
.mz-note{background:rgba(10,10,10,.92);border:2px solid var(--paper);box-shadow:5px 5px 0 var(--gold);padding:14px 16px;color:var(--meta-ink);font-size:13px;line-height:1.5}
.mz-note h3{margin:0 0 6px;font-family:var(--display);font-size:17px;letter-spacing:.05em;text-transform:uppercase;color:var(--gold)}
.mz-note ul{margin:0;padding-left:18px}
.mz-note li{margin-bottom:4px}
.mz-note b{color:var(--white)}
${ANIM_CSS}
@media (prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}
`;

const navItems = [
  ['today', 'Today', 'today.svg'],
  ['inbox', 'Inbox', 'inbox.svg'],
  ['hub', 'Menu', 'menu.svg'],
  ['study', 'Study', 'study.svg'],
];
const hubLayer29 = `<div class="hub-layer" data-hub hidden>
  <div class="hub-scrim" data-hub-close aria-hidden="true"></div>
  <nav class="hub-menu" aria-label="More sections">
    <a class="hub-plate" href="#projects" data-hub-plate data-dest="projects" style="order:1">${inlineSvg('icons/projects.svg')}<span>Projects</span></a>
    <a class="hub-plate" href="#knowledge" data-hub-plate data-dest="knowledge" style="order:2">${inlineSvg('icons/list.svg')}<span>Knowledge</span></a>
    <a class="hub-plate" href="#calendar" data-hub-plate data-dest="calendar" style="order:3">${inlineSvg('icons/calendar.svg')}<span>Calendar</span></a>
    <a class="hub-plate" href="#profile" data-hub-plate data-dest="profile" style="order:4" hidden>${inlineSvg('icons/profile.svg')}<span>Profile</span></a>
    <button class="hub-plate red" type="button" data-hub-plate data-dest="capture" style="order:5">${inlineSvg('icons/plus.svg')}<span>Capture</span></button>
    <a class="hub-plate" href="#workspace" data-hub-plate data-dest="workspace" style="order:6">${inlineSvg('icons/workspace.svg')}<span>Workspace</span></a>
    <a class="hub-plate" href="#notes" data-hub-plate data-dest="notes" style="order:4">${inlineSvg('icons/notes.svg')}<span>Notes</span></a>
  </nav>
</div>`;
const mobileNav = `<nav class="m-nav" aria-label="Mobile primary navigation" data-initial-slot="profile">
  ${navItems.map(([id, label, icon]) => id === 'hub'
    ? `<button class="m-nav__item" type="button" data-nav-id="hub" aria-haspopup="true" aria-expanded="false">${inlineSvg('icons/' + icon)}<span class="m-nav__label">${label}</span></button>`
    : `<a class="m-nav__item" href="#${id}" data-nav-id="${id}">${inlineSvg('icons/' + icon)}<span class="m-nav__label">${label}</span></a>`).join('\n  ')}
  <a class="m-nav__item" href="#profile" data-nav-id="profile" data-slot="last" aria-current="page">${inlineSvg('icons/profile.svg')}<span class="m-nav__label">Profile</span></a>
</nav>`;

const desktopStage = `
  <section class="pf-stage" aria-label="Desktop profile command menu proposal">
    <div class="pf-bg" aria-hidden="true"></div>
    <div class="pf-veil" aria-hidden="true"></div>
    <div class="pf-slash" aria-hidden="true"></div>
    <div class="pf-desk">
      <div class="pf-id">
        <div class="pf-id-top"><span class="pf-plate">Mementos · Profile Dossier</span>${inlineSvg('decor/spark-gold.svg', 'pf-goldstar')}</div>
        <div class="pf-photo">
          ${avatarSvg('d')}
          <div class="pf-photo-cap"><b>Seeker</b><span>LV 12 · 1,240 XP · WED 31</span></div>
        </div>
        <h1 class="pf-name"><span data-pf-name>A. Rivera</span></h1>
        <p class="pf-handle"><span data-pf-handle>@arivera</span> · she/her · member since Jan 2026</p>
        <div class="pf-chips">
          <div class="pf-chip"><b>Birthday</b><span data-pf-bday>14 March 1996</span></div>
          <div class="pf-chip"><b>Age</b><span data-pf-age>30</span> <span class="pf-faint">(derived)</span></div>
          <div class="pf-chip"><b>Timezone</b><span data-pf-tz>Buenos Aires · GMT−3</span></div>
        </div>
        <div class="pf-id-actions">
          <button class="m-btn" type="button" data-pf-edit>${inlineSvg('icons/edit.svg', 'pf-btn-ic')}Edit profile</button>
          <button class="m-btn m-btn--secondary" type="button" id="pfCopy">Copy handle</button>
        </div>
        <p class="pf-privacy">Private to this workspace · edit name, birthday, age, timezone anytime</p>
      </div>
      <div class="pf-cmd">
        <div class="pf-banner">${inlineSvg('decor/spark-gold.svg', 'spark')}<h2>Profile <em>Command</em></h2><span class="mini-tag">CMD · 5</span></div>
        ${profileBlock('d')}
        <div class="pf-string" aria-hidden="true"><span class="k">Next rank</span><b>LV 13 · Scribe</b><span class="track"><i></i></span><span class="mono">240 XP TO GO</span><span class="goto">→ LV UP</span></div>
      </div>
    </div>
  </section>`;

const mobilePhone = `
    <article class="pf-phone" aria-label="Mobile profile command menu proposal">
      <div class="p-bg" aria-hidden="true"></div>
      <span class="p-veil" aria-hidden="true"></span>
      <div class="p-content">
        <div class="pf-m-id">
          <div class="pf-m-photo">${avatarSvg('m')}</div>
          <div class="pf-m-name">
            <h2><span data-pf-name>A. Rivera</span></h2>
            <p><span data-pf-handle>@arivera</span> · LV 12 · SEEKER</p>
          </div>
          ${inlineSvg('decor/spark-gold.svg', 'pf-m-spark')}
        </div>
        <div class="pf-m-facts">
          <span><b>Birthday</b><span data-pf-bday>14 March 1996</span></span>
          <span><b>Age</b><span data-pf-age>30</span></span>
          <button class="m-btn" type="button" data-pf-edit>${inlineSvg('icons/edit.svg', 'pf-btn-ic')}Edit</button>
        </div>
        <div class="pf-m-tabs" role="tablist" aria-label="Profile sections">
          ${MENU.map(([id, label, icon], i) => `<button class="pf-m-tab${i === 0 ? ' is-active' : ''}" type="button" role="tab" id="m-tab-${id}" aria-controls="m-panel-${id}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}" data-pf-mtab="${id}">${inlineSvg('icons/' + icon + '.svg')}${label}</button>`).join('')}
        </div>
        <div class="pf-detail">
          ${MENU.map(([id, label], i) => `<section class="pf-panel" role="tabpanel" id="m-panel-${id}" aria-labelledby="m-tab-${id}"${i === 0 ? '' : ' hidden'} data-pf-mpanel="${id}">
            <header class="pf-panel-head"><h3>${label}</h3><span class="pf-panel-meta">${id.toUpperCase()}</span></header>
            <div class="pf-panel-body">${panelBody(id, 'm')}</div>
          </section>`).join('')}
        </div>
      </div>
      ${mobileNav}
      ${hubLayer29}
    </article>`;

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Mementos — Profile v2 (command menu dossier)</title>
<style>
${BASE}
${assetCss}
${CSS}
</style>
</head>
<body>
<main class="wrap">
  <header class="head">
    <div class="letter" aria-hidden="true">P</div>
    <div>
      <p class="kicker">Mementos · Final proposal v2 · Profile dossier · 2026-12-31</p>
      <span class="final-tag">Final v2 proposal · profile</span>
      <h1 class="h1">Profile, <em>as a command menu</em></h1>
      <p class="intro"><b>Not a flat stats card — a Persona-style dossier.</b> Cut-paper portrait and oversized name on the left; on the right a command list with all five sections visible, where the focused plate drives a separate detail block. My name, birthday, derived age, timezone and handle are editable; the profile stays private to the workspace and progression remains feedback, never mastery.</p>
    </div>
    <aside class="note">
      <b>Try it</b>
      <p>Click or use ↑↓ to move the focus across the five command plates and watch the detail block change. Press <kbd>Edit profile</kbd> to change name, handle, birthday, timezone or bio — the name and derived age update on both mockups.</p>
    </aside>
  </header>
  <ul class="moves" aria-label="What this proposal changes">
    <li>Cut-paper avatar + ransom name</li>
    <li>All sections visible as command plates</li>
    <li>Focus drives the detail block</li>
    <li>Editable name · birthday · age · timezone</li>
    <li>LV 12 numeral + next-rank strip</li>
    <li>Not flat: speech bubble, slashes, halftone</li>
  </ul>

  ${desktopStage}
  <div class="pf-dialog" id="pfDialog" hidden role="dialog" aria-modal="true" aria-labelledby="pfDialogTitle">
    <form class="pf-dialog-card" id="pfForm">
      <div class="pf-dialog-head"><h3 id="pfDialogTitle">Edit profile</h3><span class="mini-tag">PRIVATE · LOCAL</span></div>
      <div class="pf-form">
        <label>Display name<input id="pfInName" name="displayName" type="text" value="A. Rivera" autocomplete="name" required></label>
        <label>Handle<input id="pfInHandle" name="handle" type="text" value="@arivera" autocomplete="username" required></label>
        <label>Birthday<input id="pfInBday" name="birthday" type="date" value="1996-03-14" required></label>
        <label>Timezone<select id="pfInTz" name="timezone"><option value="Buenos Aires · GMT−3" selected>Buenos Aires · GMT−3</option><option value="UTC · GMT+0">UTC · GMT+0</option><option value="Madrid · GMT+1">Madrid · GMT+1</option><option value="New York · GMT−5">New York · GMT−5</option></select></label>
        <label class="full">Short bio<textarea id="pfInBio" name="bio" maxlength="140">Builder, note-taker and Seeker rank — private, local-first workspace.</textarea></label>
      </div>
      <div class="pf-dialog-foot"><span class="pf-status" id="pfStatus" role="status" aria-live="polite"></span><button class="m-btn m-btn--secondary" type="button" id="pfCancel">Cancel</button><button class="m-btn" type="submit">Save profile</button></div>
    </form>
  </div>
  <p class="pf-sr" id="pfLive" aria-live="polite"></p>

  <h2 class="sec">Mobile · same dossier, one scroll</h2>
  <div class="mobile-zone">
    ${mobilePhone}
    <div class="mz-side">
      <div class="rules-2">
        <div class="rule">
          <h3>Menu + detail pattern</h3>
          <ul>
            <li>All five sections stay visible as tilted command plates; the focused one (red plate, cyan outline, gold offset) changes the separate detail block.</li>
            <li>Keyboard: Tab reaches the tablist, ↑/↓/Home/End move focus and activate; every tab is a real <code>role="tab"</code> with <code>aria-controls</code>.</li>
            <li>Mobile keeps the same five tabs as a compact 3+2 strip above the detail plate.</li>
          </ul>
        </div>
        <div class="rule">
          <h3>Editable identity</h3>
          <ul>
            <li>Display name, handle, birthday, timezone and bio open in an “Edit profile” dialog.</li>
            <li>Age is derived from birthday (as of 2026-12-31); changing it updates both desktop and mobile.</li>
            <li>Profile data stays private to the workspace; save announces “Profile saved” to assistive tech.</li>
          </ul>
        </div>
        <div class="rule">
          <h3>Hierarchy</h3>
          <ul>
            <li><b>Primary:</b> portrait + ransom name on the left, focused command plate on the right.</li>
            <li><b>Secondary:</b> the detail block — only one section's content at a time, no competing panels.</li>
            <li><b>Tertiary:</b> meta chips and the next-rank strip; gold only on XP/rank, red on focus/actions, cyan on state outlines.</li>
          </ul>
        </div>
        <div class="rule">
          <h3>Creative but usable</h3>
          <ul>
            <li>Skewed speech-bubble banner, diagonal red slash over the background, halftone corner, rotated plates and sticker caption — energy stays in the chrome.</li>
            <li>Plates keep real spacing; no text is covered by another plate.</li>
            <li>Fields, facts and ledger rows stay level and readable on paper.</li>
          </ul>
        </div>
      </div>
      <div class="mz-note">
        <h3>Why this fits Mementos</h3>
        <ul>
          <li><b>Identity first:</b> the person — name, birthday, age, handle, timezone — leads the screen, with editing one tap away instead of buried in Settings.</li>
          <li><b>Progression as feedback:</b> level, XP and skills are grouped under menu sections; no XP loss, no streak guilt, no leaderboards.</li>
          <li><b>Same asset vocabulary:</b> Mk II profile palette (ink/paper/red + gold + cyan state), ransom numerals 12, spark, halftone, cut-paper portrait — reusable as the real Profile view shell.</li>
          <li><b>Consistency:</b> locked 80px nav with the floating 56px focus circle and 68px ink cut-out; Profile occupies the last navbar slot. Opening Menu lists the remaining sections (Projects, Knowledge, Calendar, Capture, Workspace, Notes) over a dark scrim; picking one swaps it into the last slot and returns Notes to the hub. Quick-note FAB stays reserved for the Notes page.</li>
        </ul>
      </div>
    </div>
  </div>

  <footer class="foot">
    <span>design/mementos-p5/29-profile-v2.html · reworks Profile view · assets: backgrounds, numbers, decor, icons, CSS</span>
    <span>Local assets only · no external URLs</span>
  </footer>
</main>
<script>
(function () {
  var year = 2026, refMonth = 11, refDay = 31; // 2026-12-31
  function ageFrom(value) {
    var p = String(value).split('-').map(Number);
    if (p.length !== 3 || !p[0] || !p[1] || !p[2]) return null;
    var age = year - p[0];
    if (refMonth + 1 < p[1] || (refMonth + 1 === p[1] && refDay < p[2])) age -= 1;
    return age;
  }
  function fmtDate(value) {
    var p = String(value).split('-').map(Number);
    if (p.length !== 3 || !p[0]) return value;
    var d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
    return d.getUTCDate() + ' ' + d.toLocaleString('en-US', { month: 'long', timeZone: 'UTC' }) + ' ' + p[0];
  }
  function initTabs(root, tabSel, panelRoot, panelSel, tabAttr, panelAttr) {
    var tabs = Array.prototype.slice.call(root.querySelectorAll(tabSel));
    var panels = Array.prototype.slice.call(panelRoot.querySelectorAll(panelSel));
    function select(id, focusTab) {
      tabs.forEach(function (t) {
        var on = t.getAttribute(tabAttr) === id;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        if (on && focusTab) t.focus();
      });
      panels.forEach(function (p) { p.hidden = p.getAttribute(panelAttr) !== id; });
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { select(t.getAttribute(tabAttr), false); });
      t.addEventListener('keydown', function (ev) {
        var n = null;
        if (ev.key === 'ArrowDown' || ev.key === 'ArrowRight') n = (i + 1) % tabs.length;
        else if (ev.key === 'ArrowUp' || ev.key === 'ArrowLeft') n = (i - 1 + tabs.length) % tabs.length;
        else if (ev.key === 'Home') n = 0;
        else if (ev.key === 'End') n = tabs.length - 1;
        if (n !== null) { ev.preventDefault(); select(tabs[n].getAttribute(tabAttr), true); }
      });
    });
  }
  var desk = document.querySelector('.pf-app[data-pf]');
  if (desk) initTabs(desk, '[data-pf-tab]', desk, '[data-pf-panel]', 'data-pf-tab', 'data-pf-panel');
  var mob = document.querySelector('.pf-phone .pf-m-tabs');
  var mobRoot = document.querySelector('.pf-phone');
  if (mob && mobRoot) initTabs(mob, '[data-pf-mtab]', mobRoot, '[data-pf-mpanel]', 'data-pf-mtab', 'data-pf-mpanel');

  var dialog = document.getElementById('pfDialog');
  var form = document.getElementById('pfForm');
  var status = document.getElementById('pfStatus');
  var live = document.getElementById('pfLive');
  var opener = null;
  function openDialog(from) {
    opener = from || null;
    status.textContent = '';
    dialog.hidden = false;
    var first = document.getElementById('pfInName');
    if (first) first.focus();
  }
  function closeDialog() {
    if (dialog.hidden) return;
    dialog.hidden = true;
    if (opener) opener.focus();
  }
  document.querySelectorAll('[data-pf-edit]').forEach(function (b) {
    b.addEventListener('click', function () { openDialog(b); });
  });
  document.getElementById('pfCancel').addEventListener('click', closeDialog);
  dialog.addEventListener('click', function (ev) { if (ev.target === dialog) closeDialog(); });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && !dialog.hidden) closeDialog(); });
  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var name = document.getElementById('pfInName').value.trim() || 'A. Rivera';
    var handle = document.getElementById('pfInHandle').value.trim() || '@arivera';
    var bday = document.getElementById('pfInBday').value;
    var tz = document.getElementById('pfInTz').value;
    var age = ageFrom(bday);
    document.querySelectorAll('[data-pf-name]').forEach(function (n) { n.textContent = name; });
    document.querySelectorAll('[data-pf-handle]').forEach(function (n) { n.textContent = handle; });
    if (bday) {
      document.querySelectorAll('[data-pf-bday]').forEach(function (n) { n.textContent = fmtDate(bday); });
      if (age !== null) document.querySelectorAll('[data-pf-age]').forEach(function (n) { n.textContent = String(age); });
    }
    document.querySelectorAll('[data-pf-tz]').forEach(function (n) { n.textContent = tz; });
    status.textContent = 'Profile saved · local';
    live.textContent = 'Profile saved. Name ' + name + (age !== null ? ', age ' + age : '') + '.';
    closeDialog();
  });
  var copyBtn = document.getElementById('pfCopy');
  copyBtn.addEventListener('click', function () {
    var handle = document.querySelector('[data-pf-handle]').textContent;
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(handle).catch(function () {});
    live.textContent = 'Handle copied: ' + handle;
    copyBtn.textContent = 'Copied ✓';
    setTimeout(function () { copyBtn.textContent = 'Copy handle'; }, 1600);
  });
  document.querySelectorAll('.pf-phone').forEach(function (phone) {
    var nav = phone.querySelector('.m-nav');
    var layer = phone.querySelector('[data-hub]');
    if (!nav || !layer) return;
    var hubBtn = nav.querySelector('[data-nav-id="hub"]');
    var slotEl = nav.querySelector('[data-slot="last"]');
    if (!hubBtn || !slotEl) return;
    var plates = Array.prototype.slice.call(layer.querySelectorAll('[data-hub-plate]'));
    var plateByDest = {};
    plates.forEach(function (p) { plateByDest[p.getAttribute('data-dest')] = p; });
    var HUB_ORDER = { projects: 1, knowledge: 2, calendar: 3, profile: 4, capture: 5, workspace: 6 };
    var slotDest = nav.getAttribute('data-initial-slot') || 'notes';
    phone.dataset.slotDest = slotDest;
    phone.dataset.prevNav = slotDest;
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

writeFileSync(join(DESIGN, '29-profile-v2.html'), html);
console.log('wrote 29-profile-v2.html', html.length);
