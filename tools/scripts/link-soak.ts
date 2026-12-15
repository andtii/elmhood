// Long runs of the traffic on the road between two linked towns (packages/traffic/src/links.ts), Älmhult and Diö (or
// another link, --link): both
// graphs joined at their hand-over, stepped at the server's tick rate, at full rush hour. Players: one stands in the
// lane 5 m past the hand-over (on Diö's side, then Älmhult's, changing every 10 minutes), one drives the road from town
// to town and back in its lane, one stands by the road at each end. No server, no browser.
//
//   node tools/scripts/link-soak.ts [--link almhult-dio] [--minutes 60] [--seeds 1,2] [--bound 180] [--towns [--before]]
//
// --link is the hand-over node's name without `link:` (dio-liatorp-2: the second road between Diö and Liatorp).
// --towns: a player stands in the middle of each town too, and the cars inside each town's box are counted;
// --before: the same on the two graphs as they are without the link (no hand-over, nothing cut), to compare.
// Prints per seed: cars handed over each way, refused, the longest any car stood still. Exits 1 when a car stood
// still longer than --bound seconds anywhere on the two graphs, or two cars by the hand-over overlapped.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { buildGraph, type RoadsJson } from '../../packages/traffic/src/graph.ts';
import { Traffic, type Spot } from '../../packages/traffic/src/sim.ts';
import { afterStep, beforeStep, idFirst, idLast, linkNode, withLinks, type Join, type LinkFile } from '../../packages/traffic/src/links.ts';

