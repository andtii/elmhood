// What the hand-detailed buildings of tile +1_+0 share: the scaffolding round a building (its
// frame, walls, signs, meshes and cleaning up), rows of windows, shop glazing and turned roofs.
import { Color, Group, Mesh } from 'three';
import {
    LocalFrame, MeshBuilder, Signs, createBuildingMaterial, footprintUV, ringWalls,
    type GenBuilding, type TileWall, type V3, type Wall, type WindowOptions,
} from '@elmhood/town-kit';

export type UV = [number, number];

export type Build = {
    g: GenBuilding;
    /** the building's own frame: u along the box, v across it, y above the building's base */
    f: LocalFrame;
    body: MeshBuilder;
    signs: Signs;
    /** the footprint in the frame, and one wall per edge of it */
    ring: UV[];
    walls: TileWall[];
    /** below the ground everywhere along the walls */
    low: number;
    /** ground height at (u, v), relative to the base */
    ground: (u: number, v: number) => number;
    /** the longest wall facing (nu, nv) */
    facing: (nu: number, nv: number) => TileWall;
};

type Ctx = { props: { gen: GenBuilding; heightAt: (x: number, z: number) => number }; onUnmounted: (fn: () => void) => void };

/** Builds a hand-detailed building once; its mesh and signs go when the tile does. */
export function handBuilding(ctx: Ctx, name: string, draw: (b: Build) => void): Group {
    const g = ctx.props.gen;
    const f = LocalFrame.of(g);
    const body = new MeshBuilder(), signs = new Signs();
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return ctx.props.heightAt(x, z) - g.base; };
    const ring = footprintUV(g) as UV[];
    const walls = ringWalls(body, f, ring);
    const low = Math.min(...ring.map(([u, v]) => ground(u, v))) - 0.4;
    const facing = (nu: number, nv: number) => walls.filter((w) => w.nu * nu + w.nv * nv > 0.95).sort((p, q) => q.len - p.len)[0];
    draw({ g, f, body, signs, ring, walls, low, ground, facing });
    for (const w of walls) w.done();
    const geo = body.geometry(), mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.name = name;
    const group = new Group();
    group.add(mesh, ...signs.meshes);
    ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); signs.dispose(); });
    return group;
}

/** Evenly spaced places along [a0, a1], about `gap` apart, half a gap in from the ends. */
export function spread(a0: number, a1: number, gap: number): number[] {
    const n = Math.max(1, Math.round((a1 - a0) / gap)), d = (a1 - a0) / n;
    return Array.from({ length: n }, (_, i) => a0 + (i + 0.5) * d);
}

/** A row of the same window along a wall. */
export function windowRow(w: Wall, as: readonly number[], sill: number, wd: number, h: number, o: WindowOptions) {
    for (const a of as) w.window(a, sill, wd, h, o);
}

/** A plain framed window without boards round it: rendered and concrete houses. */
export const plainWindow = (frame: Color, sashes = 2): WindowOptions =>
    ({ casing: frame, sash: frame, casingW: 0.05, transom: null, sashes, crown: false, recess: 0.12 });

/** Shop glazing from a0 to a1: a sheet of glass in a frame, a bar about every `bay` metres. */
export function glazing(w: Wall, a0: number, a1: number, y0: number, y1: number, frame: Color, bay = 2) {
    const t = 0.06, r = 0.12;
    w.holes.push([a0, a1, y0, y1]);
    const n = Math.max(1, Math.round((a1 - a0) / bay)), d = (a1 - a0) / n;
    for (let i = 0; i < n; i++) w.pane(a0 + i * d, a0 + (i + 1) * d, y0, y1, -r, ((a0 * 0.37 + i * 0.29) % 1 + 1) % 1);
    for (let i = 0; i <= n; i++) {
        const a = Math.min(Math.max(a0 + i * d, a0 + t), a1 - t);
        w.block(a - t, a + t, y0, y1, -r, 0.02, frame);
    }
    w.block(a0, a1, y0, y0 + t, -r, 0.06, frame);
    w.block(a0, a1, y1 - t, y1, -r, 0.02, frame);
}

/** The ring moved in by d along every edge's normal. */
export function insetRing(ring: UV[], d: number): UV[] {
    const N = ring.length;
    const nrm = (i: number): UV => { const p = ring[i], q = ring[(i + 1) % N], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [-(q[1] - p[1]) / l, (q[0] - p[0]) / l]; };
    return ring.map((p, i) => {
        const n0 = nrm((i + N - 1) % N), n1 = nrm(i), k = 1 + n0[0] * n1[0] + n0[1] * n1[1], s = d / Math.max(k, 0.2);
        return [p[0] - (n0[0] + n1[0]) * s, p[1] - (n0[1] + n1[1]) * s];
    });
}

/** A many-sided turned shape (a dome, a turret) round (cu, cv): `profile` is [radius, height] from the bottom up. */
export function lathe(m: MeshBuilder, f: LocalFrame, cu: number, cv: number, profile: readonly UV[], col: Color, sides = 10) {
    for (let k = 0; k + 1 < profile.length; k++) {
        const [r0, y0] = profile[k], [r1, y1] = profile[k + 1];
        for (let i = 0; i < sides; i++) {
            const t0 = (i / sides) * Math.PI * 2, t1 = ((i + 1) / sides) * Math.PI * 2, tm = (t0 + t1) / 2;
            const P = (r: number, t: number, y: number): V3 => f.P(cu + Math.cos(t) * r, cv + Math.sin(t) * r, y);
            const n = f.N(Math.cos(tm) * (y1 - y0), Math.sin(tm) * (y1 - y0), r0 - r1);
            if (r1 < 0.01) m.tri(P(r0, t0, y0), P(r0, t1, y0), P(0, 0, y1), col, n);
            else m.quad(P(r0, t0, y0), P(r0, t1, y0), P(r1, t1, y1), P(r1, t0, y1), col, n);
        }
    }
}
