// What an agent is told about a photo job (`pnpm photos get <n>`, AGENTS.md section 34): which
// building, what each photo shows and how large that is, what there is already. Pure, tested.
import type { Photo, PhotoJob } from '../../packages/protocol/src/photos.ts';
import { bearingOf, distanceTo, sideNameEn, sidesOf, type Pt, type Side } from '../../packages/protocol/src/photoview.ts';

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
};

/** The photos in the order an agent looks at them: side by side round the house, then by time;
 *  those that don't say which side last. */
export const shown = (photos: Photo[]) => photos.toSorted((a, b) => (a.side ?? 9) - (b.side ?? 9) || a.at - b.at);

const sideOf = (sides: Side[], p: Photo) => sides.find((s) => s.i === p.side);

/** `01-south-side.jpg` */
export function photoFile(n: number, p: Photo, building: BriefBuilding | null): string {
  const s = building && sideOf(sidesOf(building.footprint), p);
  return `${String(n + 1).padStart(2, '0')}${s ? `-${sideNameEn(s).replace(' ', '-')}` : ''}.jpg`;
}

/** The lines of a refs.md about what nobody has seen. */
export function gaps(text: string): string[] {
  const out: string[] = [];
  let under = false;
  for (const line of text.split('\n')) {
    if (/^#/.test(line)) { under = /guess|gap|not (seen|visible|modelled)/i.test(line); continue; }
    const t = line.replace(/^[\s>*-]+/, '').trim();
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
  if (p.x !== undefined && p.z !== undefined) parts.push(b ? `about ${Math.round(distanceTo(b.footprint, p.x, p.z))} m away` : `(${p.x.toFixed(0)}, ${p.z.toFixed(0)})`, `± ${Math.round(p.acc ?? 0)} m`);
  if (p.bearing !== undefined) parts.push(`looking ${towards(p.bearing)}`);
  return parts.join(', ') || 'not known';
}

/** The whole brief, as Markdown. */
export function brief(i: BriefInput): string {
  const { job, building: b } = i;
  const sides = b ? sidesOf(b.footprint).toSorted((p, q) => p.bearing - q.bearing) : [];
  const L: string[] = [`# Photo job ${job.id}: ${job.label}`, ''];
  L.push(`Real photos of the real place, taken ${day(Math.min(job.at, ...i.photos.map((p) => p.at)))} by ${job.by}. Where they disagree with the game, the photos are right; where they disagree with Street View, whichever is newer.`, '');
  if (job.note) L.push('What the photographer says:', '', ...job.note.split('\n').map((l) => `> ${l}`), '');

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
    '**The photos are private, and this repository is public.** Never commit them, put them in a pull request or send them anywhere. In what you write: nothing about people, number plates, names on doors or what is seen through windows.', '');
  return L.join('\n');
}