const { values } = parseArgs({ options: { link: { type: 'string', default: 'almhult-dio' }, minutes: { type: 'string', default: '60' }, seeds: { type: 'string', default: '1,2' }, bound: { type: 'string', default: '180' }, towns: { type: 'boolean', default: false }, before: { type: 'boolean', default: false } } });
const MIN = Number(values.minutes), BOUND = Number(values.bound) * 1000, SEEDS = values.seeds!.split(',').map(Number);
const root = join(import.meta.dirname, '../..');
type Box = { name: string; x: number; z: number; minX: number; maxX: number; minZ: number; maxZ: number };
const region = JSON.parse(readFileSync(join(root, 'town/region.json'), 'utf8')) as { towns: Box[] };
/** a town's key: its name in plain letters ('Diö' dio); Älmhult's graph is '' */
const keyOf = (name: string) => (name === 'Älmhult' ? '' : name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase());
const file = JSON.parse(readFileSync(join(root, 'town/links.gen.json'), 'utf8')) as LinkFile;
const read = (p: string) => JSON.parse(readFileSync(join(root, p), 'utf8')) as RoadsJson;
const L = file.links.find((l) => l.node === `link:${values.link}`)!;
if (!L) throw new Error(`no link ${values.link}: ${file.links.map((l) => l.node.slice(5)).join(', ')}`);
const graphFile = (k: string) => (k ? `town/areas/${k}/roads.gen.json` : 'town/roads.gen.json');
// the road between the towns, as a line from a's end to b's (the hand-over in the middle): from the hand-over along the
// road in each graph, on through junctions on the same way, to its end
const half = (key: string): [number, number][] => {
    const g = withLinks(read(graphFile(key)), key, file), at = new Map<string, typeof g.edges>();
    for (const e of g.edges) if (e.drivable) for (const n of [e.from, e.to]) (at.get(n) ?? at.set(n, []).get(n)!).push(e);
    const out: [number, number][] = [[L.x, L.z]], used = new Set<string>();
    let node = L.node, way = '';
    for (;;) {
        const e = (at.get(node) ?? []).find((f) => !used.has(f.id) && (!way || f.way === way));
        if (!e) break;
        used.add(e.id);
        way = e.way;
        out.push(...((e.from === node ? e.pts : [...e.pts].reverse()) as [number, number][]).slice(1));
        node = e.from === node ? e.to : e.from;
    }
    return out.reverse();
};
const road: [number, number][] = [...half(L.a), ...half(L.b).reverse().slice(1)];
const cum = [0];
for (let i = 1; i < road.length; i++) cum.push(cum[i - 1]! + Math.hypot(road[i]![0] - road[i - 1]![0], road[i]![1] - road[i - 1]![1]));
const along = (s: number): [number, number, number, number] => {
    let i = 0;
    while (i + 2 < road.length && cum[i + 1]! < s) i++;
    const t = (s - cum[i]!) / ((cum[i + 1]! - cum[i]!) || 1), a = road[i]!, b = road[i + 1]!, l = cum[i + 1]! - cum[i]! || 1;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (b[0] - a[0]) / l, (b[1] - a[1]) / l];
};
let failed = false;
for (const seed of SEEDS) {
    const ga = buildGraph(values.before ? read(graphFile(L.a)) : withLinks(read(graphFile(L.a)), L.a, file)), gb = buildGraph(values.before ? read(graphFile(L.b)) : withLinks(read(graphFile(L.b)), L.b, file));
    const a = new Traffic(ga, seed), b = new Traffic(gb, seed + 1000);
    a.ids(idFirst(0), idLast(0)); b.ids(idFirst(1), idLast(1));
    a.fixedBusy = 1; b.fixedBusy = 1;
    // every link between the two (Diö and Liatorp have two)
    const joins: Join[] = values.before ? [] : file.links.filter((l) => l.a === L.a && l.b === L.b).map((l) => ({ a, b, na: linkNode(ga, l.x, l.z), nb: linkNode(gb, l.x, l.z) }));
    const total = cum[cum.length - 1]!, sH = cum[half(L.a).length - 1]!;
    // the towns' boxes and a player in the middle of each (--towns)
    const boxes = (region.towns as Box[]).filter((t) => [L.a, L.b].includes(keyOf(t.name)));
    const inTown = boxes.map(() => [0, 0]);
    let samples = 0;
    let queue = 0, sentBack = 0;
    const went = new Map<number, { to: string; t: number; at: string }>();
    const ends = [along(200), along(total - 200)];
    const players: Spot[] = [{ id: 1, x: 0, z: 0, vx: 0, vz: 0 }, { id: 2, x: 0, z: 0, vx: 0, vz: 0 },
        { id: 3, x: ends[0]![0] + 20, z: ends[0]![1], vx: 0, vz: 0 }, { id: 4, x: ends[1]![0] + 20, z: ends[1]![1], vx: 0, vz: 0 }];
    let now = 1800000000000, worst = 0, worstAt = '';
    const still = new Map<number, number>();
    for (let i = 0; i < MIN * 60 * 15; i++) {
        now += 1000 / 15;
        const sec = i / 15;
        // 5 m past the hand-over in the lane coming from the other town: Diö's side, then Älmhult's
        const diöSide = Math.floor(sec / 600) % 2 === 0, [px, pz, ux, uz] = along(sH + (diöSide ? 5 : -5));  // (the far town's side first)
        players[0] = { id: 1, x: px + (diöSide ? -uz : uz) * 1.6, z: pz + (diöSide ? ux : -ux) * 1.6, vx: 0, vz: 0 };
        // the driver: town to town and back at 15 m/s, keeping right
        const leg = (sec * 15) % (2 * total), out = leg < total, s = out ? leg : 2 * total - leg, [dx, dz, vx, vz] = along(s);
        const sg = out ? 1 : -1;
        players[1] = { id: 2, x: dx - vz * sg * 1.6, z: dz + vx * sg * 1.6, vx: vx * 15 * sg, vz: vz * 15 * sg };
        beforeStep(joins);
        const all = values.towns ? [...players, ...boxes.map((t, k) => ({ id: 10 + k, x: t.x, z: t.z, vx: 0, vz: 0 }))] : players;
        a.step(now, all);
        b.step(now, all);
        // a car handed over, and handed back the other way within two minutes: sent back
        // (over the same hand-over: where two roads join the towns, out over one and home over the other is a trip)
        for (const [from, to] of [[a, 'b'], [b, 'a']] as const) for (const h of from.handed) {
            const at = `${from.g.nodeX[h.node]},${from.g.nodeZ[h.node]}`, w = went.get(h.id);
            if (w && w.to !== to && w.at === at && now - w.t < 120_000) sentBack++;
            went.set(h.id, { to, t: now, at });
        }
        afterStep(joins, now);
        a.batches(all); b.batches(all);
        if (i % 15) continue;
        samples++;
        boxes.forEach((t, k) => [a, b].forEach((tr, n) => { for (const c of tr.cars.values()) if (c.x >= t.minX && c.x <= t.maxX && c.z >= t.minZ && c.z <= t.maxZ) inTown[k]![n]!++; }));
        const near: { x: number; z: number; len: number; id: number; yaw: number }[] = [];
        for (const t of [a, b]) for (const c of t.cars.values()) {
            if (c.v < 0.1) {
                if (!still.has(c.id)) still.set(c.id, now);
                const d = now - still.get(c.id)!;
                if (d > worst) { worst = d; worstAt = `${c.x.toFixed(0)},${c.z.toFixed(0)}`; }
            } else still.delete(c.id);
            if (Math.hypot(c.x - L.x, c.z - L.z) < 40) near.push({ x: c.x, z: c.z, len: c.len, id: c.id, yaw: c.seg.lane });
        }
        for (const id of still.keys()) if (!a.cars.has(id) && !b.cars.has(id)) still.delete(id);
        // the queue at the hand-over: cars standing within 150 m of it
        let q = 0;
        for (const t of [a, b]) for (const c of t.cars.values()) if (c.v < 0.5 && Math.hypot(c.x - L.x, c.z - L.z) < 150) q++;
        queue = Math.max(queue, q);
        for (let p = 0; p < near.length; p++) for (let q = p + 1; q < near.length; q++) {
            const A = near[p]!, B = near[q]!, d = Math.hypot(A.x - B.x, A.z - B.z);
            if (d < 1.2) { console.log(`seed ${seed}: cars ${A.id} and ${B.id} on top of each other by the hand-over at ${sec.toFixed(0)} s`); failed = true; }
        }
    }
    const bad = worst > BOUND || sentBack > 0;
    if (bad) failed = true;
    console.log(`${values.link} seed ${seed}: ${MIN} min, handed on ${b.adopted} / back ${a.adopted}, refused ${a.refused + b.refused}, sent back within 2 min ${sentBack}; longest queue at the hand-over ${queue} cars standing; longest still ${(worst / 1000).toFixed(0)} s (at ${worstAt})${bad ? ' TOO LONG' : ''}${values.towns ? `; cars in town on average: ${boxes.map((t, k) => `${t.name} ${((inTown[k]![0]! + inTown[k]![1]!) / samples).toFixed(1)} (${L.a || 'almhult'}'s graph ${(inTown[k]![0]! / samples).toFixed(1)}, ${L.b}'s ${(inTown[k]![1]! / samples).toFixed(1)})`).join(', ')}` : ''}${values.before ? ' (before: no link, nothing cut)' : ''}`);
}
process.exit(failed ? 1 : 0);
