// town/play.gen.json: what stands on the kommun's playgrounds (play.ts) and where its sports pitches lie (pitches.ts), from
// OpenStreetMap's extract (leisure=playground, playground=*, leisure=pitch)
// and the tiles that are there, which say where there is room.
//   node src/build-play.ts      (pnpm build-play; needs the extract: pnpm run fetch extract)
// Run it again when a tile with a playground is built anew: apps/client/src/world/playgrounds.test.ts says when something stands in a house.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadRegion } from './area.ts';
import { loadBorder, within } from './border.ts';
import { writeLines } from './lines.ts';
import { loadOsm, type XZ } from './osm.ts';
import { degrees, loadExtract } from './osm-extract.ts';
import { RAW, TOWN } from './paths.ts';
import { areaOf, layOut, saidKind, type PlayGround } from './play.ts';
import { pitchesOf } from './pitches.ts';
import { standingRoom } from './standing-room.ts';
import { frame, loadGrid } from './proj.ts';
import { inRing } from '../../../packages/protocol/src/ring.ts';
import { outsideDist } from '../../../packages/protocol/src/segment.ts';

/** Furnished by hand: Stortorget's own (tile +0_+0), whose swings the map has as benches, and the yard with a fence in tile +0_+1. */
const BY_HAND = new Set(['w1411137134', 'n13108822574']);
/** A playground the map has as a point: so far to each side (m). */
const POINT = 9;
/** Things the map has outside every playground, nearer each other than this, are laid out as one (m). */
const TOGETHER = 45;

const raw = join(RAW, 'play.json');
mkdirSync(RAW, { recursive: true });
writeFileSync(raw, loadExtract().pick(degrees(loadRegion()), (type, t) => type !== 'relation' && (t.leisure === 'playground' || t.leisure === 'pitch' || !!t.playground)));
const osm = loadOsm(frame(loadGrid()).lonLatToWorld, raw), border = loadBorder();

const { tileAt, room } = standingRoom();

const box = ([x, z]: XZ, r: number): XZ[] => [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]];
const middle = (r: readonly XZ[]): XZ => [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length];
// (a playhouse that is a building of the map's is there already)
const said = [...osm.points, ...osm.areas.map((a) => ({ id: a.id, tags: a.tags, p: middle(a.outer) }))].flatMap(({ id, tags, p }) => {
  const kind = saidKind(tags), t = kind && !tags.building && within(border, ...p) ? tileAt(...p) : null;
  return kind && t && !BY_HAND.has(id) && !t.buildings.some((b) => inRing(b.footprint, ...p)) ? [{ id, kind, p }] : [];
});
const grounds = [
  ...osm.areas.filter((a) => a.tags.leisure === 'playground').map((a) => ({ id: a.id, ring: a.outer })),
  ...osm.points.filter((p) => p.tags.leisure === 'playground').map((p) => ({ id: p.id, ring: box(p.p, POINT) })),
].filter((g) => !BY_HAND.has(g.id) && within(border, ...middle(g.ring)) && tileAt(...middle(g.ring)));
const out: PlayGround[] = [], left = new Set(said);
for (const g of grounds) {
  const on = [...left].filter((s) => outsideDist(g.ring, ...s.p) < 6);
  for (const s of on) left.delete(s);
  const { things, seen } = layOut(g.ring, on, room);
  if (things.length) out.push({ id: g.id, ...(seen ? { seen } : {}), things });
  console.log(`  ${g.id} ${Math.round(areaOf(g.ring))} m² at ${middle(g.ring).map(Math.round)}: ${on.length} of the map's; ${things.map((t) => t[0]).join(', ') || 'NO ROOM'}`);
}
for (const first of said) {
  if (!left.delete(first)) continue;
  const group = [first];
  for (const s of group) for (const o of [...left]) if (Math.hypot(o.p[0] - s.p[0], o.p[1] - s.p[1]) < TOGETHER) { group.push(o); left.delete(o); }
  const { things, seen } = layOut(box(first.p, POINT), group, room, true);
  if (seen) out.push({ id: first.id, seen, things });
  console.log(`  by itself ${first.id} at ${first.p.map(Math.round)}: ${things.map((t) => t[0]).join(', ') || 'NO ROOM'} of ${group.map((s) => s.kind).join(', ')}`);
}
const pitches = pitchesOf(osm.areas.filter((a) => within(border, ...middle(a.outer)) && tileAt(...middle(a.outer))));
out.sort((a, b) => (a.id < b.id ? -1 : 1));
writeFileSync(join(TOWN, 'play.gen.json'), writeLines({ note: 'What stands on the playgrounds (tools/pipeline/src/build-play.ts): the first `seen` of each as the map has them, the rest a guess by its size; the sports pitches as boxes. Never edit by hand.', sources: ['© OpenStreetMap contributors (ODbL)'] }, { grounds: out, pitches }));
console.log(`play: ${out.reduce((n, g) => n + g.things.length, 0)} things on ${out.length} grounds, ${pitches.length} pitches -> town/play.gen.json`);
