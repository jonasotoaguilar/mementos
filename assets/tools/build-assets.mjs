#!/usr/bin/env node
// Mementos P5 asset builder — generates the SVG asset library, asset CSS and manifest.
// Run from repo root: node assets/tools/build-assets.mjs
import { mkdir, writeFile, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ASSETS = join(HERE, '..');

const T = {
  ink: '#0a0a0a', paper: '#f5f1e8', white: '#ffffff', red: '#e60012', redDeep: '#b00010',
  cyan: '#35ddf0', gold: '#ffd23f', metaPaper: '#5a5752', metaInk: '#b8b4ab'
};
const FONT = {
  display: "Impact,'Arial Narrow Bold','Arial Black',sans-serif",
  serif: "Georgia,'Times New Roman',serif",
  mono: "'Courier New',monospace",
  sans: "system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif"
};
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const svgWrap = (w, h, body, attrs = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"${attrs}>\n${body}\n</svg>\n`;

const manifest = {
  version: 1,
  generated: '2026-12-31',
  description: 'Mementos P5-inspired asset library — icon, numbers, calendar digits, buttons, FABs, sticker text, icons, speech bubbles, decor, patterns, backgrounds.',
  palette: T,
  fonts: FONT,
  categories: { icon: [], numbers: [], calendar: [], buttons: [], text: [], icons: [], decor: [], patterns: [], backgrounds: [] }
};
const written = [];

async function emit(rel, content, meta = {}) {
  const abs = join(ASSETS, rel);
  await mkdir(dirname(abs), { recursive: true });
  await writeFile(abs, content);
  written.push(rel);
  return { file: `assets/${rel}`, ...meta };
}
const cat = async (category, rel, content, meta) => {
  const entry = await emit(rel, content, meta);
  manifest.categories[category].push(entry);
  return entry;
};

// ---------------------------------------------------------------------------
// ICON v2
// ---------------------------------------------------------------------------
const M_PATH = 'M30 452L60 150H146L178 288L220 150H306L336 452H250L236 292L198 414H160L126 292L106 452Z';
const SPARK_PATH = 'M250 330L266 380L322 404L266 428L250 478L234 428L178 404L234 380Z';

function iconArt({
  base = T.red, stroke = T.ink, wedge = T.redDeep, band = T.ink, halftone = T.ink, ring = T.ink,
  mFill = T.paper, mStroke = T.ink, mShadow = T.ink, spark = T.gold, sparkStroke = T.ink,
  shadow = T.ink, rings = true, dots = true, slash = true, shadowOffset = [24, 24]
} = {}) {
  return `
  <defs>
    <clipPath id="tile"><path d="M28 28H404L484 108V484H108L28 404Z"/></clipPath>
    <pattern id="ht" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(15)"><circle cx="9" cy="9" r="4.2" fill="${halftone}"/></pattern>
  </defs>
  <path d="M${28 + shadowOffset[0]} ${28 + shadowOffset[1]}H${404 + shadowOffset[0]}L${484 + shadowOffset[0]} ${108 + shadowOffset[1]}V${484 + shadowOffset[1]}H${108 + shadowOffset[0]}L${28 + shadowOffset[0]} ${404 + shadowOffset[1]}Z" fill="${shadow}"/>
  <path d="M28 28H404L484 108V484H108L28 404Z" fill="${base}" stroke="${stroke}" stroke-width="16" stroke-linejoin="miter"/>
  <g clip-path="url(#tile)">
    <path d="M484 310V484H276Z" fill="${wedge}"/>
    ${slash ? `<path d="M-30 388L322 122L566 182V330L236 556Z" fill="${band}"/>` : ''}
    ${dots ? `<path d="M28 28H204L28 238Z" fill="url(#ht)"/>` : ''}
    ${rings ? `<circle cx="434" cy="118" r="156" fill="none" stroke="${ring}" stroke-width="18"/><circle cx="434" cy="118" r="108" fill="none" stroke="${ring}" stroke-width="12"/>` : ''}
  </g>
  <g transform="translate(120 0) skewX(-7)">
    <path d="${M_PATH}" fill="${mShadow}" stroke="${mShadow}" stroke-width="22" stroke-linejoin="miter" transform="translate(22 22)"/>
    <path d="${M_PATH}" fill="${mFill}" stroke="${mStroke}" stroke-width="18" stroke-linejoin="miter" paint-order="stroke fill"/>
  </g>
  <path d="${SPARK_PATH}" fill="${spark}" stroke="${sparkStroke}" stroke-width="10" stroke-linejoin="miter" paint-order="stroke fill"/>`;
}

const iconVariants = {
  'icon/mementos-icon-v2.svg': {
    title: 'Primary — M-Burst Mk II (red cut-corner tile, paper M, gold spark)',
    wrap: (b) => svgWrap(512, 512, b, ' role="img" aria-label="Mementos app icon"'),
    body: iconArt()
  },
  'icon/mementos-icon-v2-ink.svg': {
    title: 'Ink — dark-surface tile with red arcs and red shadow',
    wrap: (b) => svgWrap(512, 512, b, ' role="img" aria-label="Mementos app icon ink"'),
    body: iconArt({ base: T.ink, stroke: T.paper, wedge: T.redDeep, band: T.redDeep, halftone: T.paper, ring: T.red, mFill: T.paper, mStroke: T.ink, mShadow: T.red, spark: T.gold, shadow: T.red })
  },
  'icon/mementos-icon-v2-paper.svg': {
    title: 'Paper — editorial tile with ink M and red spark',
    wrap: (b) => svgWrap(512, 512, b, ' role="img" aria-label="Mementos app icon paper"'),
    body: iconArt({ base: T.paper, stroke: T.ink, wedge: T.red, band: T.ink, halftone: T.red, ring: T.ink, mFill: T.ink, mStroke: T.ink, mShadow: T.red, spark: T.red, sparkStroke: T.ink, shadow: T.ink, slash: false })
  },
  'icon/mementos-icon-v2-mono.svg': {
    title: 'Mono ink — one-colour mark for stamps and print',
    wrap: (b) => svgWrap(512, 512, b, ' role="img" aria-label="Mementos app icon monochrome"'),
    body: iconArt({ base: T.ink, stroke: T.paper, wedge: T.ink, band: T.ink, halftone: T.paper, ring: T.paper, mFill: T.paper, mStroke: T.paper, mShadow: T.ink, spark: T.paper, sparkStroke: T.paper, rings: true, dots: false, slash: false, shadow: T.paper })
  },
  'icon/mementos-icon-v2-favicon.svg': {
    title: 'Favicon — simplified geometry for 16–32px',
    wrap: (b) => svgWrap(64, 64, b, ' role="img" aria-label="Mementos favicon"'),
    body: `
  <path d="M56 56H12L4 48V4H48L56 12Z" fill="${T.ink}"/>
  <path d="M4 4H48L56 12V56H12L4 48Z" fill="${T.red}" stroke="${T.ink}" stroke-width="4" stroke-linejoin="miter"/>
  <g clip-path="none">
    <path d="M-2 48L40 16L60 20V30L26 60Z" fill="${T.ink}"/>
  </g>
  <g transform="translate(12 5) scale(0.104) skewX(-7)">
    <path d="${M_PATH}" fill="${T.paper}" stroke="${T.ink}" stroke-width="20" stroke-linejoin="miter" paint-order="stroke fill"/>
  </g>
  <path d="M33 38L35 43L40 45L35 47L33 52L31 47L26 45L31 43Z" fill="${T.gold}" stroke="${T.ink}" stroke-width="2"/>`
  },
  'icon/mementos-icon-v2-maskable.svg': {
    title: 'Maskable PWA icon — full-bleed ink with safe-zone mark',
    wrap: (b) => svgWrap(512, 512, b, ' role="img" aria-label="Mementos maskable app icon"'),
    body: `
  <rect width="512" height="512" fill="${T.ink}"/>
  <g clip-path="none">
    <circle cx="256" cy="256" r="236" fill="none" stroke="${T.red}" stroke-width="16"/>
    <circle cx="256" cy="256" r="196" fill="none" stroke="${T.redDeep}" stroke-width="10"/>
  </g>
  <defs><pattern id="mht" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="10" cy="10" r="4" fill="${T.paper}" opacity=".35"/></pattern></defs>
  <rect x="0" y="392" width="512" height="120" fill="url(#mht)" opacity=".6"/>
  <g transform="translate(106 104) scale(0.615)">
    <g>${iconArt({ shadow: T.ink })}</g>
  </g>`
  }
};
for (const [rel, v] of Object.entries(iconVariants)) {
  await cat('icon', rel, v.wrap(v.body), { title: v.title, format: 'svg', viewBox: rel.includes('favicon') ? '64x64' : '512x512' });
}

// ---------------------------------------------------------------------------
// NUMBERS — ransom plates (0-9) + ink outline digits (0-9)
// ---------------------------------------------------------------------------
const ransomSpec = [
  { plate: T.paper, text: T.ink, font: 'display', rot: -4, fs: 80, accent: null },
  { plate: T.ink, text: T.paper, font: 'mono', rot: 3, fs: 76, accent: null },
  { plate: T.paper, text: T.ink, font: 'serif', rot: 2, fs: 82, accent: T.red },
  { plate: T.red, text: T.white, font: 'sans', rot: -3, fs: 72, accent: null },
  { plate: T.paper, text: T.ink, font: 'display', rot: 3, fs: 80, accent: T.gold },
  { plate: T.ink, text: T.paper, font: 'serif', rot: -2, fs: 82, accent: null },
  { plate: T.cyan, text: T.ink, font: 'sans', rot: 2, fs: 72, accent: null },
  { plate: T.paper, text: T.redDeep, font: 'display', rot: -3, fs: 80, accent: T.ink },
  { plate: T.paper, text: T.ink, font: 'mono', rot: 2, fs: 76, accent: null },
  { plate: T.red, text: T.white, font: 'serif', rot: 3, fs: 82, accent: null }
];
for (let d = 0; d <= 9; d++) {
  const s = ransomSpec[d];
  const body = `
  <g transform="rotate(${s.rot} 60 68)">
    <path d="M18 16H100L114 30V130H30L16 116Z" fill="${T.ink}" opacity=".9" transform="translate(6 6)"/>
    <path d="M14 10H96L110 24V124H26L14 112Z" fill="${s.plate}" stroke="${T.ink}" stroke-width="6" stroke-linejoin="miter"/>
    ${s.accent ? `<path d="M110 24V46L88 24Z" fill="${s.accent}" stroke="${T.ink}" stroke-width="4"/>` : ''}
    <text x="62" y="96" text-anchor="middle" font-family="${FONT[s.font]}" font-size="${s.fs}" font-weight="900" fill="${s.text}">${d}</text>
  </g>`;
  await cat('numbers', `numbers/ransom-${d}.svg`, svgWrap(120, 140, body, ` aria-label="${d}"`), { title: `Ransom digit ${d}`, family: 'ransom', digit: d, format: 'svg' });
}
for (let d = 0; d <= 9; d++) {
  const body = `
  <text x="64" y="110" text-anchor="middle" font-family="${FONT.display}" font-size="104" font-weight="900" fill="${T.ink}" transform="translate(5 5)">${d}</text>
  <text x="64" y="110" text-anchor="middle" font-family="${FONT.display}" font-size="104" font-weight="900" fill="${T.paper}" stroke="${T.ink}" stroke-width="10" paint-order="stroke fill" stroke-linejoin="miter">${d}</text>`;
  await cat('numbers', `numbers/ink-${d}.svg`, svgWrap(128, 132, body, ` aria-label="${d}"`), { title: `Outline digit ${d}`, family: 'ink', digit: d, format: 'svg' });
}

// ---------------------------------------------------------------------------
// CALENDAR — coloured day digits (white / cyan Saturday / red holiday) + weekdays + month plate
// ---------------------------------------------------------------------------
function calDigit(d, colorKey, variant = 'outline') {
  const fill = colorKey === 'white' ? '#ffffff' : colorKey === 'cyan' ? T.cyan : T.red;
  const innerStroke = colorKey === 'white' ? T.ink : T.paper;
  const outerStroke = colorKey === 'white' ? T.paper : T.ink;
  if (variant === 'outline') {
    return svgWrap(72, 92, `
  <text x="36" y="74" text-anchor="middle" font-family="${FONT.display}" font-size="68" font-weight="900" fill="${T.paper}" stroke="${T.paper}" stroke-width="16" stroke-linejoin="miter" transform="translate(4 5)">${d}</text>
  <text x="36" y="74" text-anchor="middle" font-family="${FONT.display}" font-size="68" font-weight="900" fill="${fill}" stroke="${T.ink}" stroke-width="7" stroke-linejoin="miter" paint-order="stroke fill">${d}</text>`, ` aria-label="${d}"`);
  }
  const layers = (x, y, fs) => `
  <text x="${x + 2}" y="${y + 3}" text-anchor="middle" font-family="${FONT.display}" font-size="${fs}" font-weight="900" fill="${T.paper}" stroke="${T.paper}" stroke-width="9" stroke-linejoin="miter">${d}</text>
  <text x="${x}" y="${y}" text-anchor="middle" font-family="${FONT.display}" font-size="${fs}" font-weight="900" fill="${fill}" stroke="${T.ink}" stroke-width="3" stroke-linejoin="miter" paint-order="stroke fill">${d}</text>`;
  let body = '';
  if (variant === 'tile') {
    body = `
  <path d="M12 10 H54 L70 26 V90 H12 Z" fill="${T.ink}" opacity=".6"/>
  <path d="M6 4 H50 L66 20 V84 H6 Z" fill="${T.ink}" stroke="${T.paper}" stroke-width="4" stroke-linejoin="miter"/>
  <path d="M50 4 L66 20 H54 Z" fill="${fill}"/>
  ${layers(35, 68, 62)}`;
  } else if (variant === 'badge') {
    body = `
  <circle cx="39" cy="49" r="33" fill="${T.ink}" opacity=".6"/>
  <circle cx="35" cy="45" r="32" fill="${T.ink}" stroke="${T.paper}" stroke-width="4"/>
  <path d="M11 27 A32 32 0 0 1 35 13" fill="none" stroke="${fill}" stroke-width="4"/>
  ${layers(35, 64, 56)}`;
  } else {
    body = `
  <path d="M20 16 L72 10 L62 88 L8 94 Z" fill="${T.ink}" opacity=".6"/>
  <path d="M12 8 L66 2 L56 80 L0 86 Z" fill="${T.ink}" stroke="${T.paper}" stroke-width="4" stroke-linejoin="miter"/>
  <path d="M12 8 L66 2 L64 16 L10 22 Z" fill="${fill}"/>
  ${layers(33, 64, 58)}`;
  }
  return svgWrap(72, 92, body, ` aria-label="${d}"`);
}
for (const ck of ['white', 'cyan', 'red']) {
  for (let d = 0; d <= 9; d++) {
    await cat('calendar', `calendar/digit-${ck}-${d}.svg`, calDigit(d, ck), { title: `Calendar digit ${d} (${ck}) · outline`, format: 'svg', color: ck, digit: d, style: 'outline' });
    for (const variant of ['tile', 'badge', 'slab']) {
      await cat('calendar', `calendar/digit-${ck}-${variant}-${d}.svg`, calDigit(d, ck, variant), { title: `Calendar digit ${d} (${ck}) · ${variant}`, format: 'svg', color: ck, digit: d, style: variant });
    }
  }
}
const weekdays = [
  ['mon', 'MONDAY', T.white], ['tue', 'TUESDAY', T.white], ['wed', 'WEDNESDAY', T.white],
  ['thu', 'THURSDAY', T.white], ['fri', 'FRIDAY', T.white], ['sat', 'SATURDAY', T.cyan], ['sun', 'SUNDAY', T.red]
];
function weekdayTextLayers(label, fill, style) {
  const fillPaper = T.paper;
  if (style === 'serif') {
    return `
  <text x="97" y="30" text-anchor="middle" font-family="${FONT.serif}" font-size="23" font-weight="700" font-style="italic" fill="${T.ink}" stroke="${T.ink}" stroke-width="8" stroke-linejoin="round" transform="translate(2 2)">${label}</text>
  <text x="95" y="28" text-anchor="middle" font-family="${FONT.serif}" font-size="23" font-weight="700" font-style="italic" fill="${fill}" stroke="${fillPaper}" stroke-width="7" stroke-linejoin="round" paint-order="stroke fill">${label}</text>
  <text x="95" y="28" text-anchor="middle" font-family="${FONT.serif}" font-size="23" font-weight="700" font-style="italic" fill="${fill}" stroke="${T.ink}" stroke-width="2.5" stroke-linejoin="round" paint-order="stroke fill">${label}</text>`;
  }
  if (style === 'display') {
    return `
  <g transform="rotate(-4 95 22)">
    <text x="97" y="30" text-anchor="middle" font-family="${FONT.display}" font-size="29" font-weight="900" letter-spacing="1" fill="${T.ink}" stroke="${T.ink}" stroke-width="9" transform="translate(2 2)">${label}</text>
    <text x="95" y="28" text-anchor="middle" font-family="${FONT.display}" font-size="29" font-weight="900" letter-spacing="1" fill="${fill}" stroke="${fillPaper}" stroke-width="7" paint-order="stroke fill">${label}</text>
    <text x="95" y="28" text-anchor="middle" font-family="${FONT.display}" font-size="29" font-weight="900" letter-spacing="1" fill="${fill}" stroke="${T.ink}" stroke-width="2.5" paint-order="stroke fill">${label}</text>
  </g>`;
  }
  if (style === 'sans') {
    return `
  <g transform="skewX(-8) translate(12 0)">
    <text x="95" y="29" text-anchor="middle" font-family="${FONT.sans}" font-size="21" font-weight="800" letter-spacing="2.4" fill="${T.ink}" stroke="${T.ink}" stroke-width="7" transform="translate(2 2)">${label}</text>
    <text x="95" y="27" text-anchor="middle" font-family="${FONT.sans}" font-size="21" font-weight="800" letter-spacing="2.4" fill="${fill}" stroke="${fillPaper}" stroke-width="6" paint-order="stroke fill">${label}</text>
    <text x="95" y="27" text-anchor="middle" font-family="${FONT.sans}" font-size="21" font-weight="800" letter-spacing="2.4" fill="${fill}" stroke="${T.ink}" stroke-width="2.2" paint-order="stroke fill">${label}</text>
  </g>`;
  }
  return `
  <g transform="rotate(-2 95 22)">
    <path d="M12 11 H180 L186 21 L180 35 H8 L2 24 Z" fill="${T.ink}" stroke="${T.paper}" stroke-width="3" stroke-linejoin="miter"/>
    <text x="94" y="29" text-anchor="middle" font-family="${FONT.display}" font-size="20" font-weight="900" letter-spacing="1.6" fill="${fill}">${label}</text>
  </g>`;
}
for (const [id, label, fill] of weekdays) {
  for (const style of ['serif', 'display', 'sans', 'slab']) {
    const file = style === 'serif' ? `calendar/weekday-${id}.svg` : `calendar/weekday-${id}-${style}.svg`;
    await cat('calendar', file, svgWrap(190, 40, weekdayTextLayers(label, fill, style), ` aria-label="${label}"`), { title: `Calendar weekday ${label} · ${style}`, format: 'svg', color: fill, style });
  }
}
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const MONTH_PALETTE = [
  [T.paper, T.ink, 'display', -5], [T.red, T.white, 'serif', 4], [T.ink, T.paper, 'sans', -3],
  [T.gold, T.ink, 'display', 3], [T.paper, T.ink, 'serif', -4], [T.red, T.white, 'display', 5],
  [T.cyan, T.ink, 'sans', -2], [T.ink, T.paper, 'serif', 4], [T.paper, T.ink, 'display', -4]
];
for (const name of MONTHS) {
  const label = name.charAt(0).toUpperCase() + name.slice(1);
  const width = 12 + name.length * 64 + 4;
  let monthBody = '';
  [...name].forEach((ch, i) => {
    const [plate, fill, font, rot] = MONTH_PALETTE[i % MONTH_PALETTE.length];
    const x = 10 + i * 64, y = 14 + (i % 2 === 0 ? 0 : 8);
    monthBody += `
  <g transform="rotate(${rot} ${x + 28} ${y + 34})">
    <rect x="${x + 4}" y="${y + 4}" width="54" height="62" fill="${T.ink}" opacity=".85"/>
    <rect x="${x}" y="${y}" width="54" height="62" fill="${plate}" stroke="${T.ink}" stroke-width="4"/>
    <text x="${x + 27}" y="${y + 48}" text-anchor="middle" font-family="${FONT[font]}" font-size="${font === 'serif' ? 46 : 44}" font-weight="900" font-style="${font === 'serif' ? 'italic' : 'normal'}" fill="${fill}">${esc(ch)}</text>
  </g>`;
  });
  await cat('calendar', `calendar/month-${name}.svg`, svgWrap(width, 100, monthBody, ` role="img" aria-label="${label} ransom month plate"`), { title: `Month plate — ${label} (ransom tiles)`, format: 'svg', month: name });
}
await cat('calendar', 'calendar/month-frame.svg', svgWrap(420, 88, `
  <path d="M22 14H398L412 30V78H16L4 62Z" fill="${T.ink}" transform="translate(6 6)"/>
  <path d="M16 8H392L406 24V82H10L-2 66Z" fill="${T.paper}" stroke="${T.ink}" stroke-width="6" stroke-linejoin="miter"/>
  <path d="M14 52H394" stroke="${T.red}" stroke-width="4" stroke-dasharray="18 10"/>`, ' role="img" aria-label="Month plate blank frame"'), { title: 'Month plate blank frame (overlay text)', format: 'svg', nineSlice: { left: 28, right: 28, top: 24, bottom: 24 } });

// ---------------------------------------------------------------------------
// BUTTONS + FABs + NAV plates
// ---------------------------------------------------------------------------
const buttonList = [
  ['btn-primary.svg', 240, 64, 'Primary skew plate — red, white text', `
    <path d="M26 11H228L216 63H14Z" fill="${T.ink}"/>
    <path d="M20 6H222L210 58H8Z" fill="${T.red}" stroke="${T.ink}" stroke-width="4" stroke-linejoin="miter"/>
    <path d="M22 12H214" stroke="${T.paper}" stroke-width="2" opacity=".55"/>`],
  ['btn-secondary.svg', 240, 64, 'Secondary skew plate — paper, ink text', `
    <path d="M26 11H228L216 63H14Z" fill="${T.red}"/>
    <path d="M20 6H222L210 58H8Z" fill="${T.paper}" stroke="${T.ink}" stroke-width="4" stroke-linejoin="miter"/>`],
  ['btn-ink.svg', 240, 64, 'Ink skew plate — paper text', `
    <path d="M26 11H228L216 63H14Z" fill="${T.red}"/>
    <path d="M20 6H222L210 58H8Z" fill="${T.ink}" stroke="${T.paper}" stroke-width="3" stroke-linejoin="miter"/>`],
  ['btn-gold.svg', 200, 52, 'Gold tag plate — ink text', `
    <path d="M14 32H198L188 56H6Z" fill="${T.ink}"/>
    <path d="M10 26H192L182 48H2Z" fill="${T.gold}" stroke="${T.ink}" stroke-width="3" stroke-linejoin="miter"/>`],
  ['btn-paper-cut.svg', 236, 64, 'Paper cut-corner plate — ink text', `
    <path d="M9 9H198L241 40L198 63H9Z" fill="${T.red}"/>
    <path d="M5 5H194L237 36L194 59H5Z" fill="${T.paper}" stroke="${T.ink}" stroke-width="4" stroke-linejoin="miter"/>`],
  ['btn-red-cut.svg', 236, 64, 'Red cut-corner plate — white text', `
    <path d="M9 9H198L241 40L198 63H9Z" fill="${T.ink}"/>
    <path d="M5 5H194L237 36L194 59H5Z" fill="${T.red}" stroke="${T.ink}" stroke-width="4" stroke-linejoin="miter"/>`],
  ['btn-ghost-underline.svg', 220, 36, 'Ghost slash underline — red skewed bar', `
    <path d="M10 8H206L210 24H14Z" fill="${T.red}"/>
    <path d="M4 28H214" stroke="${T.ink}" stroke-width="2" stroke-dasharray="12 6"/>`],
  ['btn-arrow-next.svg', 236, 64, 'Next arrow plate — ink with red arrow + label space', `
    <path d="M9 9H196L230 32L196 63H9Z" fill="${T.red}"/>
    <path d="M5 5H190L222 28L190 59H5Z" fill="${T.ink}" stroke="${T.paper}" stroke-width="3" stroke-linejoin="miter"/>
    <path d="M188 20L214 28L188 36L194 28Z" fill="${T.gold}"/>`],
  ['btn-icon-square.svg', 56, 56, 'Icon button frame — cut-corner paper', `
    <path d="M10 10H40L51 21V51H21L10 40Z" fill="${T.ink}" transform="translate(3 3)"/>
    <path d="M6 6H36L47 17V47H17L6 36Z" fill="${T.paper}" stroke="${T.ink}" stroke-width="4" stroke-linejoin="miter"/>`],
  ['fab-new-note.svg', 72, 72, 'New note FAB — clean cut-corner red plate, paper rim, white plus', `
    <path d="M16 12H54L66 24V64H24L8 48V16Z" fill="${T.ink}"/>
    <path d="M10 6H50L62 18V58H20L4 42V12Z" fill="${T.paper}" stroke="${T.ink}" stroke-width="4" stroke-linejoin="miter"/>
    <path d="M13 10H48L57 19V54H22L9 41V14Z" fill="${T.red}"/>
    <path d="M33 22V44M22 33H44" stroke="${T.white}" stroke-width="7" stroke-linecap="square"/>`],
  ['fab-new-note-open.svg', 72, 72, 'New note FAB — open state, ink plate with paper rim, white X', `
    <path d="M16 12H54L66 24V64H24L8 48V16Z" fill="${T.ink}"/>
    <path d="M10 6H50L62 18V58H20L4 42V12Z" fill="${T.paper}" stroke="${T.ink}" stroke-width="4" stroke-linejoin="miter"/>
    <path d="M13 10H48L57 19V54H22L9 41V14Z" fill="${T.ink}"/>
    <path d="M24 23L44 45M44 23L24 45" stroke="${T.white}" stroke-width="7" stroke-linecap="square"/>`],
  ['fab-capture.svg', 88, 88, 'Capture FAB — jagged red plate, white plus, gold spark', `
    <path d="M46 8L78 20L86 52L66 84L30 88L8 62L12 26Z" fill="${T.ink}" transform="translate(0 5)"/>
    <path d="M44 4L76 16L84 48L64 80L28 84L6 58L10 22Z" fill="${T.red}" stroke="${T.ink}" stroke-width="5" stroke-linejoin="miter"/>
    <path d="M45 26V62M27 44H63" stroke="${T.ink}" stroke-width="12" stroke-linecap="square"/>
    <path d="M45 26V62M27 44H63" stroke="${T.paper}" stroke-width="7" stroke-linecap="square"/>
    <path d="M70 16L73 24L81 27L73 30L70 38L67 30L59 27L67 24Z" fill="${T.gold}" stroke="${T.ink}" stroke-width="3"/>`],
  ['fab-music.svg', 72, 72, 'Music FAB — ink plate with red shadow and note', `
    <path d="M38 8L62 18L68 44L56 66L28 70L8 54L8 24Z" fill="${T.red}" transform="translate(3 4)"/>
    <path d="M34 4L58 14L64 40L52 62L24 66L4 50L4 20Z" fill="${T.ink}" stroke="${T.paper}" stroke-width="4" stroke-linejoin="miter"/>
    <path d="M44 20V44A8 8 0 1140 37V26L52 23V36A8 8 0 1148 30" fill="none" stroke="${T.paper}" stroke-width="4" stroke-linejoin="miter"/>`],
  ['fab-study.svg', 72, 72, 'Study FAB — gold plate with ink bolt', `
    <path d="M38 8L62 18L68 44L56 66L28 70L8 54L8 24Z" fill="${T.ink}" transform="translate(3 4)"/>
    <path d="M34 4L58 14L64 40L52 62L24 66L4 50L4 20Z" fill="${T.gold}" stroke="${T.ink}" stroke-width="4" stroke-linejoin="miter"/>
    <path d="M38 14L22 38H34L30 58L50 32H38Z" fill="${T.redDeep}" stroke="${T.ink}" stroke-width="3" stroke-linejoin="miter"/>`],
  ['fab-round.svg', 72, 72, 'Round FAB frame — red circle, ink border, hard shadow', `
    <circle cx="39" cy="39" r="32" fill="${T.ink}"/>
    <circle cx="36" cy="36" r="32" fill="${T.red}" stroke="${T.ink}" stroke-width="4"/>`],
  ['nav-label-plate.svg', 140, 34, 'Active nav label plate — red skew tag', `
    <path d="M12 8H130L134 26H16Z" fill="${T.red}"/>
    <path d="M6 4H126L132 22H12Z" fill="${T.red}" stroke="${T.ink}" stroke-width="3" stroke-linejoin="miter"/>`]
];
for (const [file, w, h, title, body] of buttonList) {
  await cat('buttons', `buttons/${file}`, svgWrap(w, h, body, ` role="img" aria-label="${esc(title)}"`), { title, format: 'svg', viewBox: `${w}x${h}` });
}

// ---------------------------------------------------------------------------
// TEXT STICKERS (deformed display text) — semantic page stickers + ratings + tags
// ---------------------------------------------------------------------------
const stickerList = [
  ['sticker-today.svg', 'TODAY', { plate: T.ink, fill: T.paper, accent: T.gold, font: 'display', h: 68, fs: 36 }],
  ['sticker-inbox.svg', 'INBOX', { plate: T.paper, fill: T.ink, accent: T.red, font: 'display', h: 68, fs: 36 }],
  ['sticker-notes.svg', 'NOTES', { plate: T.red, fill: T.white, accent: T.paper, font: 'display', h: 68, fs: 36 }],
  ['sticker-projects.svg', 'PROJECTS', { plate: T.ink, fill: T.paper, accent: T.gold, font: 'display', h: 68, fs: 34 }],
  ['sticker-study.svg', 'STUDY', { plate: T.paper, fill: T.ink, accent: T.cyan, font: 'display', h: 68, fs: 36 }],
  ['sticker-calendar.svg', 'CALENDAR', { plate: T.red, fill: T.white, accent: T.gold, font: 'display', h: 68, fs: 34 }],
  ['sticker-profile.svg', 'PROFILE', { plate: T.ink, fill: T.paper, accent: T.red, font: 'display', h: 68, fs: 34 }],
  ['sticker-workspace.svg', 'WORKSPACE', { plate: T.paper, fill: T.ink, accent: T.cyan, font: 'display', h: 68, fs: 32 }],
  ['sticker-capture.svg', 'CAPTURE', { plate: T.red, fill: T.white, accent: T.gold, font: 'display', h: 60, fs: 30 }],
  ['sticker-level-up.svg', 'LEVEL UP!', { plate: T.ink, fill: T.gold, accent: T.red, font: 'display', h: 78, fs: 40 }],
  ['sticker-saved.svg', 'SAVED!', { plate: T.paper, fill: T.redDeep, accent: T.ink, font: 'display', h: 58, fs: 28 }],
  ['sticker-new.svg', 'NEW!', { plate: T.gold, fill: T.ink, accent: T.red, font: 'display', h: 54, fs: 28 }],
  ['sticker-xp.svg', 'XP +12', { plate: T.ink, fill: T.gold, accent: T.red, font: 'mono', h: 52, fs: 26 }],
  ['rating-again.svg', 'AGAIN', { plate: T.redDeep, fill: T.white, accent: T.ink, font: 'display', h: 54, fs: 26 }],
  ['rating-hard.svg', 'HARD', { plate: T.red, fill: T.white, accent: T.ink, font: 'display', h: 54, fs: 26 }],
  ['rating-good.svg', 'GOOD', { plate: T.gold, fill: T.ink, accent: T.red, font: 'display', h: 54, fs: 26 }],
  ['rating-easy.svg', 'EASY', { plate: T.cyan, fill: T.ink, accent: T.red, font: 'display', h: 54, fs: 26 }],
  ['tag-scrum.svg', 'SCRUM', { plate: T.gold, fill: T.ink, font: 'mono', h: 34, fs: 18, pad: 20 }],
  ['tag-fsrs.svg', 'FSRS', { plate: T.cyan, fill: T.ink, font: 'mono', h: 34, fs: 18, pad: 20 }],
  ['tag-agent.svg', 'AGENT', { plate: T.ink, fill: T.paper, font: 'mono', h: 34, fs: 18, pad: 20 }],
  ['tag-draft.svg', 'DRAFT', { plate: T.paper, fill: T.ink, font: 'mono', h: 34, fs: 18, pad: 20 }]
];
function stickerSvg(label, o) {
  const fs = o.fs || 34, fam = FONT[o.font || 'display'];
  const factor = o.font === 'mono' ? 0.62 : 0.54;
  const W = o.w || Math.round(label.length * fs * factor + (o.pad || 46) * 2);
  const H = o.h || 64;
  const skew = 14;
  const y0 = 7, y1 = H - 7, mid = H / 2;
  const platePath = `M${16 + skew} ${y0}H${W - 10}L${W - 4} ${mid}L${W - 10} ${y1}H${8}L2 ${mid}Z`;
  const shadowPath = `M${20 + skew} ${y0 + 5}H${W - 6}L${W} ${mid + 5}L${W - 6} ${y1 + 5}H${12}L6 ${mid + 5}Z`;
  const accent = o.accent ? `<path d="M${W - 34} ${y0}L${W - 10} ${y0}L${W - 4} ${mid}L${W - 26} ${mid + 4}Z" fill="${o.accent}" opacity=".95"/>` : '';
  const slash = o.accent ? `<path d="M30 ${H - 12}L${W - 60} 12" stroke="${o.accent}" stroke-width="3" opacity=".75"/>` : '';
  const textFillStroke = o.fill === T.white || o.fill === T.gold ? T.ink : T.paper;
  return svgWrap(W, H, `
  <path d="${shadowPath}" fill="${o.shadow || T.ink}"/>
  <path d="${platePath}" fill="${o.plate}" stroke="${T.ink}" stroke-width="4" stroke-linejoin="miter"/>
  ${accent}${slash}
  <g transform="translate(${W / 2 - 4} ${mid}) skewX(-8) translate(-${W / 2 - 4} -${mid})">
    <text x="${W / 2 - 4}" y="${mid + fs * 0.36}" text-anchor="middle" font-family="${fam}" font-size="${fs}" font-weight="900" fill="${o.fill}" stroke="${textFillStroke}" stroke-width="2" stroke-linejoin="miter" paint-order="stroke fill" letter-spacing="0.5">${esc(label)}</text>
  </g>`, ` role="img" aria-label="${esc(label)}"`);
}
for (const [file, label, o] of stickerList) {
  await cat('text', `text/${file}`, stickerSvg(label, o), { title: `Sticker text — ${label}`, text: label, format: 'svg' });
}
// "TAKE YOUR TIME" stacked command prompt (original phrase used in our design docs)
await cat('text', 'text/sticker-take-your-time.svg', svgWrap(380, 190, `
  <g transform="rotate(-3 20 20)">
    <path d="M30 20H242L256 36V84H36L20 68Z" fill="${T.ink}"/>
    <text x="140" y="72" text-anchor="middle" font-family="${FONT.display}" font-size="52" font-weight="900" fill="${T.paper}" stroke="${T.ink}" stroke-width="3">TAKE</text>
  </g>
  <g transform="rotate(2 120 80)">
    <path d="M116 68H344L358 84V132H124L108 114Z" fill="${T.ink}" transform="translate(6 6)"/>
    <path d="M110 62H338L352 78V126H118L102 108Z" fill="${T.red}" stroke="${T.ink}" stroke-width="5"/>
    <text x="228" y="114" text-anchor="middle" font-family="${FONT.sans}" font-size="46" font-weight="900" fill="${T.white}" stroke="${T.ink}" stroke-width="3" paint-order="stroke fill">YOUR</text>
  </g>
  <g transform="rotate(-2 24 140)">
    <path d="M32 134H258L272 150V184H36L20 168Z" fill="${T.ink}" transform="translate(5 5)"/>
    <path d="M26 128H252L266 144V178H30L14 162Z" fill="${T.paper}" stroke="${T.ink}" stroke-width="5"/>
    <text x="146" y="170" text-anchor="middle" font-family="${FONT.display}" font-size="44" font-weight="900" fill="${T.ink}">TIME</text>
  </g>`, ' role="img" aria-label="TAKE YOUR TIME"'), { title: 'Sticker text — TAKE YOUR TIME stacked prompt', text: 'TAKE YOUR TIME', format: 'svg' });

// Ransom MEMENTOS wordmark
const mementosTiles = [
  ['M', T.red, T.white, 'display', -5], ['E', T.paper, T.ink, 'serif', 4], ['M', T.ink, T.paper, 'sans', -3], ['E', T.gold, T.ink, 'display', 3],
  ['N', T.cyan, T.ink, 'display', -4], ['T', T.paper, T.ink, 'mono', 4], ['O', T.red, T.white, 'serif', -3], ['S', T.paper, T.ink, 'display', 5]
];
let memBody = '';
mementosTiles.forEach(([ch, plate, fill, font, rot], i) => {
  const x = 18 + i * 72, y = 22 + (i % 2 ? 8 : 0);
  memBody += `
  <g transform="rotate(${rot} ${x + 32} ${y + 38})">
    <rect x="${x + 5}" y="${y + 5}" width="62" height="72" fill="${T.ink}" opacity=".9"/>
    <rect x="${x}" y="${y}" width="62" height="72" fill="${plate}" stroke="${T.ink}" stroke-width="5"/>
    <text x="${x + 31}" y="${y + 56}" text-anchor="middle" font-family="${FONT[font]}" font-size="${font === 'serif' ? 50 : 48}" font-weight="900" font-style="${font === 'serif' ? 'italic' : 'normal'}" fill="${fill}">${ch}</text>
  </g>`;
});
await cat('text', 'text/wordmark-mementos-ransom.svg', svgWrap(620, 124, memBody, ' role="img" aria-label="Mementos ransom wordmark"'), { title: 'Ransom wordmark — MEMENTOS tiles', format: 'svg' });

// ---------------------------------------------------------------------------
// ICONS — 24px angular family (stroke currentColor, plus sprite)
// ---------------------------------------------------------------------------
const ICONS = {
  today: '<path d="M4 5h12l4 4v11H4z"/><path d="M12 8l1.7 3.4L17 13l-3.3 1.6L12 18l-1.7-3.4L7 13l3.3-1.6z" fill="currentColor" stroke="none"/>',
  inbox: '<path d="M3 6h18l1 8v5H2v-5z"/><path d="M2 13h6l2 3h4l2-3h6"/>',
  notes: '<path d="M5 3h10l4 4v14H5z"/><path d="M14 3v5h5M9 12h7M9 16h5M9 8h3"/>',
  projects: '<path d="M3 4h5v16H3zM10 4h5v10h-5zM17 4h4v13h-4z"/>',
  study: '<path d="M12 6C10 5 7 5 4 6v13c3-1 6-1 8 0 2-1 5-1 8 0V6c-3-1-6-1-8 0zM12 6v13"/>',
  calendar: '<path d="M4 6h13l3 3v11H4z"/><path d="M4 11h16M8 3v4M16 3v4"/>',
  profile: '<circle cx="12" cy="8" r="3.2"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>',
  workspace: '<path d="M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM13 13h8v8h-8z"/>',
  capture: '<path d="M5 4h12l3 3v13H5z"/><path d="M12 8v8M8 12h8"/>',
  search: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l6 6"/>',
  filter: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
  tag: '<path d="M3 3h9l9 9-9 9-9-9z"/><circle cx="8" cy="8" r="1.4" fill="currentColor" stroke="none"/>',
  star: '<path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z" fill="currentColor" stroke="none"/>',
  spark: '<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="currentColor" stroke="none"/><path d="M19 17l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" fill="currentColor" stroke="none"/>',
  bolt: '<path d="M13 2L4 14h6l-2 8 10-13h-6z"/>',
  check: '<path d="M3 13l5 5L21 4"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  close: '<path d="M4 4l16 16M20 4L4 20"/>',
  bell: '<path d="M6 17V10a6 6 0 0112 0v7l2 2H4zM10 21h4"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l4 3"/>',
  bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
  trash: '<path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7"/>',
  edit: '<path d="M4 20l1-5L16 4l4 4L9 19z"/>',
  settings: '<path d="M12 3l2 2.4 3-.5.6 3 2.4 2-1.4 2.7 1.4 2.7-2.4 2-.6 3-3-.5L12 21l-2-2.4-3 .5-.6-3L4 14.1l1.4-2.7L4 8.7l2.4-2 .6-3 3 .5z"/><circle cx="12" cy="12" r="3"/>',
  music: '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  grid: '<path d="M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM13 13h8v8h-8z"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h1M3.5 12h1M3.5 18h1"/>',
  link: '<path d="M10 14a4 4 0 010-6l3-3a4 4 0 016 6l-1.5 1.5M14 10a4 4 0 010 6l-3 3a4 4 0 01-6-6l1.5-1.5"/>',
  'arrow-right': '<path d="M3 12h17M14 5l7 7-7 7"/>',
  'arrow-left': '<path d="M21 12H4M10 5l-7 7 7 7"/>',
  'chevron-down': '<path d="M4 8l8 8 8-8"/>',
  more: '<circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none"/>',
  pin: '<path d="M12 22s7-7 7-12A7 7 0 005 10c0 5 7 12 7 12z"/><circle cx="12" cy="10" r="2.4"/>',
  flag: '<path d="M5 3v19M5 4h13l-3 4 3 4H5"/>',
  archive: '<path d="M3 4h18v4H3zM5 8v12h14V8M9 12h6"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>'
};
const ICON_ATTRS = 'fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" stroke-linejoin="miter"';
for (const [name, body] of Object.entries(ICONS)) {
  await cat('icons', `icons/${name}.svg`, svgWrap(24, 24, `  <g ${ICON_ATTRS}>${body}</g>`, ` role="img" aria-label="${name}"`), { title: `Icon — ${name}`, format: 'svg', size: '24x24' });
}
const spriteSymbols = Object.entries(ICONS).map(([name, body]) => `  <symbol id="i-${name}" viewBox="0 0 24 24"><g ${ICON_ATTRS}>${body}</g></symbol>`).join('\n');
await cat('icons', 'icons/sprite.svg', `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true">\n${spriteSymbols}\n</svg>\n`, { title: 'Mementos icon sprite — 36 angular icons', format: 'svg', symbols: Object.keys(ICONS).length });

// ---------------------------------------------------------------------------
// DECOR — speech bubbles, zaps, stars, panels, torn strips, tags
// ---------------------------------------------------------------------------
const BUBBLE_BASE = 'M16 18L22 8H74L86 16L84 52L72 62H56L38 86L34 62H22L10 54L12 28Z';
const BUBBLE_GLYPHS = {
  bang: '<path d="M44 18h8v22h-8zM44 46h8v8h-8z" fill="${g}"/>',
  question: '<text x="48" y="54" text-anchor="middle" font-family="Impact,Arial Black,sans-serif" font-size="42" font-weight="900" fill="${g}">?</text>',
  note: '<path d="M54 16v22a8 8 0 11-6-7.6V20l14-4v20a8 8 0 11-6-7.6V23z" fill="${g}"/>',
  heart: '<path d="M48 56C31 45 26 39 26 32a9 9 0 0122-6 9 9 0 0122 6c0 7-5 13-22 24z" fill="${g}"/>',
  star: '<path d="M48 14l6 16 16 6-16 6-6 16-6-16-16-6 16-6z" fill="${g}"/>',
  drop: '<path d="M48 14C40 27 32 35 32 44a16 16 0 0032 0c0-9-8-17-16-30z" fill="${g}"/>',
  dots: '<circle cx="30" cy="38" r="4.5" fill="${g}"/><circle cx="48" cy="38" r="4.5" fill="${g}"/><circle cx="66" cy="38" r="4.5" fill="${g}"/>',
  zzz: '<text x="46" y="50" text-anchor="middle" font-family="Impact,Arial Black,sans-serif" font-size="30" font-weight="900" fill="${g}">Zz</text>',
  sparkle: '<path d="M44 16l4 12 12 4-12 4-4 12-4-12-12-4 12-4z" fill="${g}"/><path d="M64 40l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="${g}"/>',
  check: '<path d="M26 40l14 14L68 22" fill="none" stroke="${g}" stroke-width="9" stroke-linecap="square"/>',
  lock: '<path d="M32 38v-8a12 12 0 0124 0v8" fill="none" stroke="${g}" stroke-width="6"/><rect x="24" y="36" width="40" height="28" fill="${g}"/>'
};
for (const [name, glyph] of Object.entries(BUBBLE_GLYPHS)) {
  const g = T.white;
  await cat('decor', `decor/bubble-${name}.svg`, svgWrap(96, 96, `
  <path d="${BUBBLE_BASE}" fill="${T.paper}" transform="translate(5 5)"/>
  <path d="${BUBBLE_BASE}" fill="${T.ink}"/>
  ${glyph.replaceAll('${g}', g)}`, ` role="img" aria-label="Speech bubble ${name}"`), { title: `Speech-bubble icon — ${name}`, format: 'svg', motif: 'bubble' });
}
for (const [suffix, fill] of [['', T.ink], ['-red', T.red], ['-paper', T.paper], ['-gold', T.gold]]) {
  await cat('decor', `decor/bubble-frame-blank${suffix}.svg`, svgWrap(96, 96, `
  <path d="${BUBBLE_BASE}" fill="${T.ink}" opacity=".7" transform="translate(5 5)"/>
  <path d="${BUBBLE_BASE}" fill="${fill}" stroke="${fill === T.ink ? T.paper : T.ink}" stroke-width="3"/>`, ` role="img" aria-label="Blank speech bubble frame"`), { title: `Blank speech-bubble frame${suffix || ' ink'}`, format: 'svg', motif: 'bubble' });
}

const zaps = {
  'zap-bolt.svg': [190, 230, 'M120 8L40 124H98L36 222L170 96H110L150 8Z'],
  'zap-burst.svg': [220, 200, 'M18 108L92 70L64 18L126 62L150 10L160 74L214 84L166 116L196 168L138 142L104 188L100 132L28 150L78 108Z'],
  'zap-shard.svg': [200, 220, 'M160 12L92 92L128 102L28 208L112 122L84 108Z'],
  'zap-small.svg': [120, 110, 'M68 6L24 60H56L20 104L92 46H58L84 6Z']
};
for (const [file, [w, h, d]] of Object.entries(zaps)) {
  await cat('decor', `decor/${file}`, svgWrap(w, h, `
  <path d="${d}" fill="${T.ink}" transform="translate(8 8)"/>
  <path d="${d}" fill="${T.red}" stroke="${T.ink}" stroke-width="5" stroke-linejoin="miter"/>`, ` role="img" aria-label="${file}"`), { title: `Lightning zap — ${file}`, format: 'svg', motif: 'zap' });
}
const sparks = { 'spark-gold.svg': T.gold, 'spark-red.svg': T.red, 'spark-paper.svg': T.paper, 'spark-ink.svg': T.ink };
for (const [file, fill] of Object.entries(sparks)) {
  await cat('decor', `decor/${file}`, svgWrap(120, 120, `
  <path d="M60 8L72 46L112 60L72 74L60 112L48 74L8 60L48 46Z" fill="${fill}" stroke="${T.ink}" stroke-width="6" stroke-linejoin="miter" paint-order="stroke fill"/>`, ` role="img" aria-label="${file}"`), { title: `4-point spark — ${file.replace('.svg', '')}`, format: 'svg', motif: 'spark' });
}
function burstPoints(cx, cy, R, r, n, rot = -Math.PI / 2) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = rot + i * Math.PI / n;
    const rad = i % 2 ? r : R;
    pts.push(`${(cx + Math.cos(a) * rad).toFixed(1)} ${(cy + Math.sin(a) * rad).toFixed(1)}`);
  }
  return 'M' + pts.join('L') + 'Z';
}
await cat('decor', 'decor/burst-red.svg', svgWrap(240, 240, `
  <path d="${burstPoints(120, 120, 108, 58, 16)}" fill="${T.ink}" transform="translate(7 7)"/>
  <path d="${burstPoints(120, 120, 108, 58, 16)}" fill="${T.red}" stroke="${T.ink}" stroke-width="6" stroke-linejoin="miter"/>
  <circle cx="120" cy="120" r="46" fill="${T.ink}"/>
  <circle cx="120" cy="120" r="32" fill="none" stroke="${T.gold}" stroke-width="6"/>
  <path d="${sparkPathLocal(120, 120, 24, 8)}" fill="${T.gold}"/>`, ' role="img" aria-label="Starburst badge"'), { title: 'Starburst badge — red with ink core', format: 'svg', motif: 'burst' });

