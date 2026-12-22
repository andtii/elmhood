// The gardens' ways that go on over a tile's edge to a street in the next tile (apps/client/src/world/gardens/overEdges.ts): every
// tile's gardens are laid out as the game does it, and where a path or a drive leaves the tile the next one is asked, by the same rules,
// whether it comes to a street there. Printed as JSON by tile; the client's build runs it beside the rest (vite.config.ts `edgeWays`).
//
//   node --experimental-transform-types tools/scripts/edgeWays.ts
import { resolve } from 'node:path';
import { chance, type GenTile } from '../../packages/town-kit/src/index.ts';
import { tileId } from '../../packages/protocol/src/grid.ts';
import { garageDrives, garagesOf } from '../../apps/client/src/world/gardens/garageDrives.ts';
import { outAt, type Edges } from '../../apps/client/src/world/gardens/overEdges.ts';
import { hasMail, layOut, type Garden, type Strip } from '../../apps/client/src/world/gardens/plan.ts';
import { toStreet } from '../../apps/client/src/world/gardens/ways.ts';
import { packPast, postOf, sampleGrid, type Past } from '../../apps/client/src/world/pastEdge.ts';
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
/** A draw in two digits that still picks the same of three or of four pavings (ground/shape.ts). */
const coarse = (v: number) => Math.round(((Math.floor(v * 12) + 0.5) / 12) * 100) / 100;
const within = ({ bounds: b }: GenTile, [x, z]: XZ) => x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;

type Left = { s: Strip; from: string; to: string };
/** The ways over the edges of the tiles `ids`, by tile. */
export function edgeWays(root: string, ids: readonly string[] = townTileIds(root)): Record<string, Edges> {
    const tiles = new Map<string, Loaded & { site: ReturnType<typeof siteOf>; plots: XZ[][]; posts: Map<number, number>; laid: Garden[] }>(), left: Left[] = [];
    const out: Record<string, Edges> = {}, of = (id: string) => (out[id] ??= { out: [], in: [] });
    /** Lays out tile `id`; `on`: what is said of each way that leaves it. */
    const lay = (id: string, on: (s: Strip) => boolean) => {
        const l = tiles.get(id)!, garages = garagesOf(l.streets), skip = (b: string) => l.hand.has(b), { minX, maxX, minZ, maxZ } = l.t.bounds, gardens = layOut(l.t, skip, l.site, on, ({ obb: { cx, cz } }) => Math.min(cx - minX, maxX - cx, cz - minZ, maxZ - cz) < NEAR).out;
        l.laid = [...gardens, ...garageDrives(garages, l.t, skip, l.site, gardens, on)];
        return gardens;
    };
    for (const id of ids) {
        const l = loadedTile(root, id);
        if (!l) continue;
        // the ground past its edge is read from the next tile's, and what is asked of it is written down
        const posts = new Map<number, number>(), g = l.t.terrain[0], past: Past = { get(key) {
            let h = posts.get(key);
            if (h === undefined) {
                const [i, j] = postOf(key), x = g.origin[0] + i * g.step, z = g.origin[1] + j * g.step, n = tiles.get(tileId(Math.floor(x / 250), Math.floor(-z / 250)))?.t.terrain[0];
                if (n) posts.set(key, h = n.heights[Math.round((z - n.origin[1]) / n.step) * n.n + Math.round((x - n.origin[0]) / n.step)]!);
            }
            return h;
        } };
        const t = { ...l.t, terrain: [{ ...g, past }] as unknown as GenTile['terrain'] };
        tiles.set(id, { ...l, t, site: siteOf(t, l.streets ? standingIn(l.streets) : []), plots: [], posts, laid: [] });
    }
    // first all that leave their tile, and every garden's ground: a way goes through nobody's
    for (const [id, l] of tiles) l.plots = lay(id, (s) => {
        const d = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) || 1, to = tileId(Math.floor((s.b[0] + ((s.b[0] - s.a[0]) / d) * 0.3) / 250), Math.floor(-(s.b[1] + ((s.b[1] - s.a[1]) / d) * 0.3) / 250));
        if (to !== id && tiles.has(to)) left.push({ s: { ...s }, from: id, to });
        return false;
    }).map((g) => g.plot);
    const joined = new Map<string, { from: string; to: string; rest: Strip[] }>();
    for (const { s, from, to } of left) {
        const n = tiles.get(to)!, d = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) || 1, key = `${from} ${outAt(s.b)}`;
        // (one from a door past the edge is in the next tile already)
        const inside = !within(tiles.get(from)!.t, s.a), on = Math.min(Math.abs(s.b[0] - n.t.bounds.minX), Math.abs(s.b[0] - n.t.bounds.maxX)) < 0.05 ? 0 : 1;
        if (joined.has(key) || !inside && Math.abs(s.b[on]! - s.a[on]!) / d < ACROSS) continue;
        // (a hair's breadth in, where it is this tile's to say)
        const b: [number, number] = [s.b[0] + ((s.b[0] - s.a[0]) / d) * 0.02, s.b[1] + ((s.b[1] - s.a[1]) / d) * 0.02], way = toStreet({ ...s, b }, n.site.near(b[0], b[1], 45), n.t.bounds, n.plots);
        if (!way || way === 'hedge' || way.some((w) => w.open)) continue;
        // what lies past the edge: the straight way's own part, or from where it bends there
        const rest = way.length > 1 ? way.slice(1) : way;
        joined.set(key, { from, to, rest: rest.map((w, i) => ({ a: r2(i ? w.a : s.b), b: r2(w.b), w: w.w, kind: w.kind, v: coarse(w.v), ...(w.paving ? { paving: w.paving } : {}), ...(i || inside ? {} : { over: 'a' as const }) })) });
    }
    // then those that are taken: a way that could go two ways goes the first
    for (const id of new Set([...joined.values()].map((j) => j.from))) {
        lay(id, (s) => joined.has(`${id} ${outAt(s.b)}`));
        for (const g of tiles.get(id)!.laid) {
            const rests = g.strips.filter((s) => s.on).map((s) => {
                const at = outAt(s.b), { to, rest } = joined.get(`${id} ${at}`)!;
                of(id).out.push(at);
                of(to).in.push(...rest);
                return rest;
            });
            // its mailbox, which the garden has by the last way out of it, stands by the street too
            const rest = g.strips[g.strips.length - 1]?.on && g.strips.some((s) => s.kind === 'path') && hasMail(g.id) && !tiles.get(id)!.t.buildings.find((b) => b.id === g.id)?.garden && rests[rests.length - 1];
            if (rest) rest[rest.length - 1]!.mail = Math.round(chance(g.id, 'mailcol') * 100) / 100;
        }
    }
    // the ground past the edges that something stands on: what the houses' doors asked of it, and along the paths and drives
    for (const [id, l] of tiles) {
        const on = (x: number, z: number) => { if (!within(l.t, [x, z])) sampleGrid(l.t.terrain[0], x, z); };
        const along = (a: XZ, b: XZ, r: number) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2) + 1; for (let k = 0; k <= n; k++) for (const u of [-r, 0, r]) for (const v of [-r, 0, r]) on(a[0] + ((b[0] - a[0]) * k) / n + u, a[1] + ((b[1] - a[1]) * k) / n + v); };
        for (const s of l.laid.flatMap((g) => g.strips)) along(s.a, s.b, s.w / 2 + 1);
        if (l.posts.size) of(id).past = packPast(l.t.terrain[0], l.posts);
    }
    return out;
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) console.log(JSON.stringify(edgeWays(resolve(import.meta.dirname, '../..'))));
