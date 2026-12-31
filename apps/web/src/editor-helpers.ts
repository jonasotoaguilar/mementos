export interface FoldRange {
  level: number;
  text: string;
  start: number;
  end: number;
}
export function computeFoldRanges(html: string): FoldRange[] {
  const ranges: FoldRange[] = [];
  const re = /<h([23])\b[^>]*>(.*?)<\/h\1>/gi;
  let m: RegExpExecArray | null;
  const heads: { level: number; text: string; start: number }[] = [];
  while ((m = re.exec(html))) {
    const text = m[2]!.replace(/<[^>]+>/g, "").trim();
    heads.push({ level: Number(m[1]), text, start: m.index });
  }
  for (let i = 0; i < heads.length; i++) {
    const h = heads[i]!;
    let end = html.length;
    for (let j = i + 1; j < heads.length; j++) {
      if (heads[j]!.level <= h.level) {
        end = heads[j]!.start;
        break;
      }
    }
    ranges.push({ ...h, end });
  }
  return ranges;
}

export interface CornellParsed {
  cues: string[];
  notes: string[];
  notesText: string;
  summary: string;
  pairs: { cue: string; answer: string }[];
}
function sectionLines(md: string, names: string[]): string[] {
  const lines = md.split(/\r?\n/);
  const out: string[] = [];
  let inSec = false;
  for (const line of lines) {
    const hm = /^#{1,6}\s+(.*)$/.exec(line);
    if (hm) {
      const title = hm[1]!.trim().toLowerCase();
      inSec = names.includes(title);
      continue;
    }
    if (inSec) out.push(line);
  }
  return out;
}
function entries(lines: string[]): string[] {
  const items: string[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const bullet = /^[-*+]\s+(?:\[[ xX]\]\s+)?(.*)$/.exec(line) || /^\d+\.\s+(.*)$/.exec(line);
    if (bullet) items.push(bullet[1]!.trim());
    else if (items.length && !/^#{1,6}\s/.test(line) && items[items.length - 1]) {
      // continuation paragraph becomes its own entry if no bullet context? append as separate if previous ended?
      // Treat plain paragraphs as entries when they are standalone lines
      items.push(line);
    } else items.push(line);
  }
  return items.filter(Boolean);
}
export function parseCornell(markdown: string): CornellParsed | null {
  const cueLines = sectionLines(markdown, ["cue", "cues"]);
  const hasCueHeading = /^#{1,6}\s+cues?\s*$/im.test(markdown);
  const hasNotesHeading = /^#{1,6}\s+notes\s*$/im.test(markdown);
  if (!hasCueHeading || !hasNotesHeading) return null;
  const cues = entries(cueLines);
  const notes = entries(sectionLines(markdown, ["notes"]));
  const notesText = notes.join("\n");
  const summary = sectionLines(markdown, ["summary"])
    .map((s) => s.trim())
    .filter(Boolean)
    .join("\n")
    .trim();
  const pairs = cues.map((cue, i) => ({ cue, answer: notes[i] ?? notesText }));
  return { cues, notes, notesText, summary, pairs };
}
export function isCornell(markdown: string): boolean {
  return parseCornell(markdown) !== null;
}