function sparkPathLocal(cx, cy, R, r) {
  return `M${cx} ${cy - R}L${cx + r} ${cy - r}L${cx + R} ${cy}L${cx + r} ${cy + r}L${cx} ${cy + R}L${cx - r} ${cy + r}L${cx - R} ${cy}L${cx - r} ${cy - r}Z`;
}
await cat('decor', 'decor/spark-gold-ink-outline.svg', svgWrap(120, 120, `<path d="${sparkPathLocal(60, 60, 52, 18)}" fill="${T.gold}" stroke="${T.ink}" stroke-width="7" stroke-linejoin="miter" paint-order="stroke fill"/>`, ' role="img" aria-label="Gold spark"'), { title: 'Gold 4-point spark (ink outline)', format: 'svg', motif: 'spark' });

// Torn paper strip (jagged top and bottom edges)
const tornEdge = (w, seed = 1) => {
  const ptsTop = [], ptsBot = [];
  const n = 22;
  for (let i = 0; i <= n; i++) {
    const x = Math.round((w / n) * i);
    const wobble = Math.round(Math.sin(i * 2.7 + seed) * 7 + Math.cos(i * 1.3 + seed * 2) * 5);
    ptsTop.push(`${x} ${Math.max(4, 20 + wobble)}`);
    ptsBot.push(`${x} ${Math.max(0, 62 - wobble - Math.round(Math.cos(i * 3.1) * 5))}`);
  }
  return `M${ptsTop.join('L')}L${ptsBot.reverse().join('L')}Z`;
};
for (const [file, fill, seed] of [['torn-strip-paper.svg', T.paper, 1], ['torn-strip-ink.svg', T.ink, 2], ['torn-strip-red.svg', T.red, 3]]) {
  const d = tornEdge(640, seed);
  await cat('decor', `decor/${file}`, svgWrap(640, 88, `
  <path d="${d}" fill="${fill}" stroke="${T.ink}" stroke-width="${fill === T.ink ? 0 : 4}" stroke-linejoin="miter"/>`, ` role="img" aria-label="Torn paper strip"`), { title: `Torn paper strip — ${file.replace('.svg', '')}`, format: 'svg', motif: 'torn' });
}
// Torn paper slit frame (comic panel opening) — jagged outer/inner polygons, fill-rule evenodd
let slitOuter = '', slitInner = '';
{
  const top = [], bot = [], topIn = [], botIn = [];
  for (let i = 0; i <= 16; i++) {
    const x = Math.round((640 / 16) * i);
    const t = 26 + Math.round(Math.sin(i * 2.1) * 10 + Math.cos(i * 1.2) * 6);
    const b = 196 - Math.round(Math.cos(i * 1.9) * 12 + Math.sin(i * 2.8) * 6);
    top.push(`${x} ${t}`); bot.push(`${x} ${b}`);
    topIn.push(`${x} ${t + 26 + Math.round(Math.sin(i * 3.3) * 8)}`);
    botIn.push(`${x} ${b - 26 - Math.round(Math.cos(i * 2.6) * 7)}`);
  }
  slitOuter = `M${top.join('L')}L${bot.reverse().join('L')}Z`;
  slitInner = `M${topIn.join('L')}L${botIn.reverse().join('L')}Z`;
}
await cat('decor', 'decor/torn-slit-frame.svg', svgWrap(640, 220, `
  <path d="${slitOuter} ${slitInner}" fill="${T.paper}" fill-rule="evenodd" stroke="${T.ink}" stroke-width="4"/>`, ' role="img" aria-label="Torn paper slit frame"'), { title: 'Torn paper slit frame (overlay)', format: 'svg', motif: 'torn' });

