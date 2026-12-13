// Hand-placed things for tile +45_-69: Örkeneds kyrka's churchyard round the church, as the photos in
// buildings/w41841061/refs.md show it: a dry wall of grey field stones along the roads on the west, the
// north and the south-west, open where a path goes through and before the tower's door; rows of
// upright stones of grey, black and red granite; round-crowned trees flanking the tower's door and
// along the walls. No names on the stones.
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { Color, Group, Mesh, MeshStandardMaterial } from 'three';
import { LocalFrame, MeshBuilder, frameBox, placeChance } from '@elmhood/town-kit';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';
import { buildTrees } from '../../../apps/client/src/world/nature/trees.ts';
import { inParts } from '../../../apps/client/src/world/steps.ts';
import { CHURCH, CLEAR, GATE, WALLS, graves, inYard, toPath, toWalls, type Path, type XZ } from './yard.ts';

const STONES = ['#3b3d40', '#58595b', '#7d7b78', '#8a4a3c', '#262729', '#9a9690', '#6b3f37'].map((c) => new Color(c));
const FIELD = ['#8d8a83', '#a19d94', '#77746e', '#959083', '#6c6a66', '#a9a296'].map((c) => new Color(c));
const EARTH = new Color('#4a3e34'), TRUNK = new Color('#3d3226');

/** A box standing on the ground, without the bottom nobody sees. */
function slab(m: MeshBuilder, f: LocalFrame, u0: number, u1: number, v0: number, v1: number, y0: number, y1: number, col: Color) {
    const p = f.P, n = f.N;
    m.quad(p(u0, v0, y1), p(u1, v0, y1), p(u1, v1, y1), p(u0, v1, y1), col, n(0, 0, 1));
    m.quad(p(u0, v0, y0), p(u1, v0, y0), p(u1, v0, y1), p(u0, v0, y1), col, n(0, -1, 0));
    m.quad(p(u0, v1, y0), p(u1, v1, y0), p(u1, v1, y1), p(u0, v1, y1), col, n(0, 1, 0));
    m.quad(p(u0, v0, y0), p(u0, v1, y0), p(u0, v1, y1), p(u0, v0, y1), col, n(-1, 0, 0));
    m.quad(p(u1, v0, y0), p(u1, v1, y0), p(u1, v1, y1), p(u1, v0, y1), col, n(1, 0, 0));
}

