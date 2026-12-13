// Hand-placed things for tile -35_-76: Osby kyrka's churchyard south and east of the church, between
// its paths (the pipeline's footways): rows of gravestones of grey, black and red granite with low box
// hedges behind them, lindens along the main path and a row of thuja columns south-east of the
// transept, as the photo in buildings/w289041416/refs.md shows them. No names on the stones.
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { Color, Group, Mesh, MeshStandardMaterial } from 'three';
import { LocalFrame, MeshBuilder, frameBox, hedge, lathe, placeChance, type Yard } from '@elmhood/town-kit';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
import { environment } from '../../../apps/client/src/sky/environment.ts';
import { buildTrees } from '../../../apps/client/src/world/nature/trees.ts';

type XZ = [number, number];
/** The church's frame (buildings/w289041416/building.tsx): u east along the nave, v south across it. */
const CX = -8615.4, CZ = 18838.4, ANGLE = Math.atan2(5.2, 28.2), C = Math.cos(ANGLE), S = Math.sin(ANGLE);
const P = (u: number, v: number): XZ => [CX + u * C - v * S, CZ + u * S + v * C];
/** The quarters between the paths, in that frame, 1.5 m in from them. */
const QUARTERS = [
    { u0: -33.5, u1: 25.5, v0: 22, v1: 70 },
    { u0: 29, u1: 50.5, v0: 23.5, v1: 69.5 },
    { u0: 54, u1: 83, v0: 23, v1: 69 },
    { u0: -30.5, u1: 25.5, v0: 74.5, v1: 91.5 },
    { u0: 29, u1: 54, v0: 74, v1: 94 },
];
const STONES = ['#3b3d40', '#58595b', '#7d7b78', '#8a4a3c', '#262729', '#9a9690', '#6b3f37'].map((c) => new Color(c));
const EARTH = new Color('#4a3e34'), THUJA = new Color('#2f4a2c'), THUJA2 = new Color('#3a5a33');

/** A box standing on the ground, without the bottom nobody sees. */
function slab(m: MeshBuilder, f: LocalFrame, u0: number, u1: number, v0: number, v1: number, y0: number, y1: number, col: Color) {
    const p = f.P, n = f.N;
    m.quad(p(u0, v0, y1), p(u1, v0, y1), p(u1, v1, y1), p(u0, v1, y1), col, n(0, 0, 1));
    m.quad(p(u0, v0, y0), p(u1, v0, y0), p(u1, v0, y1), p(u0, v0, y1), col, n(0, -1, 0));
    m.quad(p(u0, v1, y0), p(u1, v1, y0), p(u1, v1, y1), p(u0, v1, y1), col, n(0, 1, 0));
    m.quad(p(u0, v0, y0), p(u0, v1, y0), p(u0, v1, y1), p(u0, v0, y1), col, n(-1, 0, 0));
    m.quad(p(u1, v0, y0), p(u1, v1, y0), p(u1, v1, y1), p(u1, v0, y1), col, n(1, 0, 0));
}

/** How far (x, z) is from the edge of the nearest footway or path of the tile (m; negative on it). */
function toPath(paths: readonly { pts: XZ[]; width: number }[], x: number, z: number) {
    let best = Infinity;
    for (const r of paths) for (let i = 1; i < r.pts.length; i++) {
        const [ax, az] = r.pts[i - 1]!, [bx, bz] = r.pts[i]!, dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
        best = Math.min(best, Math.hypot(ax + dx * t - x, az + dz * t - z) - r.width / 2);
    }
    return best;
}
/** Nothing stands nearer a path than this (m). */
const CLEAR = 1;