// Panels
await cat('decor', 'decor/panel-cut-ink.svg', svgWrap(360, 230, `
  <defs>
    <clipPath id="pc"><path d="M20 44L48 16H328L348 36V194H40L20 174Z"/></clipPath>
    <pattern id="htp" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="7" cy="7" r="2.6" fill="${T.red}"/></pattern>
  </defs>
  <path d="M20 44L48 16H328L348 36V194H40L20 174Z" fill="${T.ink}"/>
  <g clip-path="url(#pc)"><rect x="300" y="0" width="60" height="230" fill="url(#htp)" opacity=".5"/><path d="M20 190L160 130L200 230H20Z" fill="${T.red}" opacity=".85"/></g>
  <path d="M20 44L48 16H328L348 36V194H40L20 174Z" fill="none" stroke="${T.red}" stroke-width="6" stroke-linejoin="miter"/>`, ' role="img" aria-label="Cut-corner ink panel"'), { title: 'Cut-corner ink panel with red border and star side', format: 'svg', nineSlice: { left: 24, right: 24, top: 44, bottom: 40 } });
await cat('decor', 'decor/panel-cut-red.svg', svgWrap(360, 230, `
  <path d="M24 48L52 20H332L352 40V198H44L24 178Z" fill="${T.ink}"/>
  <path d="M20 44L48 16H328L348 36V194H40L20 174Z" fill="${T.red}" stroke="${T.ink}" stroke-width="6" stroke-linejoin="miter"/>
  <path d="M36 60H332V74H36Z" fill="${T.paper}" opacity=".2"/>`, ' role="img" aria-label="Cut-corner red panel"'), { title: 'Cut-corner red panel with ink border', format: 'svg', nineSlice: { left: 24, right: 24, top: 44, bottom: 40 } });
