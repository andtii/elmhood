// `pnpm news`: what players hear of a change, on the big screen in Idéverkstan (AGENTS.md section 41).
//
//   pnpm news new <slug> --title "…" --text "…" [--wish 217] [--at x,z,yaw] [--kind game]   write news/<slug>.json
//   pnpm news new <slug> … --history --on 2026-12-09 --kind vehicle --at x,z,yaw
//                                      a piece of the game's history, told afterwards: only Historiken shows it
//   pnpm news picture <slug> [--from x,z,bearing[,up[,fov]]] [--time 14] [--date 2026-06-11] [--weather clear] [--walk 3]
//                                      news/<slug>.jpg: the game from that spot (default: its `at`),
//                                      played from this checkout's `pnpm dev` and `pnpm run server`
//   pnpm news small [<slug>]           news/<slug>.small.jpg beside each picture that has none (or that one), for Historiken
//   pnpm news check                    are all of them as they should be?
//   pnpm news check --pr <number>      ... and does this pull request tell its news? (CI)
//   pnpm news list
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { NEWS_PICTURE, NEWS_THUMB, newsMissing, newsProblems, noNews, type NewsFile, type NewsKind } from '../../packages/protocol/src/news.ts';
import { NEWS_DIR, readNews, smallOf } from './newsFiles.ts';

const { values: o, positionals: [cmd, slug] } = parseArgs({
  allowPositionals: true,
  options: {
    title: { type: 'string' }, text: { type: 'string' }, wish: { type: 'string' }, at: { type: 'string' },
    kind: { type: 'string' }, history: { type: 'boolean' }, on: { type: 'string' },
    from: { type: 'string' }, time: { type: 'string', default: '14' }, date: { type: 'string', default: '2026-06-11' }, weather: { type: 'string', default: 'clear' },
    walk: { type: 'string', default: '0' }, query: { type: 'string', default: '' }, site: { type: 'string' },
    pr: { type: 'string' }, base: { type: 'string', default: 'origin/main' },
  },
});

function fail(msg: string): never { console.error(`news: ${msg}`); process.exit(1); }
const numbers = (s: string, what: string, least: number) => {
  const n = s.split(',').map(Number);
  if (n.length < least || n.some((v) => !Number.isFinite(v))) fail(`${what} takes numbers with commas, not "${s}"`);
  return n;
};
const round = (v: number, k: number) => Math.round(v * k) / k;