export default component<TileLayerProps>((ctx) => {
    const b: Yard = { m: new MeshBuilder(), solid: new MeshBuilder(), y: ctx.props.heightAt, month: Number(environment.date.slice(5, 7)) };
    const paths = ctx.props.tile.roads.filter((r) => /footway|path|pedestrian|cycleway|steps/.test(r.kind)) as unknown as { pts: XZ[]; width: number }[];
    const clear = (u: number, v: number, r = 0) => { const [x, z] = P(u, v); return toPath(paths, x, z) > CLEAR + r; };
    const at = (u: number, v: number, turn = 0) => { const [x, z] = P(u, v); return new LocalFrame(x, z, ANGLE + turn, b.y(x, z)); };

    // the graves: rows along u, 3.6 m apart, a stone every 1.5 m facing south (+v) with a small bed
    // before it, some places empty; a low box hedge along the back of each row
    // each quarter a mesh of its own, so the ones behind the camera are left out; they cast no shadow
    const quarters: MeshBuilder[] = [];
    for (const q of QUARTERS) {
        const qb: Yard = { ...b, m: new MeshBuilder() };
        quarters.push(qb.m);
        for (let v = q.v0 + 0.6; v < q.v1 - 1.6; v += 3.6) {
            // the hedge in pieces, broken where a path crosses the row
            let from: number | null = null;
            for (let u = q.u0; u <= q.u1 + 0.01; u += 0.55) {
                const ok = u < q.u1 && clear(u, v - 0.35, 0.2);
                if (ok && from === null) from = u;
                if (!ok && from !== null) { if (u - from > 1) hedge(qb, [P(from, v - 0.35), P(u - 0.55, v - 0.35)], 0.32, 0.45); from = null; }
            }
            for (let u = q.u0 + 0.8; u < q.u1 - 0.6; u += 1.5) {
                const [x, z] = P(u, v), r = placeChance(x, z, 7);
                if (r < 0.22 || !clear(u, v, 0.5) || !clear(u, v + 1.1, 0.5)) continue;
                const f = at(u, v), k = placeChance(x, z, 8), w = 0.5 + 0.35 * k, h = 0.5 + 0.42 * placeChance(x, z, 9), col = STONES[Math.floor(r * 97) % STONES.length]!;
                slab(qb.m, f, -w / 2, w / 2, -0.08, 0.08, -0.1, h, col);
                if (k > 0.55) slab(qb.m, f, -w / 2 + 0.06, w / 2 - 0.06, -0.075, 0.075, h, h + 0.07, col);
                // the bed before it: a patch of earth just above the grass
                if (r > 0.4) { const g = (uu: number, vv: number) => f.P(uu, vv, 0.04); qb.m.quad(g(-w / 2, 0.15), g(w / 2, 0.15), g(w / 2, 1.1), g(-w / 2, 1.1), EARTH, f.N(0, 0, 1)); }
                frameBox(b.solid, f, -w / 2, w / 2, -0.1, 0.1, -0.2, h, col);
            }
        }
    }

    // thuja columns in a row south-east of the transept
    for (let u = 13; u <= 26; u += 2.6) {
        if (!clear(u, 20.3, 0.6)) continue;
        const f = at(u, 20.3), [x, z] = P(u, 20.3), h = 4.2 + 1.4 * placeChance(x, z, 3);
        lathe(b.m, f, 0, 0, [[0.55, -0.1], [0.75, h * 0.25], [0.7, h * 0.6], [0.4, h * 0.88], [0.05, h]], placeChance(x, z, 4) > 0.5 ? THUJA : THUJA2, 9);
        frameBox(b.solid, f, -0.5, 0.5, -0.5, 0.5, -0.2, h * 0.8, THUJA);
    }

    // lindens along both sides of the main path north to south (u 27.2), and along the row path's west part
    const lindens: [number, number][] = [];
    for (let v = 24; v <= 92; v += 8.5) lindens.push([24.6, v], [29.8, v + 4]);
    for (let u = -28; u <= 20; u += 12) lindens.push([u, 69.6]);
    const trees = buildTrees(ctx.props.tile, lindens.filter(([u, v]) => clear(u, v, 0.2)).map(([u, v]) => {
        const [x, z] = P(u, v), y = b.y(x, z);
        frameBox(b.solid, new LocalFrame(x, z, 0, y), -0.18, 0.18, -0.18, 0.18, -0.2, 2.2, THUJA);
        return { sp: 'linden' as const, x, y: y - 0.1, z, yaw: placeChance(x, z, 1) * 6.28, s: 0.34 + 0.06 * placeChance(x, z, 2), sy: 0.34, hsl: [0.24, 0.5, 0.7] as [number, number, number] };
    }));

    const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    const geos = quarters.map((q) => q.geometry());
    const rows = geos.map((g) => { const r = new Mesh(g, mat); r.receiveShadow = true; return r; });
    const geo = b.m.geometry();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    const root = new Group();
    root.name = 'tile -35_-76';
    root.add(mesh, ...rows, ...(trees ? [trees.object] : []));
    const col = b.solid.trimesh();
    ctx.onUnmounted(() => { trees?.dispose(); geo.dispose(); for (const g of geos) g.dispose(); mat.dispose(); });
    return () => (
        <group>
            <primitive object={root} />
            <Collider shape="trimesh" args={[col.vertices, col.indices]} />
        </group>
    );
});