await cat('decor', 'decor/panel-cut-paper.svg', svgWrap(360, 230, `
  <path d="M24 48L52 20H332L352 40V198H44L24 178Z" fill="${T.red}"/>
  <path d="M20 44L48 16H328L348 36V194H40L20 174Z" fill="${T.paper}" stroke="${T.ink}" stroke-width="6" stroke-linejoin="miter"/>`, ' role="img" aria-label="Cut-corner paper panel"'), { title: 'Cut-corner paper panel with red shadow', format: 'svg', nineSlice: { left: 24, right: 24, top: 44, bottom: 40 } });
await cat('decor', 'decor/panel-cut-ink-plain.svg', svgWrap(360, 230, `
  <path d="M24 48L52 20H332L352 40V198H44L24 178Z" fill="${T.ink}" opacity=".85"/>
  <path d="M20 44L48 16H328L348 36V194H40L20 174Z" fill="${T.ink}" stroke="${T.red}" stroke-width="6" stroke-linejoin="miter"/>`, ' role="img" aria-label="Cut-corner ink panel plain"'), { title: 'Cut-corner ink panel plain', format: 'svg', nineSlice: { left: 24, right: 24, top: 44, bottom: 40 } });

await cat('decor', 'decor/ticket-stub.svg', svgWrap(320, 116, `
  <path d="M18 20H302L316 34V94L302 108H18L6 94V34Z" fill="${T.ink}" transform="translate(6 6)"/>
  <path d="M14 16H298L310 28V88L298 100H14L2 88V28Z" fill="${T.paper}" stroke="${T.ink}" stroke-width="5" stroke-linejoin="miter"/>
  <path d="M84 16V100" stroke="${T.ink}" stroke-width="4" stroke-dasharray="10 8"/>
  <path d="M14 16H70L70 100H14L2 88V28Z" fill="${T.red}" stroke="${T.ink}" stroke-width="5" stroke-linejoin="miter"/>
  <circle cx="84" cy="16" r="9" fill="${T.ink}"/><circle cx="84" cy="100" r="9" fill="${T.ink}"/>`, ' role="img" aria-label="Ticket stub"'), { title: 'Ticket stub frame', format: 'svg', nineSlice: { left: 92, right: 20, top: 22, bottom: 22 } });
