import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Photo, PhotoJob } from '../../packages/protocol/src/photos.ts';
import { sideNameEn, sidesOf } from '../../packages/protocol/src/photoview.ts';
import { brief, gaps, isRound, photoFile, shown, type BriefBuilding, type BriefInput } from './photosBrief.ts';

// a pavilion on the square as the pipeline had it once (not read from the town: tiles change)
const pavilion: BriefBuilding = { id: 'w1408876888', kind: 'retail', footprint: [[122.43, -36.43], [121.43, -31.02], [111.11, -32.94], [113.18, -43.44], [117.6, -42.71]], height: 3.5, levels: 1, roof: { shape: 'flat', height: 0 } };
const side = (name: string) => sidesOf(pavilion.footprint).find((s) => sideNameEn(s) === `${name} side`)!.i;

const job: PhotoJob = { id: 12, key: 'k', building: pavilion.id, x: 117, z: -37, label: 'S:a Torggatan 3', note: 'Ny skylt.\nGrå baksida.', by: 'Anna', at: Date.UTC(2026, 11, 11), state: 'open', photos: 3 };
const photo = (id: string, at: number, s: number | null, more: Partial<Photo> = {}): Photo => ({ id, job: 12, by: 'Anna', bytes: 1, at: job.at + at, w: 3000, h: 2000, side: s, src: 'camera', ...more });
const photos = shown([
  photo('c', 3, null, { src: 'file' }),
  photo('b', 2, side('north'), { x: 116, z: -52, acc: 6, bearing: 178 }),
  photo('a', 1, side('south'), { x: 117, z: -27, acc: 4.4, bearing: 2 }),
]);
const input = (o: Partial<BriefInput> = {}): BriefInput => ({ job, photos, dir: '/d/data/photos/12', tile: '+0_+0', building: pavilion, detail: 'town/tiles/+0_+0/buildings/w1408876888/building.tsx', refs: [], claimed: null, ...o });

test('photo files are named by the side they show, those that show none last', () => {
  const names = photos.map((p, n) => photoFile(n, p, pavilion));
  assert.equal(names[2], '03.jpg');
  assert.deepEqual(names.slice(0, 2).map((n) => n.slice(3)).sort(), ['north-side.jpg', 'south-side.jpg']);
});

test('the brief names the building, its tile, what there is and what the photographer said', () => {
  const t = brief(input());
  assert.match(t, /^# Photo job 12: S:a Torggatan 3/);
  assert.match(t, /Building `w1408876888`.* in tile `\+0_\+0`/);
  assert.match(t, /made by hand already: `town\/tiles\/\+0_\+0\/buildings\/w1408876888\/building\.tsx`/);
  assert.match(t, /> Ny skylt\.\n> Grå baksida\./);
  assert.match(t, /pnpm wt new \+0_\+0/);
  assert.match(t, /Never commit them/);
});

test('each photo: its side and where from; each side: its width and whether there is a photo of it', () => {
  const t = brief(input());
  assert.match(t, /south-side\.jpg` \| the south side \| about \d m away, ± 4 m, looking north \|/);
  assert.match(t, /`03\.jpg` \| not said \| not known: a picture the phone had, dated 2026-12-11 \|/);
  assert.match(t, /\| south side \| 1[01]\.\d m.*\| 1 \|/);
  assert.match(t, /\| east side \| .*\*\*none\*\*/);
});

test('a tile somebody else has claimed is said to be theirs', () => {
  const t = brief(input({ claimed: 'claude-torget' }));
  assert.match(t, /claimed by \*\*claude-torget\*\*/);
  assert.doesNotMatch(t, /pnpm wt new/);
});

test('a place, and a building that is gone from the map', () => {
  assert.match(brief(input({ job: { ...job, building: null }, building: null })), /A place, not a building.*tile\.tsx/);
  assert.match(brief(input({ building: null })), /is not in any tile/);
});

test('a round: hole by hole, in order, with where each photo was taken and whose the tiles are', () => {
  const hole = (id: string, at: number, stop: string, what: string, more: Partial<Photo> = {}) => photo(id, at, null, { stop, what, x: 527.7, z: 694.2, acc: 5, bearing: 190, ...more });
  const walk = shown([hole('d', 4, 'Hål 10', 'Utkast'), hole('c', 3, 'Hål 2', 'Utkast'), hole('a', 1, 'Hål 1', 'Utkast'), hole('e', 5, 'Hål 1', 'Korg', { x: undefined, z: undefined, bearing: undefined })]);
  assert.ok(isRound(walk));
  assert.deepEqual(walk.map((p, n) => photoFile(n, p, null)), ['01-hal-1-utkast.jpg', '02-hal-1-korg.jpg', '03-hal-2-utkast.jpg', '04-hal-10-utkast.jpg']);
  const t = brief(input({ job: { ...job, building: null, label: 'Discgolfbanan' }, building: null, photos: walk, tiles: [{ id: '+2_-3', claimed: null, files: ['course.ts'] }, { id: '+2_-4', claimed: 'claude-x', files: [] }] }));
  assert.match(t, /4 photos at 3 stops \(Hål 1, Hål 2, Hål 10\)/);
  assert.match(t, /`\+2_-3`: free, `pnpm wt new \+2_-3 --agent <your name>`\. Made by hand there: `course\.ts`/);
  assert.match(t, /`\+2_-4`: claimed by \*\*claude-x\*\*/);
  assert.match(t, /\| `01-hal-1-utkast\.jpg` \| Utkast \| 527\.7, 694\.2 \| south \(190°\) \| ± 5 m \|/);
  assert.match(t, /\| `02-hal-1-korg\.jpg` \| Korg \| not known \| not known \|  \|/);
  assert.match(t, /Never commit them/);
  assert.ok(!isRound(photos));
});

test('what a refs.md says nobody has seen', () => {
  const real = '# The pavilion\n\n## Known gaps / guesses\n\n- The back (north) and west sides were not seen.\n';
  assert.deepEqual(gaps(real), ['The back (north) and west sides were not seen.']);
  assert.deepEqual(gaps('# A\n\n- red\n\nGuessed: the back.\n\n## Known gaps\n\n- no chimney\n\n## Modelled\n\n- walls'), ['Guessed: the back.', 'no chimney']);
  assert.match(brief(input({ refs: [{ path: 'x/refs.md', text: real }] })), /## What was guessed before/);
});
