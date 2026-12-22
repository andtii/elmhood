// The gardens' ways that go on over a tile's edge to a street in the next tile (apps/client/src/world/gardens/overEdges.ts): every
// tile's gardens are laid out as the game does it, and where a path or a drive leaves the tile the next one is asked, by the same rules,
// whether it comes to a street there. Printed as JSON by tile; the client's build runs it beside the rest (vite.config.ts `edgeWays`).
//
//   node --experimental-transform-types tools/scripts/edgeWays.ts
import { resolve } from 'node:path';
import { chance } from '../../packages/town-kit/src/index.ts';
import { tileId } from '../../packages/protocol/src/grid.ts';
import { garageDrives, garagesOf } from '../../apps/client/src/world/gardens/garageDrives.ts';
import { outAt, type Edges } from '../../apps/client/src/world/gardens/overEdges.ts';
import { hasMail, layOut, type Strip } from '../../apps/client/src/world/gardens/plan.ts';
import { toStreet } from '../../apps/client/src/world/gardens/ways.ts';
import { siteOf } from '../../apps/client/src/world/site.ts';
import { standingIn } from '../../apps/client/src/world/standing.ts';
import { loadedTile, type Loaded } from './loadedTiles.ts';
import { townTileIds } from './midblocks.ts';

const r2 = ([x, z]: readonly [number, number]): [number, number] => [Math.round(x * 100) / 100, Math.round(z * 100) / 100];

type XZ = [number, number];
/** Nor does one go on that hardly crosses the edge but runs along it (the sine of the angle between them). */
const ACROSS = 0.25;
/** A way over the edge comes from no house farther from it than this, and meets no garden farther in (m). */
const NEAR = 60;
type Left = { s: Strip; from: string; to: string };
/** The ways over the edges of the tiles `ids`, by tile. */
export function edgeWays(root: string, ids: readonly string[] = townTileIds(root)): Record<string, Edges> {
    const tiles = new Map<string, Loaded & { site: ReturnType<typeof siteOf>; plots: XZ[][] }>(), left: Left[] = [];
    const out: Record<string, Edges> = {}, of = (id: string) => (out[id] ??= { out: [], in: [] });
    /** Lays out tile `id`; `on`: what is said of each way that leaves it. */
    const lay = (id: string, on: (s: Strip) => boolean) => {
        const l = tiles.get(id)!, garages = garagesOf(l.streets), skip = (b: string) => l.hand.has(b), { minX, maxX, minZ, maxZ } = l.t.bounds, gardens = layOut(l.t, skip, l.site, on, ({ obb: { cx, cz } }) => Math.min(cx - minX, maxX - cx, cz - minZ, maxZ - cz) < NEAR).out;
        garageDrives(garages, l.t, skip, l.site, gardens, on);
        return gardens;
    };
    for (const id of ids) {
        const l = loadedTile(root, id);
        if (l) tiles.set(id, { ...l, site: siteOf(l.t, l.streets ? standingIn(l.streets) : []), plots: [] });
    }
    // first all that leave their tile, and every garden's ground: a way goes through nobody's
    for (const [id, l] of tiles) l.plots = lay(id, (s) => {
        const d = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) || 1, to = tileId(Math.floor((s.b[0] + ((s.b[0] - s.a[0]) / d) * 0.3) / 250), Math.floor(-(s.b[1] + ((s.b[1] - s.a[1]) / d) * 0.3) / 250));
        if (to !== id && tiles.has(to)) left.push({ s: { ...s }, from: id, to });
        return false;
    }).map((g) => g.plot);
    const taken = new Map<string, Strip[]>(), joined = new Map<string, { from: string; to: string; rest: Strip[] }>();
    for (const { s, from, to } of left) {
        const n = tiles.get(to)!, d = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) || 1, key = String(outAt(s.b));
        const on = Math.min(Math.abs(s.b[0] - n.t.bounds.minX), Math.abs(s.b[0] - n.t.bounds.maxX)) < 0.05 ? 0 : 1;
        if (joined.has(key) || Math.abs(s.b[on]! - s.a[on]!) / d < ACROSS) continue;
        // (a hair's breadth in, where it is this tile's to say)
        const b: [number, number] = [s.b[0] + ((s.b[0] - s.a[0]) / d) * 0.02, s.b[1] + ((s.b[1] - s.a[1]) / d) * 0.02], way = toStreet({ ...s, b }, n.site.near(b[0], b[1], 45), n.t.bounds, n.plots);
        if (!way || way === 'hedge' || way.some((w) => w.open)) continue;
        // what lies past the edge: the straight way's own part, or from where it bends there
        const rest = way.length > 1 ? way.slice(1) : way;
        joined.set(key, { from, to, rest: rest.map((w, i) => ({ a: r2(i ? w.a : s.b), b: r2(w.b), w: w.w, kind: w.kind, v: w.v, ...(w.paving ? { paving: w.paving } : {}), ...(i ? {} : { over: 'a' as const }) })) });
    }
    // then those that are taken: a way that could go two ways goes the first
    for (const id of new Set([...joined.values()].map((j) => j.from))) for (const g of lay(id, (s) => {
        const at = outAt(s.b), key = String(at), j = joined.get(key);
        if (j) { joined.delete(key); taken.set(key, j.rest); of(id).out.push(at); of(j.to).in.push(...j.rest); }
        return taken.has(key);
    })) {
        // its mailbox, which the garden has by the last way out of it, stands by the street too
        const last = g.strips[g.strips.length - 1], rest = last?.over === 'b' && g.strips.some((s) => s.kind === 'path') && hasMail(g.id) && !tiles.get(id)!.t.buildings.find((b) => b.id === g.id)?.garden && taken.get(String(outAt(last.b)));
        if (rest) rest[rest.length - 1]!.mail = chance(g.id, 'mailcol');
    }
    return out;
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) console.log(JSON.stringify(edgeWays(resolve(import.meta.dirname, '../..'))));