await cat('decor', 'decor/stamp-frame.svg', svgWrap(96, 96, `
  <rect x="10" y="10" width="84" height="78" fill="${T.ink}" transform="translate(0 0)"/>
  <rect x="6" y="6" width="84" height="78" fill="${T.paper}" stroke="${T.ink}" stroke-width="4"/>
  <rect x="6" y="6" width="84" height="22" fill="${T.red}" stroke="${T.ink}" stroke-width="4"/>
  <rect x="6" y="62" width="84" height="22" fill="${T.ink}"/>
  <path d="M20 12H76" stroke="${T.paper}" stroke-width="2" opacity=".5"/>`, ' role="img" aria-label="Date stamp frame"'), { title: 'Date stamp frame (red day band, ink weekday band)', format: 'svg' });
await cat('decor', 'decor/ribbon-status.svg', svgWrap(340, 76, `
  <path d="M18 20H330L318 64H6Z" fill="${T.ink}" transform="translate(4 4)"/>
  <path d="M14 16H322L310 60H2Z" fill="${T.red}" stroke="${T.ink}" stroke-width="4" stroke-linejoin="miter"/>
  <path d="M22 60L2 76V56Z" fill="${T.redDeep}" stroke="${T.ink}" stroke-width="4"/>
  <path d="M310 16L340 10V24Z" fill="${T.redDeep}" stroke="${T.ink}" stroke-width="4"/>`, ' role="img" aria-label="Status ribbon"'), { title: 'Status ribbon banner', format: 'svg', nineSlice: { left: 36, right: 36, top: 16, bottom: 16 } });
