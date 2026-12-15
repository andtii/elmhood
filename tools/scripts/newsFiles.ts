// The news files in `news/` (packages/protocol/src/news.ts, AGENTS.md section 41): reading and
// checking them, for `pnpm news` (news.ts), the tests, the build and `pnpm release`.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { NEWS_PICTURE, NEWS_THUMB, newsProblems, sortNews, type News, type NewsFile } from '../../packages/protocol/src/news.ts';
import { inKommun, type Kommun } from '../../packages/protocol/src/kommun.ts';

export const NEWS_DIR = resolve(import.meta.dirname, '../../news');

/** A JPEG's width and height, from its frame header; null: not a JPEG. Pure. */
export function jpegSize(b: Uint8Array): { w: number; h: number } | null {
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  for (let i = 2; i + 9 < b.length;) {
    if (b[i] !== 0xff) return null;
    const k = b[i + 1]!;
    if (k === 0xff) { i++; continue; }
    // a frame header (SOF0..15), but for the tables that share its numbers
    if (k >= 0xc0 && k <= 0xcf && k !== 0xc4 && k !== 0xc8 && k !== 0xcc) return { h: (b[i + 5]! << 8) | b[i + 6]!, w: (b[i + 7]! << 8) | b[i + 8]! };
    i += 2 + ((b[i + 2]! << 8) | b[i + 3]!);
  }
  return null;
}

/** What is wrong with the picture of a piece of news (and its small one beside it). */
export function pictureProblems(file: string): string[] {
  if (!existsSync(file)) return ['no picture: `pnpm news picture <slug>`, or a JPEG of your own beside it'];
  const size = statSync(file).size, d = jpegSize(readFileSync(file));
  const bad: string[] = [];
  if (!d) return ['the picture is not a JPEG'];
  if (d.w !== NEWS_PICTURE.w || d.h !== NEWS_PICTURE.h) bad.push(`the picture is ${d.w} x ${d.h}, not ${NEWS_PICTURE.w} x ${NEWS_PICTURE.h}`);
  if (size > NEWS_PICTURE.maxBytes) bad.push(`the picture is ${Math.round(size / 1000)} kB, at most ${NEWS_PICTURE.maxBytes / 1000}`);
  // the small one is made by `pnpm news picture` (or `pnpm news small`); without it Historiken shows the large one
  const small = smallOf(file);
  if (existsSync(small)) {
    const t = jpegSize(readFileSync(small)), tb = statSync(small).size;
    if (!t || t.w !== NEWS_THUMB.w || t.h !== NEWS_THUMB.h) bad.push(`the small picture must be a JPEG of ${NEWS_THUMB.w} x ${NEWS_THUMB.h}: \`pnpm news small\``);
    else if (tb > NEWS_THUMB.maxBytes) bad.push(`the small picture is ${Math.round(tb / 1000)} kB, at most ${NEWS_THUMB.maxBytes / 1000}`);
  }
  return bad;
}

/** `<slug>.jpg` → `<slug>.small.jpg`. */
export const smallOf = (file: string) => file.replace(/\.jpg$/, '.small.jpg');

const KOMMUN = JSON.parse(readFileSync(resolve(import.meta.dirname, '../../town/kommun.gen.json'), 'utf8')) as Kommun;
/** The places beyond the border that the game had once (a train may still go to Hässleholm). */
const BEYOND = /Osby|Killeberg|Lönsboda|Loshult|Hökön|Örkened/i;
/** The game is Älmhults kommun: the news neither sends anyone beyond its border nor tells of a place there. */
export function beyondProblems(n: Pick<NewsFile, 'title' | 'text' | 'at'>): string[] {
  const bad: string[] = [], name = BEYOND.exec(`${n.title} ${n.text}`)?.[0];
  if (n.at && !inKommun(KOMMUN, n.at.x, n.at.z)) bad.push(`"at" (${n.at.x}, ${n.at.z}) is outside Älmhults kommun`);
  if (name) bad.push(`tells of ${name}, which is outside Älmhults kommun`);
  return bad;
}

/** Every piece of news, newest first, and what is wrong with any of them. */
export function readNews(dir = NEWS_DIR): { news: News[]; problems: string[] } {
  const news: News[] = [], problems: string[] = [];
  const files = existsSync(dir) ? readdirSync(dir).sort() : [];
  for (const f of files) {
    if (f.endsWith('.jpg')) { const j = f.replace(/(\.small)?\.jpg$/, '.json'); if (!files.includes(j)) problems.push(`news/${f}: no ${j} beside it`); continue; }
    if (!f.endsWith('.json')) { if (f !== 'README.md') problems.push(`news/${f}: only <slug>.json and <slug>.jpg belong here`); continue; }
    const id = f.slice(0, -5);
    let o: unknown;
    try { o = JSON.parse(readFileSync(join(dir, f), 'utf8')); } catch (e) { problems.push(`news/${f}: ${(e as Error).message}`); continue; }
    const wrong = newsProblems(id, o), bad = [...wrong, ...(wrong.length ? [] : beyondProblems(o as NewsFile)), ...pictureProblems(join(dir, `${id}.jpg`))];
    problems.push(...bad.map((b) => `news/${f}: ${b}`));
    const picture = existsSync(join(dir, `${id}.jpg`));
    if (!wrong.length) news.push({ ...(o as NewsFile), id, picture, ...(picture && existsSync(join(dir, `${id}.small.jpg`)) ? { small: true } : {}) });
  }
  return { news: sortNews(news), problems };
}
