// What an agent is told about a photo job (`pnpm photos get <n>`, AGENTS.md section 34): which
// building, what each photo shows and how large that is, what there is already. Pure, tested.
import type { Photo, PhotoJob } from '../../packages/protocol/src/photos.ts';
import { bearingOf, sideNameEn, sidesOf, type Pt, type Side } from '../../packages/protocol/src/photoview.ts';
import { outsideDist } from '../../packages/protocol/src/segment.ts';

/** The building as its tile's tile.gen.json has it. */
export type BriefBuilding = {
  id: string; kind: string; name?: string; address?: string;
  footprint: Pt[]; height: number; levels: number; heightSource?: string;
  roof: { shape: string; height: number };
};

export type BriefInput = {
  job: PhotoJob;
  /** in the order of `shown` */
  photos: Photo[];
  /** where the photos lie (absolute) */
  dir: string;
  tile: string;
  building: BriefBuilding | null;
  /** the building's building.tsx, when it has one, and the refs.md that go for it (repo paths) */
  detail: string | null;
  refs: { path: string; text: string }[];
  /** who has claimed the tile, or null */
  claimed: string | null;
  /** a round's tiles: who has claimed each, and what is made by hand there (file names) */
  tiles?: { id: string; claimed: string | null; files: string[] }[];
};

/** The photos in the order an agent looks at them: side by side round the house, or stop by stop on
 *  a round, then by time; those that don't say which last. */
export const shown = (photos: Photo[]) => photos.toSorted((a, b) =>
  (a.side ?? 9) - (b.side ?? 9) || Number(!a.stop) - Number(!b.stop) || (a.stop ?? '').localeCompare(b.stop ?? '', 'sv', { numeric: true }) || a.at - b.at);

/** Whether a job is a round: photos from stop to stop, not of one place. */
export const isRound = (photos: Photo[]) => photos.some((p) => p.stop);

const sideOf = (sides: Side[], p: Photo) => sides.find((s) => s.i === p.side);

const slug = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** `01-south-side.jpg`, on a round `07-hal-3-korg.jpg` */
export function photoFile(n: number, p: Photo, building: BriefBuilding | null): string {
  const s = building && sideOf(sidesOf(building.footprint), p);
  if (!s && p.stop) return `${[String(n + 1).padStart(2, '0'), slug(p.stop), slug(p.what ?? '')].filter(Boolean).join('-')}.jpg`;
  return `${String(n + 1).padStart(2, '0')}${s ? `-${sideNameEn(s).replace(' ', '-')}` : ''}.jpg`;
}