if (cmd === 'new') {
  if (!slug) fail('pnpm news new <slug> --title "…" --text "…"');
  const at = o.at ? numbers(o.at, '--at', 2) : null;
  const n: NewsFile = {
    title: o.title ?? '', text: o.text ?? '',
    date: o.on ?? new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Stockholm' }),
    ...(o.wish ? { wish: Number(o.wish.replace(/^#/, '')) } : {}),
    ...(at ? { at: { x: round(at[0]!, 10), z: round(at[1]!, 10), ...(at.length > 2 ? { yaw: round(at[2]!, 100) } : {}) } } : {}),
    ...(o.kind ? { kind: o.kind as NewsKind } : {}),
    ...(o.history ? { history: true as const } : {}),
  };
  const bad = newsProblems(slug, n);
  if (bad.length) fail(bad.join('; '));
  mkdirSync(NEWS_DIR, { recursive: true });
  const file = join(NEWS_DIR, `${slug}.json`);
  if (existsSync(file)) fail(`news/${slug}.json is there already: edit it`);
  writeFileSync(file, `${JSON.stringify(n, null, 2)}\n`);
  console.log(`wrote news/${slug}.json. Now a picture: pnpm news picture ${slug}`);
} else if (cmd === 'picture') {
  if (!slug || !existsSync(join(NEWS_DIR, `${slug}.json`))) fail(`there is no news/${slug}.json: pnpm news new first`);
  const n = JSON.parse(readFileSync(join(NEWS_DIR, `${slug}.json`), 'utf8')) as NewsFile;
  const from = o.from ? numbers(o.from, '--from', 3) : null;
  if (!from && !n.at) fail('say where the picture is taken from: --from x,z,bearing[,up[,fov]] (bearing: degrees from north, clockwise)');
  const [x, z, bearing, up = 2, fov = 55] = from ?? [n.at!.x, n.at!.z, (-(n.at!.yaw ?? 0) * 180) / Math.PI];
  const { playPicture } = await import('./newsPicture.ts');
  const wt = resolve(import.meta.dirname, '../../.worktree.json');
  const port = existsSync(wt) ? (JSON.parse(readFileSync(wt, 'utf8')) as { clientPort?: number }).clientPort ?? 5180 : 5180;
  const bytes = await playPicture({
    site: o.site ?? `http://localhost:${port}`, w: NEWS_PICTURE.w, h: NEWS_PICTURE.h, maxBytes: NEWS_PICTURE.maxBytes,
    x: x!, z: z!, yaw: (-bearing! * Math.PI) / 180, pitch: (up * Math.PI) / 180, fov,
    sky: `date=${o.date}&time=${o.time}&weather=${o.weather}`, walk: Number(o.walk), query: o.query!,
  });
  writeFileSync(join(NEWS_DIR, `${slug}.jpg`), bytes);
  await writeSmall([slug], true);
  console.log(`wrote news/${slug}.jpg (${Math.round(bytes.length / 1000)} kB) and its small one. Look at it before you commit it.`);
} else if (cmd === 'small') {
  const ids = slug ? [slug] : readNews().news.filter((n) => n.picture && !existsSync(smallOf(join(NEWS_DIR, `${n.id}.jpg`)))).map((n) => n.id);
  if (slug && !existsSync(join(NEWS_DIR, `${slug}.jpg`))) fail(`there is no news/${slug}.jpg`);
  await writeSmall(ids, !!slug);
  console.log(ids.length ? `wrote ${ids.map((i) => `news/${i}.small.jpg`).join(', ')}` : 'every picture has its small one');
} else if (cmd === 'list') {
  for (const n of readNews().news) console.log(`${n.date}  ${n.id.padEnd(24)} ${n.history ? '(history) ' : ''}${n.title}${n.wish ? `  (#${n.wish})` : ''}`);
} else if (cmd === 'check') {
  const { news, problems } = readNews();
  if (o.pr) {
    // the text as it is now, not as it was when the job was made: edit it and run the job again
    const body = execFileSync('gh', ['pr', 'view', o.pr, '--json', 'body', '--jq', '.body'], { encoding: 'utf8' });
    const added = execFileSync('git', ['diff', '--name-only', '--diff-filter=AMR', `${o.base}...HEAD`, '--', 'news/'], { encoding: 'utf8' }).split('\n');
    const missing = newsMissing(added, body);
    if (missing) problems.push(missing);
    else if (noNews(body)) console.log(`no news: ${noNews(body)}`);
  }
  if (problems.length) fail(`\n  ${problems.join('\n  ')}`);
  console.log(`news: ${news.length} pieces, all as they should be`);
} else fail('pnpm news new | picture | small | check | list');

/** The small pictures of these, made from their large ones. */
async function writeSmall(ids: string[], again: boolean) {
  const todo = ids.filter((i) => again || !existsSync(join(NEWS_DIR, `${i}.small.jpg`)));
  if (!todo.length) return;
  const { smallPictures } = await import('./newsPicture.ts');
  const out = await smallPictures(todo.map((i) => ({ big: readFileSync(join(NEWS_DIR, `${i}.jpg`)), w: NEWS_THUMB.w, h: NEWS_THUMB.h, maxBytes: NEWS_THUMB.maxBytes })));
  todo.forEach((i, k) => writeFileSync(join(NEWS_DIR, `${i}.small.jpg`), out[k]!));
}
