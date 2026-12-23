// `pnpm refuse [--town almhult|dio|...] [--day 0..4]`: the refuse truck's way through each town each weekday (docs/design/refuse-truck.md), from the
// bins as the game puts them out, the town's road graph and what stands by its streets. Writes town/refuse/<town>-<day>.json; run it
// again after a change to the houses, the roads or the bins' days (refuse.test.ts says when a home on the way is missed or the truck
// touches something). A few minutes for all of them; nothing is fetched.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { binsOf, type Bins } from '../../apps/client/src/places/routine.ts';
import { frontsOf } from '../../apps/client/src/world/gardens/overEdges.ts';
import { planGardens } from '../../apps/client/src/world/gardens/plan.ts';
import { siteOf } from '../../apps/client/src/world/site.ts';
import { lineOf } from '../../packages/buses/src/plan.ts';
import { almhultTileIds, townKeys, townTileIds } from '../pipeline/src/town-tiles.ts';
import { opt } from './args.ts';
import { asphalt } from './asphalt.ts';
import { network, townRoads, type Net, type RoadsFile } from './busroads.ts';
import { edgeWays } from './edgeWays.ts';
import { loadedTile } from './loadedTiles.ts';
import { Room } from './refuseRoom.ts';
import { FRONT, timetableOf, wayPast, type Way } from './refuseWay.ts';

/** A town's bins as they stand by the road. */
export function binsIn(root: string, key: string, over = edgeWays(root)): Bins[] {
    return (key ? townTileIds(root, key) : almhultTileIds(root)).flatMap((id) => {
        const l = loadedTile(root, id, frontsOf(over[id]));
        return l ? binsOf(l.t, planGardens(l.t, (b) => l.hand.has(b), siteOf(l.t, []))) : [];
    });
}

const BIG = ['tertiary', 'secondary', 'primary', 'trunk'];
/** The end of the bigger road out of town that is nearest its homes: where the truck comes from. */
export function wayIn(net: Net, roads: RoadsFile, bins: readonly Bins[]): string {
    const kind = new Map(roads.edges.map((e) => [e.id, e.kind])), n = new Map<string, number>(), mid = [0, 1].map((i) => bins.map((b) => b.road[i]!).sort((a, b) => a - b)[bins.length >> 1]!);
    const own = net.drives.filter((d) => !d.service && !d.terminal);
    for (const d of own) for (const e of [d.from, d.to]) n.set(e, (n.get(e) ?? 0) + 1);
    const ends = own.filter((d) => d.rev >= 0 && n.get(d.from) === 2), big = ends.filter((d) => BIG.includes(kind.get(d.id)!)), off = (d: typeof ends[0]) => Math.hypot(d.line.pts[0]![0] - mid[0]!, d.line.pts[0]![1] - mid[1]!);
    return (big.length ? big : ends).sort((a, b) => off(a) - off(b))[0]!.from;
}

/** What a way does where the truck touches something, and what it touches. */
export function touches(way: Way, room: Room): Map<string, string> {
    const out = new Map<string, string>(), l = lineOf({ pts: way.pts.flat(), back: way.back });
    for (let s = FRONT, i = 0; s < l.len; s += 1) {
        const hit = room.touched(l, s), mid = s - FRONT;
        while (i + 1 < way.does.length && way.does[i + 1]!.s <= mid) i++;
        if (!hit.length) continue;
        // (as it comes out of a street it backed into, and before it backs, it is the backing that brought it there)
        const near = way.back.findIndex((b) => Math.abs(b - mid) < 12), k = near >= 0 ? way.does.find((d) => d.what.startsWith('back ') && Math.abs(d.s - way.back[near - (near % 2)]!) < 0.5)! : way.does[i]!;
        if (!out.has(k.what)) out.set(k.what, `${hit.join(', ')} at ${l.xs.length ? way.pts[nearestTo(l.s, mid)]!.map(Math.round).join(',') : ''}`);
    }
    return out;
}
const nearestTo = (s: number[], v: number) => { let lo = 0, hi = s.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (s[m]! <= v) lo = m; else hi = m; } return lo; };

if (import.meta.main) {
    const root = resolve(import.meta.dirname, '../..'), out = join(root, 'town/refuse'), only = opt('town'), one = opt('day'), over = edgeWays(root), room = new Room(root), paved = asphalt(join(root, 'town'));
    mkdirSync(out, { recursive: true });
    for (const key of ['', ...townKeys(root)]) {
        const name = key || 'almhult';
        if (only && only !== name) continue;
        const bins = binsIn(root, key, over), roads = JSON.parse(readFileSync(join(root, 'town', key ? `areas/${key}` : '', 'roads.gen.json'), 'utf8')) as RoadsFile, net = network(roads, !key, await townRoads(key)), from = wayIn(net, roads, bins);
        for (let day = 0; day < 5; day++) {
            if (one && Number(one) !== day) continue;
            const file = join(out, `${name}-${day}.json`), homes = bins.filter((b) => b.day === day);
            if (!homes.length) { if (existsSync(file)) rmSync(file); continue; }
            const not = new Set<string>();
            let way = wayPast(net, homes, from, paved, not), t = touches(way, room);
            for (let n = 0; t.size && n < 25; n++) { for (const k of t.keys()) not.add(k); way = wayPast(net, homes, from, paved, not); t = touches(way, room); }
            const tt = timetableOf(way, `${name}-${day}`), c = tt.trips[0]!.c, text = JSON.stringify(tt);
            writeFileSync(file, text + '\n');
            console.log(`${name} ${['mon', 'tue', 'wed', 'thu', 'fri'][day]}: ${homes.length} homes (${way.missed.length} missed), ${(poly(way) / 1000).toFixed(1)} km, backs ${way.back.length / 2} times, done ${Math.floor(c[c.length - 3]! / 3600)}:${String(Math.floor((c[c.length - 3]! % 3600) / 60)).padStart(2, '0')}, ${Math.round(text.length / 1000)} kB; keeps from ${not.size}${t.size ? `; STILL TOUCHES ${[...t].map((x) => x.join(': ')).join('; ')}` : ''}`);
        }
    }
}
function poly(w: Way): number { return lineOf({ pts: w.pts.flat() }).len; }