await cat('decor', 'decor/arrow-skew.svg', svgWrap(200, 84, `
  <path d="M16 30H128L106 6L192 42L106 78L128 54H16Z" fill="${T.ink}" transform="translate(5 5)"/>
  <path d="M12 26H124L102 2L188 38L102 74L124 50H12Z" fill="${T.red}" stroke="${T.ink}" stroke-width="5" stroke-linejoin="miter"/>`, ' role="img" aria-label="Skewed arrow"'), { title: 'Skewed red arrow', format: 'svg' });
await cat('decor', 'decor/cross-mark.svg', svgWrap(96, 96, `
  <path d="M22 6L48 30L74 6L90 22L64 48L90 74L74 90L48 64L22 90L6 74L32 48L6 22Z" fill="${T.ink}" transform="translate(4 4)"/>
  <path d="M22 6L48 30L74 6L90 22L64 48L90 74L74 90L48 64L22 90L6 74L32 48L6 22Z" fill="${T.red}" stroke="${T.ink}" stroke-width="4" stroke-linejoin="miter"/>`, ' role="img" aria-label="Cross mark"'), { title: 'Red cross mark', format: 'svg' });
await cat('decor', 'decor/slash-bar.svg', svgWrap(320, 44, `
  <path d="M16 6H300L284 38H0Z" fill="${T.red}" stroke="${T.ink}" stroke-width="4" stroke-linejoin="miter"/>
  <path d="M20 12H280" stroke="${T.paper}" stroke-width="2" opacity=".5"/>`, ' role="img" aria-label="Slash bar"'), { title: 'Red slash bar divider', format: 'svg' });
await cat('decor', 'decor/key-chip.svg', svgWrap(48, 48, `
  <path d="M8 10H38L42 14V40L38 44H10L6 40V14Z" fill="${T.paper}" stroke="${T.paper}" stroke-width="3"/>
  <path d="M8 8H36L40 12V36L36 40H10L6 36V12Z" fill="${T.ink}" stroke="${T.paper}" stroke-width="3" stroke-linejoin="miter"/>`, ' role="img" aria-label="Key chip frame"'), { title: 'Key chip frame (keyboard hint)', format: 'svg' });
await cat('decor', 'decor/divider-slash.svg', svgWrap(320, 18, `
  <path d="M0 12L320 4" stroke="${T.red}" stroke-width="4"/>
  <path d="M0 6L320 0" stroke="${T.ink}" stroke-width="2" opacity=".4"/>`, ' role="img" aria-label="Divider slash"'), { title: 'Slash divider line', format: 'svg' });

// ---------------------------------------------------------------------------
// PATTERNS
// ---------------------------------------------------------------------------
for (const [file, fill, size, r] of [
  ['pattern-halftone-ink.svg', T.ink, 16, 3.4], ['pattern-halftone-red.svg', T.red, 16, 3.4], ['pattern-halftone-paper.svg', T.paper, 16, 3.4]
]) {
  await cat('patterns', `patterns/${file}`, svgWrap(size, size, `<rect width="${size}" height="${size}" fill="none"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="${fill}"/>`), { title: `Halftone tile — ${file.replace('.svg', '')}`, format: 'svg', tile: true });
}
// star-maze tile (original geometric star pattern, red on ink)
function starMazeTile() {
  const W = 300;
  let body = `<rect width="${W}" height="${W}" fill="${T.ink}"/>`;
  const centers = [[54, 56, 46, 20, 5, 0.2], [164, 46, 62, 26, 6, -0.15], [256, 96, 48, 20, 5, 0.4], [104, 152, 70, 30, 7, 0], [212, 190, 50, 22, 5, 0.25], [44, 240, 56, 24, 6, -0.3], [168, 268, 46, 20, 5, 0.12]];
  for (const [cx, cy, R, r, n, rot] of centers) {
    for (let k = 0; k < 3; k++) {
      const RR = R - k * 9, rr = r - k * 4;
      body += `\n  <path d="${starPathAt(cx, cy, RR, rr, n, rot + k * 0.12)}" fill="none" stroke="${T.red}" stroke-width="${7 - k * 1.6}" stroke-linejoin="miter"/>`;
    }
  }
  // small filled stars + zigzag accents
  for (const [cx, cy, R] of [[118, 82, 14], [238, 140, 12], [30, 150, 11], [134, 214, 13], [262, 250, 12], [204, 22, 10], [74, 288, 10]]) {
    body += `\n  <path d="${starPathAt(cx, cy, R, R * 0.44, 5, 0.3)}" fill="${T.red}"/>`;
  }
  body += `\n  <path d="M0 120L30 100L44 124L70 104L90 130" fill="none" stroke="${T.red}" stroke-width="6" stroke-linejoin="miter"/>`;
  body += `\n  <path d="M210 118L238 96L252 122L280 98L300 118" fill="none" stroke="${T.red}" stroke-width="6" stroke-linejoin="miter"/>`;
  return svgWrap(W, W, body, ' role="img" aria-label="Star maze pattern tile"');
}
function starPathAt(cx, cy, R, r, n, rot) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = rot - Math.PI / 2 + i * Math.PI / n;
    const rad = i % 2 ? r : R;
    pts.push(`${(cx + Math.cos(a) * rad).toFixed(1)} ${(cy + Math.sin(a) * rad).toFixed(1)}`);
  }
  return 'M' + pts.join('L') + 'Z';
}
await cat('patterns', 'patterns/pattern-star-maze.svg', starMazeTile(), { title: 'Star-maze pattern tile (red on ink)', format: 'svg', tile: true });
await cat('patterns', 'patterns/pattern-chevron.svg', svgWrap(80, 40, `
  <path d="M0 32L20 8L40 32L60 8L80 32" fill="none" stroke="${T.red}" stroke-width="8" stroke-linejoin="miter"/>
  <path d="M0 40L20 16L40 40L60 16L80 40" fill="none" stroke="${T.ink}" stroke-width="4" stroke-linejoin="miter"/>`), { title: 'Chevron stripe tile', format: 'svg', tile: true });
