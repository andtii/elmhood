// How many cars each town has with its links and without: every graph a links file names, joined at every link,
// stepped at the server's tick rate at full rush hour. Players: one in the middle of each town (its box in
// town/region.json), one by the road at each hand-over. No server, no browser.
//
//   node tools/scripts/town-balance.ts [--file town/links.gen.json] [--minutes 30] [--seeds 1,2] [--before]
//
// --before: the same graphs and players without the links (nothing added, nothing cut, no hand-over).
// Prints per seed: the cars of each town's own graph inside its box on average (what a player there sees), the cars within 500 m of each hand-over, all cars,
// the server's work a tick (ms) and the bytes a second the town's player gets (JSON of the cars messages).
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { encodeCars } from '../../packages/protocol/src/cars.ts';
import { buildGraph, type RoadsJson } from '../../packages/traffic/src/graph.ts';
import { Traffic, type Spot } from '../../packages/traffic/src/sim.ts';
import { afterStep, beforeStep, idFirst, idLast, linkNode, withLinks, type Join, type LinkFile } from '../../packages/traffic/src/links.ts';

const { values } = parseArgs({ options: { file: { type: 'string', default: 'town/links.gen.json' }, minutes: { type: 'string', default: '30' }, seeds: { type: 'string', default: '1,2' }, before: { type: 'boolean', default: false } } });
const root = join(import.meta.dirname, '../..');
const file = JSON.parse(readFileSync(resolve(root, values.file!), 'utf8')) as LinkFile;
type Box = { name: string; x: number; z: number; minX: number; maxX: number; minZ: number; maxZ: number };
const region = JSON.parse(readFileSync(join(root, 'town/region.json'), 'utf8')) as { towns: Box[] };
const keyOf = (name: string) => (name === 'Älmhult' ? '' : name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase());
const keys = [...new Set(file.links.flatMap((l) => [l.a, l.b]))].sort();
const boxes = keys.map((k) => region.towns.find((t) => keyOf(t.name) === k)!);
const read = (k: string) => JSON.parse(readFileSync(join(root, k ? `town/areas/${k}/roads.gen.json` : 'town/roads.gen.json'), 'utf8')) as RoadsJson;
const MIN = Number(values.minutes), TICKS = MIN * 60 * 15;

for (const seed of values.seeds!.split(',').map(Number)) {
    const graphs = keys.map((k) => buildGraph(values.before ? read(k) : withLinks(read(k), k, file)));
    const traffic = graphs.map((g, i) => { const t = new Traffic(g, seed + 1000 * i); t.ids(idFirst(i), idLast(i)); t.fixedBusy = 1; return t; });
    const joins: Join[] = values.before ? [] : file.links.map((l) => {
        const a = keys.indexOf(l.a), b = keys.indexOf(l.b);
        return { a: traffic[a]!, b: traffic[b]!, na: linkNode(graphs[a]!, l.x, l.z), nb: linkNode(graphs[b]!, l.x, l.z) };
    });
    // a player in each town, one 30 m off the road at each hand-over
    const players: Spot[] = [...boxes.map((t, i) => ({ id: 1 + i, x: t.x, z: t.z, vx: 0, vz: 0 })), ...file.links.map((l, i) => ({ id: 100 + i, x: l.x + 30, z: l.z, vx: 0, vz: 0 }))];
    const inTown = boxes.map(() => 0), atLink = file.links.map(() => 0), bytes = boxes.map(() => 0);
    let all = 0, samples = 0, ms = 0, now = 1800000000000;
    for (let i = 0; i < TICKS; i++) {
        now += 1000 / 15;
        const t0 = performance.now();
        beforeStep(joins);
        for (const t of traffic) t.step(now, players);
        afterStep(joins, now);
        const sent = traffic.map((t) => t.batches(players));
        ms += performance.now() - t0;
        // the bytes each town's player gets, from every graph, after the first minute (the first messages tell all)
        if (i >= 15 * 60) sent.forEach((list, g) => { for (const b of list) if (b.client <= boxes.length) bytes[b.client - 1]! += JSON.stringify(encodeCars(now, b.list, b.gone, keys[g])).length; });
        if (i % 15 || i < 15 * 60) continue;
        samples++;
        traffic.forEach((t, g) => { for (const c of t.cars.values()) {
            all++;
            // what a player in the town sees: its own graph's cars (areas.ts draws the town's graph)
            const b = boxes[g]!;
            if (c.x >= b.minX && c.x <= b.maxX && c.z >= b.minZ && c.z <= b.maxZ) inTown[g]!++;
            file.links.forEach((l, k) => { if (Math.hypot(c.x - l.x, c.z - l.z) < 500) atLink[k]!++; });
        } });
    }
    const avg = (n: number) => (n / samples).toFixed(1);
    console.log(`seed ${seed}${values.before ? ' (before: no links)' : ''}, ${MIN} min at rush hour: in town ${boxes.map((b, k) => `${b.name} ${avg(inTown[k]!)}`).join(', ')}; within 500 m of a hand-over ${file.links.map((l, k) => `${l.node.slice(5)} ${avg(atLink[k]!)}`).join(', ')}; all ${avg(all)}; ${(ms / TICKS).toFixed(3)} ms a tick; ${boxes.map((b, k) => `${b.name}'s player ${Math.round(bytes[k]! / ((TICKS - 15 * 60) / 15))} B/s`).join(', ')}`);
}