/** The lines of a refs.md about what nobody has seen. */
export function gaps(text: string): string[] {
  const out: string[] = [];
  let under = false;
  for (const line of text.split('\n')) {
    if (/^#/.test(line)) { under = /guess|gap|not (seen|visible|modelled)/i.test(line); continue; }
    const t = line.replace(/^(?:\s*[>*-]\s+)+/, '').trim();
    if (t && (under ? /^\s*[-*]/.test(line) : /guess|not (seen|visible)|unseen|no photo/i.test(t) && !t.startsWith('|'))) out.push(t);
  }
  return out.slice(0, 12);
}

const m = (v: number) => `${v.toFixed(1)} m`;
const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const EIGHT = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
const towards = (bearing: number) => EIGHT[Math.round(bearing / 45) % 8]!;

function from(p: Photo, b: BriefBuilding | null): string {
  if (p.src === 'file') return `not known: a picture the phone had, dated ${day(p.at)}`;
  const parts: string[] = [];
  if (p.x !== undefined && p.z !== undefined) parts.push(b ? `about ${Math.round(outsideDist(b.footprint, p.x, p.z))} m away` : `(${p.x.toFixed(0)}, ${p.z.toFixed(0)})`, `± ${Math.round(p.acc ?? 0)} m`);
  if (p.bearing !== undefined) parts.push(`looking ${towards(p.bearing)}`);
  return parts.join(', ') || 'not known';
}

const PRIVATE = '**The photos are private, and this repository is public.** Never commit them, put them in a pull request or send them anywhere. In what you write: nothing about people, number plates, names on doors or what is seen through windows.';

/** What every brief starts with. */
function opening(i: BriefInput): string[] {
  const { job } = i;
  const L: string[] = [`# Photo job ${job.id}: ${job.label}`, ''];
  L.push(`Real photos of the real place, taken ${day(Math.min(job.at, ...i.photos.map((p) => p.at)))} by ${job.by}. Where they disagree with the game, the photos are right; where they disagree with Street View, whichever is newer.`, '');
  if (job.note) L.push('What the photographer says:', '', ...job.note.split('\n').map((l) => `> ${l}`), '');
  return L;
}

/** The brief of a round: a place photographed stop by stop, over one tile or several. */
function roundBrief(i: BriefInput): string {
  const { job, photos } = i, L = opening(i), tiles = i.tiles ?? [];
  const stops = [...new Set(photos.map((p) => p.stop ?? 'between stops'))];
  L.push('## What to build', '');
  L.push(`- A round: ${photos.length} photos at ${stops.length} stops (${stops.join(', ')}). Build it stop by stop. Asked for one stop only, do that one.`);
  L.push(`- It lies in ${tiles.length} tile${tiles.length === 1 ? '' : 's'}. Each tile is a lane of its own, with a branch and a pull request of its own:`);
  for (const t of tiles) L.push(`  - \`${t.id}\`: ${t.claimed ? `claimed by **${t.claimed}**; unless that is you, don't work in it: ask them or the human` : `free, \`pnpm wt new ${t.id} --agent <your name>\``}. Made by hand there: ${t.files.length ? t.files.map((f) => `\`${f}\``).join(', ') : 'nothing'}.`);
  L.push('- Read what is made by hand there first: much of it may be modelled already, from poorer sources than these photos.', '');

  L.push('## The photos', '', `In \`${i.dir}\`, in the order of the stops. Look at every one. x and z are the game's metres, where the phone was: a few metres from what the photo shows, and as sure as the last column says (under trees that can be worse). Several photos of one thing from different places pin it down.`, '');
  for (const stop of stops) {
    L.push(`### ${stop}`, '', '| File | Of | x, z | Looking | Sure to |', '|---|---|---|---|---|');
    photos.forEach((p, n) => {
      if ((p.stop ?? 'between stops') !== stop) return;
      const at = p.x !== undefined && p.z !== undefined;
      L.push(`| \`${photoFile(n, p, null)}\` | ${p.what ?? ''} | ${at ? `${p.x!.toFixed(1)}, ${p.z!.toFixed(1)}` : 'not known'} | ${p.bearing !== undefined ? `${towards(p.bearing)} (${Math.round(p.bearing)}°)` : 'not known'} | ${at ? `± ${Math.round(p.acc ?? 0)} m` : ''} |`);
    });
    L.push('');
  }
  L.push('Swedish: Hål = hole, Utkast = tee, Korg = basket, Skylt = sign, Stopp = stop.', '');

  const known = i.refs.map((r) => ({ path: r.path, lines: gaps(r.text) })).filter((r) => r.lines.length);
  if (known.length) {
    L.push('## What was guessed before', '', 'The photos may settle these:', '');
    for (const r of known) L.push(`- \`${r.path}\`:`, ...r.lines.map((l) => `  - ${l}`));
    L.push('');
  }

  L.push('## How', '',
    '1. Work in each tile\'s lane (AGENTS.md sections 1, 2 and 6). Data several tiles share lives in one of them.',
    '2. Place things where the photos say, not only how they look: compare with the coordinates the game has now, and move what is clearly wrong. Positions from a map or a sign beat a phone\'s when they are closer than the phone is sure.',
    `3. Before and after: \`pnpm photos compare ${job.id} --stop "${stops[0]}"\` (with \`pnpm dev\` and \`pnpm run server\` running in the tile's worktree) puts each photo beside the game from the same spot. Look at every pair.`,
    `4. In \`refs.md\` write "photo job ${job.id}, ${day(job.at)}", what is now from photos, and take out the gaps that are closed.`,
    `5. When everything is merged: \`pnpm photos done ${job.id} --pr <number>\`.`, '',
    PRIVATE, '');
  return L.join('\n');
}

/** The whole brief, as Markdown. */
export function brief(i: BriefInput): string {
  if (isRound(i.photos) && !i.building) return roundBrief(i);
  const { job, building: b } = i;
  const sides = b ? sidesOf(b.footprint).toSorted((p, q) => p.bearing - q.bearing) : [];
  const L = opening(i);

  L.push('## What to build', '');
  if (b) {
    L.push(`- Building \`${b.id}\` (${[b.name, b.address, b.kind].filter(Boolean).join(', ')}) in tile \`${i.tile}\`.`);
    L.push(`- The generated data says ${b.levels} storey${b.levels === 1 ? '' : 's'}, ${m(b.height)} of wall, a ${b.roof.shape} roof${b.roof.height ? ` ${m(b.roof.height)} high` : ''}.${b.heightSource === 'default' ? ' The height is a guess.' : ''}`);
    L.push(i.detail ? `- It is made by hand already: \`${i.detail}\`. Change that.` : `- Nobody has made it by hand yet: it is a generated block. New: \`town/tiles/${i.tile}/buildings/${b.id}/building.tsx\`.`);
  } else {
    if (job.building) L.push(`- **Building \`${job.building}\` is not in any tile** (a new map since the photos?). The place is at (${job.x.toFixed(1)}, ${job.z.toFixed(1)}).`);
    L.push(`- A place, not a building: around x ${job.x.toFixed(1)}, z ${job.z.toFixed(1)} in tile \`${i.tile}\` (\`town/tiles/${i.tile}/tile.tsx\`).`);
  }
  L.push(i.claimed ? `- The tile is claimed by **${i.claimed}**. Unless that is you, don't work in it: ask them or the human.` : `- The tile is free: \`pnpm wt new ${i.tile} --agent <your name>\`.`, '');

  L.push('## The photos', '', `In \`${i.dir}\`. Look at every one. Positions are a phone's: a hint.`, '', '| File | Shows | Taken from |', '|---|---|---|');
  i.photos.forEach((p, n) => {
    const s = sideOf(sides, p);
    L.push(`| \`${photoFile(n, p, b)}\` | ${s ? `the ${sideNameEn(s)}` : b ? 'not said' : 'the place'} | ${from(p, b)} |`);
  });
  L.push('');

  if (sides.length) {
    L.push('## The sides', '', '"Width" is measured on the map: a real length in the photo of that side. Size doors, windows and signs from it.', '', '| Side | Width | Faces (degrees) | Photos |', '|---|---|---|---|');
    for (const s of sides) {
      const n = i.photos.filter((p) => p.side === s.i).length;
      L.push(`| ${sideNameEn(s)} | ${m(s.width)}${s.walls.length > 1 ? ` (walls ${s.walls.map((w) => w.len.toFixed(1)).join(' + ')})` : ''} | ${Math.round(bearingOf(s.nx, s.nz))} | ${n || '**none**: leave it as it is, or guess and say so in refs.md'} |`);
    }
    L.push('');
  }

  const known = i.refs.map((r) => ({ path: r.path, lines: gaps(r.text) })).filter((r) => r.lines.length);
  if (known.length) {
    L.push('## What was guessed before', '', 'The photos may settle these:', '');
    for (const r of known) L.push(`- \`${r.path}\`:`, ...r.lines.map((l) => `  - ${l}`));
    L.push('');
  }

  L.push('## How', '',
    '1. Work in the tile\'s lane (AGENTS.md sections 1, 2 and 5).',
    '2. Build what the photos show, side by side round the house: storeys, windows and doors where they are, colours, roof, signs, what stands against the wall. Ground, fences and what stands in the yard go in the tile\'s `tile.tsx`.',
    '3. A wrong footprint or height is the pipeline\'s: note it on your claim.',
    `4. In \`refs.md\` write "photo job ${job.id}, ${day(job.at)}", what each side now has, and take out the gaps that are closed.`,
    `5. Before and after: \`pnpm photos compare ${job.id}\` (with \`pnpm dev\` and \`pnpm run server\` running in the tile's worktree) puts each photo beside the game from the same spot. Look at every pair.`,
    `6. When the pull request is merged: \`pnpm photos done ${job.id} --pr <number>\`.`, '',
    PRIVATE, '');
  return L.join('\n');
}