await cat('patterns', 'patterns/pattern-hazard.svg', svgWrap(64, 64, `
  <rect width="64" height="64" fill="${T.ink}"/>
  <path d="M-16 48L16 16H32L0 48zM0 64L32 32H48L16 64zM32 48L64 16H80L48 48zM-16 16L0 0H16L-16 32z" fill="${T.red}"/>`), { title: 'Hazard stripes tile (red/ink)', format: 'svg', tile: true });
await cat('patterns', 'patterns/pattern-rings.svg', svgWrap(220, 220, `
  <g fill="none" stroke="${T.red}" stroke-width="10">
    <circle cx="220" cy="0" r="180"/><circle cx="220" cy="0" r="130"/><circle cx="220" cy="0" r="80"/><circle cx="220" cy="0" r="30"/>
  </g>`, ' role="img" aria-label="Concentric rings corner tile"'), { title: 'Concentric ring arcs corner tile', format: 'svg', tile: true });
await cat('patterns', 'patterns/pattern-notebook.svg', svgWrap(64, 64, `
  <rect width="64" height="64" fill="${T.paper}"/>
  <path d="M0 48H64" stroke="#8aa0b8" stroke-width="2"/>
  <path d="M12 0V64" stroke="#e07b76" stroke-width="2"/>`), { title: 'Notebook ruled-paper tile', format: 'svg', tile: true });
await cat('patterns', 'patterns/pattern-blueprint.svg', svgWrap(64, 64, `
  <rect width="64" height="64" fill="${T.ink}"/>
  <path d="M0 32H64M32 0V64" stroke="${T.red}" stroke-width="1.4" opacity=".55"/>
  <path d="M0 64H64M64 0V64" stroke="${T.red}" stroke-width="1.4" opacity=".35"/>`), { title: 'Blueprint grid tile', format: 'svg', tile: true });

// ---------------------------------------------------------------------------
// ASSETS CSS — consumable CSS for web & mobile
// ---------------------------------------------------------------------------
const css = `/* Mementos asset styles — P5-inspired system for web + mobile.
   Tokens fall back to Mementos design tokens; link tokens.css first when present. */
:root {
  --m-ink: var(--mementos-ink, #0a0a0a);
  --m-paper: var(--mementos-paper, #f5f1e8);
  --m-white: var(--mementos-white, #ffffff);
  --m-red: var(--mementos-red, #e60012);
  --m-red-deep: var(--mementos-red-deep, #b00010);
  --m-cyan: var(--mementos-cyan, #35ddf0);
  --m-gold: var(--mementos-gold, #ffd23f);
  --m-meta-paper: var(--mementos-meta-on-paper, #5a5752);
  --m-meta-ink: var(--mementos-meta-on-ink, #b8b4ab);
  --m-display: var(--mementos-font-display, Impact, "Haettenschweiler", "Arial Narrow Bold", "Arial Black", sans-serif);
  --m-body: var(--mementos-font-body, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif);
  --m-mono: var(--mementos-font-mono, "Courier New", ui-monospace, SFMono-Regular, Menlo, monospace);
  --m-bg-scrim: linear-gradient(180deg, rgba(10,10,10,.45) 0%, rgba(10,10,10,.78) 58%, rgba(10,10,10,.94) 100%);
  --m-bg-blur: 10px;
  --m-tap-min: 44px;
}

/* Attention scrims: dim + desaturate a busy background so content and focus win */
.m-bg { position: relative; isolation: isolate; background-color: var(--m-ink); background-size: cover; background-position: center; }
.m-bg > .m-bg__scrim { position: absolute; inset: 0; z-index: 0; pointer-events: none; background: var(--m-bg-scrim); }
.m-bg > .m-bg__scrim--soft { background: linear-gradient(180deg, rgba(10,10,10,.35) 0%, rgba(10,10,10,.70) 100%); }
.m-bg > .m-bg__scrim--focus { background: radial-gradient(120% 80% at 50% 35%, rgba(10,10,10,.25) 0%, rgba(10,10,10,.86) 100%); }
.m-bg > .m-bg__scrim--blur { background: rgba(10,10,10,.55); backdrop-filter: blur(var(--m-bg-blur)) saturate(.6); -webkit-backdrop-filter: blur(var(--m-bg-blur)) saturate(.6); }
.m-bg > :not(.m-bg__scrim) { position: relative; z-index: 1; }
.m-bg__dim { filter: saturate(.45) brightness(.55); }

/* Cut-corner plates */
.m-plate { position: relative; background: var(--m-paper); color: var(--m-ink); border: 2px solid var(--m-ink); box-shadow: 5px 5px 0 var(--m-red); clip-path: polygon(14px 0, 100% 0, 100% calc(100% - 14px), calc(100% - 14px) 100%, 0 100%, 0 14px); }
.m-plate--ink { background: var(--m-ink); color: var(--m-paper); border-color: var(--m-paper); box-shadow: 5px 5px 0 var(--m-red-deep); }
.m-plate--red { background: var(--m-red); color: var(--m-white); border-color: var(--m-ink); box-shadow: 5px 5px 0 var(--m-ink); }
.m-plate--gold { background: var(--m-gold); color: var(--m-ink); border-color: var(--m-ink); box-shadow: 5px 5px 0 var(--m-ink); }
.m-plate--flat { box-shadow: none; }

/* Sticker text (deformed display) — keep short, never for paragraphs */
.m-sticker { display: inline-block; font-family: var(--m-display); font-weight: 900; font-size: clamp(18px, 4vw, 28px); line-height: 1; letter-spacing: .03em; text-transform: uppercase; color: var(--m-paper); background: var(--m-ink); border: 2px solid var(--m-ink); padding: 6px 14px 5px; transform: skewX(-8deg) rotate(-1.5deg); box-shadow: 4px 4px 0 var(--m-red); }
.m-sticker--red { background: var(--m-red); color: var(--m-white); box-shadow: 4px 4px 0 var(--m-ink); }
.m-sticker--paper { background: var(--m-paper); color: var(--m-ink); box-shadow: 4px 4px 0 var(--m-red); }
.m-sticker--gold { background: var(--m-gold); color: var(--m-ink); box-shadow: 4px 4px 0 var(--m-red); }
.m-sticker--cyan { background: var(--m-cyan); color: var(--m-ink); box-shadow: 4px 4px 0 var(--m-ink); }
.m-sticker--outline { background: transparent; color: var(--m-paper); box-shadow: none; border: 0; text-shadow: 2px 2px 0 var(--m-ink), -2px 2px 0 var(--m-ink), 2px -2px 0 var(--m-ink), -2px -2px 0 var(--m-ink); }

/* Buttons: skew plates with states; focus never hidden behind decoration */
.m-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: var(--m-tap-min); padding: 10px 20px; font-family: var(--m-display); font-size: 16px; font-weight: 900; letter-spacing: .06em; text-transform: uppercase; line-height: 1; color: var(--m-white); background: var(--m-red); border: 2px solid var(--m-ink); box-shadow: 4px 4px 0 var(--m-ink); transform: skewX(-6deg); cursor: pointer; text-decoration: none; transition: transform 120ms ease, box-shadow 120ms ease, background-color 120ms ease; }
.m-btn > * { transform: skewX(6deg); }
.m-btn:hover { transform: skewX(-6deg) translate(-1px, -1px); box-shadow: 6px 6px 0 var(--m-ink); background: #f01426; }
.m-btn:active { transform: skewX(-6deg) translate(2px, 2px); box-shadow: 1px 1px 0 var(--m-ink); }
.m-btn:focus-visible { outline: 3px solid var(--m-cyan); outline-offset: 3px; }
.m-btn[disabled], .m-btn[aria-disabled="true"] { opacity: .45; cursor: not-allowed; box-shadow: none; transform: none; filter: grayscale(.3); }
.m-btn--secondary { background: var(--m-paper); color: var(--m-ink); box-shadow: 4px 4px 0 var(--m-red); }
.m-btn--secondary:hover { background: var(--m-white); box-shadow: 6px 6px 0 var(--m-red); }
.m-btn--ink { background: var(--m-ink); color: var(--m-paper); border-color: var(--m-paper); box-shadow: 4px 4px 0 var(--m-red); }
.m-btn--gold { background: var(--m-gold); color: var(--m-ink); }

/* Floating action buttons (FAB) */
.m-fab { position: relative; display: inline-flex; align-items: center; justify-content: center; width: 56px; height: 56px; min-width: var(--m-tap-min); min-height: var(--m-tap-min); color: var(--m-paper); background: var(--m-red); border: 3px solid var(--m-ink); box-shadow: 4px 4px 0 var(--m-ink); transform: rotate(-4deg); cursor: pointer; clip-path: polygon(50% 0, 78% 10%, 100% 34%, 96% 68%, 74% 96%, 40% 100%, 10% 84%, 0 54%, 6% 20%); transition: transform 160ms ease, box-shadow 160ms ease; }
.m-fab:hover { transform: rotate(-2deg) scale(1.05); box-shadow: 6px 7px 0 var(--m-ink); }
.m-fab:active { transform: rotate(0) scale(.97); box-shadow: 2px 2px 0 var(--m-ink); }
.m-fab:focus-visible { outline: 3px solid var(--m-cyan); outline-offset: 3px; }
.m-fab--ink { background: var(--m-ink); border-color: var(--m-paper); color: var(--m-paper); box-shadow: 4px 4px 0 var(--m-red); }
.m-fab--gold { background: var(--m-gold); color: var(--m-ink); border-color: var(--m-ink); box-shadow: 4px 4px 0 var(--m-red); }
.m-fab--round { clip-path: none; border-radius: 50%; }
.m-fab--note { clip-path: polygon(14% 0, 100% 0, 100% 86%, 86% 100%, 0 100%, 0 14%); background: var(--m-red); color: var(--m-white); border: 0; box-shadow: 4px 4px 0 var(--m-ink); transform: none; border-radius: 0; }
.m-fab--note:hover { transform: translateY(-2px); box-shadow: 6px 6px 0 var(--m-ink); }
.m-fab--sm { width: 44px; height: 44px; }
.m-fab__spark { position: absolute; top: -6px; right: -8px; width: 20px; height: 20px; color: var(--m-gold); }
.m-fab svg { width: 24px; height: 24px; }

/* Mobile bottom navigation — locked Mementos spec (matches 19-view-profile.html): straight full-width 80px paper bar, centred items, single floating red focus circle (56px, top -28px) with 68px ink cut-out disk behind it, label always visible */
.m-nav { position: fixed; left: 0; right: 0; bottom: 0; z-index: 40; display: flex; align-items: stretch; justify-content: space-around; height: 80px; padding: 0 6px calc(0px + env(safe-area-inset-bottom, 0px)); background: var(--m-paper); border-radius: 20px 20px 0 0; }
.m-nav__item { position: relative; z-index: 2; flex: 1 1 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; min-height: 48px; min-width: var(--m-tap-min); padding: 0 2px; color: var(--m-ink); text-decoration: none; background: transparent; border: 0; cursor: pointer; font-family: var(--m-display); font-size: 11px; font-weight: 400; letter-spacing: .06em; line-height: 1; text-transform: uppercase; }
.m-nav__item svg { width: 24px; height: 24px; position: relative; z-index: 4; color: var(--m-ink); flex: 0 0 auto; }
.m-nav__item .m-nav__label { position: relative; z-index: 4; background: var(--m-paper); white-space: nowrap; }
.m-nav__item:focus-visible { outline: 3px solid var(--m-cyan); outline-offset: 2px; box-shadow: 0 0 0 2px var(--m-ink); border-radius: 6px; }
.m-nav__item:focus-visible .m-nav__label { background: transparent; }
.m-nav__item[aria-current="page"]::before { content: ""; position: absolute; left: 50%; top: -34px; transform: translateX(-50%); width: 68px; height: 68px; border-radius: 50%; background: var(--m-ink); z-index: 1; pointer-events: none; }
.m-nav__item[aria-current="page"] svg { position: absolute; top: -28px; left: 50%; transform: translateX(-50%); width: 56px; height: 56px; padding: 16px; box-sizing: border-box; border-radius: 50%; background: var(--m-red); color: var(--m-white); border: 0; box-shadow: none; z-index: 5; }
.m-nav__item[aria-current="page"] .m-nav__label { color: var(--m-red-deep); background: var(--m-paper); padding: 2px 4px; transform: translateY(14px); }
.m-nav__badge { position: absolute; top: 10px; right: calc(50% - 30px); z-index: 5; background: var(--m-gold); color: var(--m-ink); border: 1.5px solid var(--m-ink); font-family: var(--m-mono); font-size: 11px; font-weight: 700; padding: 0 5px; line-height: 1.5; }
.m-nav__meta { position: absolute; top: -22px; right: 10px; z-index: 3; font-family: var(--m-mono); font-size: 9px; letter-spacing: .12em; color: var(--m-paper); background: var(--m-ink); padding: 2px 6px; transform: rotate(-3deg); }

/* Desktop sticky command rail variants (web) */
.m-rail { display: flex; flex-direction: column; gap: 6px; width: 100%; }
.m-rail__link { position: relative; display: flex; align-items: center; gap: 10px; min-height: 44px; padding: 8px 12px; color: var(--m-paper); text-decoration: none; font-family: var(--m-display); font-size: 17px; letter-spacing: .05em; text-transform: uppercase; border: 2px solid transparent; transform: skewX(-4deg); }
.m-rail__link svg { width: 22px; height: 22px; flex: 0 0 auto; }
.m-rail__link:hover { color: var(--m-ink); background: var(--m-paper); border-color: var(--m-ink); box-shadow: 4px 4px 0 var(--m-red); }
.m-rail__link[aria-current="page"] { color: var(--m-white); background: var(--m-red); border-color: var(--m-ink); box-shadow: 4px 4px 0 var(--m-paper); }
.m-rail__link:focus-visible { outline: 3px solid var(--m-cyan); outline-offset: 3px; }
.m-rail__meta { margin-left: auto; font-family: var(--m-mono); font-size: 11px; letter-spacing: .06em; color: inherit; opacity: .8; }

/* Calendar day numerals — white default, cyan Saturday, red Sunday/holiday */
.m-cal-day { display: inline-flex; align-items: center; justify-content: center; font-family: var(--m-display); font-weight: 900; font-stretch: condensed; font-size: clamp(28px, 5vw, 46px); line-height: .9; color: #fff; text-shadow: 0 0 0 transparent; -webkit-text-stroke: 0; paint-order: stroke fill; }
.m-cal-day--white { color: #fff; -webkit-text-stroke: 2px var(--m-ink); text-shadow: 3px 3px 0 var(--m-ink); }
.m-cal-day--cyan { color: var(--m-cyan); -webkit-text-stroke: 2px var(--m-paper); text-shadow: 2px 2px 0 var(--m-ink); }
.m-cal-day--red { color: var(--m-red); -webkit-text-stroke: 2px var(--m-paper); text-shadow: 2px 2px 0 var(--m-ink); }

/* Utility texture backgrounds (no image files needed) */
.m-halftone { background-image: radial-gradient(circle, currentColor 1.5px, transparent 1.8px); background-size: 9px 9px; }
.m-hazard { background-image: repeating-linear-gradient(-45deg, var(--m-red) 0 14px, var(--m-ink) 14px 28px); }
.m-chevron { background-image: repeating-linear-gradient(135deg, var(--m-red) 0 8px, transparent 8px 18px); }

@media (prefers-reduced-motion: reduce) { .m-btn, .m-fab { transition: none !important; } }
`;
await emit('mementos-assets.css', css);