export default component<TileLayerProps>((ctx) => {
    const y = ctx.props.heightAt, solid = new MeshBuilder();
    const paths = ctx.props.tile.roads.filter((r) => /footway|path|pedestrian|cycleway|steps/.test(r.kind)) as unknown as Path[];

    // where everything stands, and what of it is solid, at once (the colliders are read before the rest is drawn)
    // the wall: stones of 0.5-1.1 m along each run, 0.8 m thick, 0.8-1 m high; none where a path
    // crosses or in the gate before the tower's door
    const stones: { f: LocalFrame; len: number; h: number; col: Color }[] = [];
    for (const run of WALLS) for (let i = 1; i < run.length; i++) {
        const [ax, az] = run[i - 1]!, [bx, bz] = run[i]!, L = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bz - az, bx - ax);
        for (let s = 0; s < L - 0.3;) {
            const x0 = ax + ((bx - ax) * s) / L, z0 = az + ((bz - az) * s) / L, k = placeChance(x0, z0, 11), len = Math.min(0.5 + 0.6 * k, L - s);
            const cx = ax + ((bx - ax) * (s + len / 2)) / L, cz = az + ((bz - az) * (s + len / 2)) / L;
            s += len;
            if (toPath(paths, cx, cz) < 0.9 || Math.hypot(cx - GATE[0], cz - GATE[1]) < 1.3) continue;
            const f = new LocalFrame(cx, cz, ang, Math.min(y(cx - Math.sin(ang) * 0.4, cz + Math.cos(ang) * 0.4), y(cx + Math.sin(ang) * 0.4, cz - Math.cos(ang) * 0.4)));
            const h = 0.8 + 0.2 * placeChance(cx, cz, 12), col = FIELD[Math.floor(placeChance(cx, cz, 13) * 60) % FIELD.length]!;
            stones.push({ f, len, h, col });
            frameBox(solid, f, -len / 2, len / 2, -0.4, 0.4, -0.3, h, col);
        }
    }
    // the graves: rows across the churchyard 4.2 m apart, a stone every 1.8 m facing south
    const graveList = graves(paths).map(([x, z]) => {
        const r = placeChance(x, z, 7), f = new LocalFrame(x, z, CHURCH.angle, y(x, z)), w = 0.5 + 0.35 * placeChance(x, z, 8), h = 0.5 + 0.42 * placeChance(x, z, 9);
        const col = STONES[Math.floor(r * 97) % STONES.length]!;
        frameBox(solid, f, -w / 2, w / 2, -0.1, 0.1, -0.2, h, col);
        return { x, z, r, f, w, h, col };
    });
    // round-crowned trees: two flanking the tower's door, a row inside the walls
    const spots: XZ[] = [[CHURCH.door[0] - 4, CHURCH.door[1] - 6.5], [CHURCH.door[0] - 4, CHURCH.door[1] + 6.5]];
    for (const run of WALLS) for (let i = 1; i < run.length; i++) {
        const [ax, az] = run[i - 1]!, [bx, bz] = run[i]!, L = Math.hypot(bx - ax, bz - az);
        for (let s = 6; s < L - 4; s += 16) {
            const t = s / L, nx = -(bz - az) / L, nz = (bx - ax) / L, px = ax + (bx - ax) * t, pz = az + (bz - az) * t;
            // 3.5 m inside: whichever side of the wall is the churchyard
            spots.push(inYard(px + nx * 3.5, pz + nz * 3.5) ? [px + nx * 3.5, pz + nz * 3.5] : [px - nx * 3.5, pz - nz * 3.5]);
        }
    }
    const treeSpots = spots.filter(([x, z]) => toPath(paths, x, z) > CLEAR + 0.3 && toWalls(x, z) > 2);
    for (const [x, z] of treeSpots) frameBox(solid, new LocalFrame(x, z, 0, y(x, z)), -0.2, 0.2, -0.2, 0.2, -0.2, 2.2, TRUNK);
    const col = solid.trimesh();

    const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    const geos: { dispose(): void }[] = [];
    let trees: ReturnType<typeof buildTrees> = null;
    const root = new Group();
    root.name = 'tile +45_-69';
    void inParts(ctx, root, (function* () {
        // the wall and the gravel walk from the gate to the door
        const m = new MeshBuilder();
        // each a big stone below and a smaller one on top, of another grey, set a little in, so the wall's
        // face and top are uneven as a dry wall's are
        for (const s of stones) {
            const [x, , z] = s.f.P(0, 0, 0), k = placeChance(x, z, 14), lo = s.h * (0.45 + 0.2 * k), top = FIELD[Math.floor(k * 60 + 3) % FIELD.length]!;
            slab(m, s.f, -s.len / 2, s.len / 2, -0.4, 0.4, -0.3, lo, s.col);
            const d = 0.04 + 0.08 * placeChance(x, z, 15), sh = (k - 0.5) * 0.1;
            slab(m, s.f, -s.len / 2 + d + sh, s.len / 2 - d + sh, -0.4 + d, 0.4 - d, lo - 0.02, s.h, top);
        }
        const GRAVEL = new Color('#b3aa98'), w = 1.2, n = 8, x0 = GATE[0] - 0.5, x1 = CHURCH.door[0];
        for (let i = 0; i < n; i++) {
            const a = x0 + ((x1 - x0) * i) / n, b2 = x0 + ((x1 - x0) * (i + 1)) / n, z0 = GATE[1] - w, z1 = GATE[1] + w;
            m.quad([a, y(a, z1) + 0.03, z1], [b2, y(b2, z1) + 0.03, z1], [b2, y(b2, z0) + 0.03, z0], [a, y(a, z0) + 0.03, z0], GRAVEL, [0, 1, 0]);
        }
        const g = m.geometry(), wall = new Mesh(g, mat);
        geos.push(g);
        wall.castShadow = wall.receiveShadow = true;
        root.add(wall);
        yield;
        // the graves, a mesh per quarter round the church (the ones behind the camera are left out), no
        // shadows; a small bed before some stones
        for (let q = 0; q < 4; q++) {
            const qm = new MeshBuilder();
            for (const s of graveList) {
                if ((s.x > CHURCH.cx ? 1 : 0) + (s.z > CHURCH.cz ? 2 : 0) !== q) continue;
                slab(qm, s.f, -s.w / 2, s.w / 2, -0.08, 0.08, -0.1, s.h, s.col);
                if (s.r > 0.45) { const p = (uu: number, vv: number) => s.f.P(uu, vv, 0.04); qm.quad(p(-s.w / 2, 0.15), p(s.w / 2, 0.15), p(s.w / 2, 1.1), p(-s.w / 2, 1.1), EARTH, s.f.N(0, 0, 1)); }
            }
            const qg = qm.geometry(), rows = new Mesh(qg, mat);
            geos.push(qg);
            rows.receiveShadow = true;
            root.add(rows);
            yield;
        }
        trees = buildTrees(ctx.props.tile, treeSpots.map(([x, z]) => ({
            sp: 'linden' as const, x, y: y(x, z) - 0.1, z, yaw: placeChance(x, z, 1) * 6.28, s: 0.36 + 0.06 * placeChance(x, z, 2), sy: 0.36, hsl: [0.24, 0.5, 0.7] as [number, number, number],
        })));
        if (trees) root.add(trees.object);
    })(), 'tile +45_-69').catch((e: unknown) => console.warn('tile +45_-69: churchyard not built', e));
    ctx.onUnmounted(() => { trees?.dispose(); for (const g of geos) g.dispose(); mat.dispose(); });
    return () => (
        <group>
            <primitive object={root} />
            <Collider shape="trimesh" args={[col.vertices, col.indices]} />
        </group>
    );
});