// ---------------------------------------------------------------------------
// BACKGROUNDS manifest (files already generated as PNG)
// ---------------------------------------------------------------------------
const bgPages = [
  ['today', 'Today', 'bg-today-subway.png', 'bg-today-subway-wide.png', 'Empty subway platform, one-point perspective, red safety line, ceiling lights, halftone shadows.', 'Calm dark upper third on mobile; left half on desktop. Scrim: linear ink 45%→92% on mobile, left-to-right ink 88%→30% on desktop.'],
  ['inbox', 'Inbox', 'bg-inbox-letters.png', 'bg-inbox-letters-wide.png', 'Torn paper strips, cream envelopes, crimson seal burst, halftone shading.', 'Envelopes occupy the top (mobile) / right edge (desktop). Content sits over the calm ink area with a soft bottom scrim.'],
  ['notes', 'Notes', 'bg-notes-notebook.png', 'bg-notes-notebook-wide.png', 'Dark desk, open cream notebook with ruled pages, red pencil, gold clip glint.', 'Notebook sits lower centre (mobile) / right (desktop); editor panels overlay the calm ink zone (left/upper).'],
  ['projects', 'Projects', 'bg-projects-blueprint.png', 'bg-projects-blueprint-wide.png', 'Hazard stripes, blueprint grid, steel beams and scaffolding, star-maze tile corner.', 'Motif on right (desktop) / top (mobile); keep kanban columns on ink with 70–80% scrim.'],
  ['study', 'Study', 'bg-study-classroom.png', 'bg-study-classroom-wide.png', 'Night classroom, desk silhouettes, crimson windows, ceiling light strips, halftone.', 'Windows on right (desktop) / bottom (mobile); flashcard deck sits on centre ink with focus scrim.'],
  ['calendar', 'Calendar', 'bg-calendar-skyline.png', 'bg-calendar-skyline-wide.png', 'Night city skyline with red window dots and crimson sky, halftone texture.', 'Skyline lower third (landscape) / lower two-thirds (portrait); date numerals overlay skyline directly, month banner on calm sky.'],
  ['profile', 'Profile', 'bg-profile-burst.png', 'bg-profile-burst-wide.png', 'Crimson starburst, concentric ring arcs, cream torn ribbon, gold sparkle.', 'Burst right (desktop) / centre-top (mobile); white data plates carry profile stats over the calm ink.'],
  ['workspace', 'Workspace', 'bg-workspace-train.png', 'bg-workspace-train-wide.png', 'Empty subway train interior, benches, handrails, red stripe, ad-card frames.', 'Vanishing point right (desktop) / centre (mobile); panels overlay dark ceiling and left wall.'],
  ['capture', 'Capture / hub', 'bg-capture-zap.png', 'bg-capture-zap-wide.png', 'Red lightning shards over ink halftone, torn white paper edges, gold sparkle.', 'Explosion right (desktop) / centre (mobile); capture sheet cards overlay calm ink with strong scrim.'],
  ['title', 'Title / onboarding', 'bg-title-slabs.png', 'bg-title-slabs-wide.png', 'Diagonal red/ink/cream cut-paper slabs, halftone ground, gold sparkle.', 'Slabs right/edges; headline lockup and CTA sit on the calm dark left field.']
];
for (const [id, page, portrait, wide, motif, calm] of bgPages) {
  manifest.categories.backgrounds.push({ page: id, title: page, portrait: `assets/backgrounds/${portrait}`, wide: `assets/backgrounds/${wide}`, motif, calmZones: calm });
}
manifest.pages = Object.fromEntries(bgPages.map(([id, page, portrait, wide, motif, calm]) => [id, {
  title: page, background: { mobile: `assets/backgrounds/${portrait}`, web: `assets/backgrounds/${wide}` }, motif, scrim: calm
}]));

await writeFile(join(ASSETS, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(`Generated ${written.length} SVG/CSS files + manifest.json across ${Object.keys(manifest.categories).length} categories.`);
