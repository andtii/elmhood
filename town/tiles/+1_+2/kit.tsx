// Shared by the hand-detailed buildings of this tile: detail() wraps a build function as a
// building component, Site is what that function gets to work with, and a few house parts follow
// (rows of windows, gable ends, a gambrel roof). Heights are metres above the building's base.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import {
    FacadeStyle, LocalFrame, MeshBuilder, Signs, createBuildingMaterial, footprintUV, frameBox, ringWalls,
    type FacadeVertex, type GenBuilding, type TileWall, type V3, type Wall, type WindowOptions,
} from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../apps/client/src/world/detail.ts';

export const col = (hex: string) => new Color(hex);

export type Site = ReturnType<typeof makeSite>;

export function makeSite(g: GenBuilding, heightAt: (x: number, z: number) => number) {
    const f = LocalFrame.of(g);
    const m = new MeshBuilder();
    const signs = new Signs();
    const ring = footprintUV(g);
    const walls: TileWall[] = ringWalls(m, f, ring);
    /** ground height at (u, v) above the base */
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return heightAt(x, z) - g.base; };
    const low = Math.min(...ring.map(([u, v]) => ground(u, v))) - 0.4;
    /** the wall of the footprint nearest to a world point, and where along it that point is */
    const near = (x: number, z: number, list = walls) => {
        let best = list[0], at = 0, d = Infinity;
        for (const w of list) {
            const [x0, , z0] = w.at(0, 0), [x1, , z1] = w.at(w.len, 0);
            const t = Math.min(w.len, Math.max(0, ((x - x0) * (x1 - x0) + (z - z0) * (z1 - z0)) / w.len));
            const e = Math.hypot(x0 + ((x1 - x0) * t) / w.len - x, z0 + ((z1 - z0) * t) / w.len - z);
            if (e < d) { d = e; best = w; at = t; }
        }
        return { w: best, a: at };
    };
    /** ground in front of wall w at a */
    const gnd = (w: TileWall, a: number, out = 0.4) => ground(...w.uv(a, out));
    return { g, f, m, signs, ring, walls, ground, gnd, low, near };
}

/** A building.tsx's default export: `build` fills the site's MeshBuilder and signs. */
export function detail(name: string, build: (s: Site) => void) {
    return component<BuildingDetailProps>((ctx) => {
        const s = makeSite(ctx.props.gen, ctx.props.heightAt);
        build(s);
        const geo = s.m.geometry(), mat = createBuildingMaterial();
        const mesh = new Mesh(geo, mat);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.name = name;
        const group = new Group();
        group.add(mesh, ...s.signs.meshes);
        ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); s.signs.dispose(); });
        return () => <primitive object={group} />;
    });
}

/** Plain window options: one colour of frame, `sashes` lights. */
export const win = (frame: Color, sashes = 2, more: Partial<WindowOptions> = {}): WindowOptions =>
    ({ casing: frame, sash: frame, casingW: 0.08, transom: null, sashes, crown: false, recess: 0.1, ...more });

/** n windows spread over [a0, a1] of a wall, none on a spot listed in `skip`. */
export function row(w: Wall, n: number, y: number, wd: number, h: number, o: WindowOptions, a0 = 0, a1 = w.len, skip: number[] = []) {
    for (let i = 0; i < n; i++) {
        const a = a0 + ((a1 - a0) * (i + 0.5)) / n;
        if (!skip.includes(i)) w.window(a, y, wd, h, { ...o, seed: ((a * 7.31 + y * 3.7 + w.ou) % 1 + 1) % 1 });
    }
}

/** A boarded, brick or rendered wall face in frame f at u = const: a polygon (v, y), facing du. */
export function endFace(m: MeshBuilder, f: LocalFrame, u: number, du: 1 | -1, pts: [number, number][], colour: Color, style: number = FacadeStyle.None) {
    const top = Math.max(...pts.map((p) => p[1]));
    const fv = ([v, y]: [number, number]): FacadeVertex => (style ? [v + 50, y, 100, -1, style, 3, top, 0.5] : [0, 0, 0, 0, 0, 0, 0, 0]);
    const P = ([v, y]: [number, number]): V3 => f.P(u, v, y);
    for (let i = 1; i + 1 < pts.length; i++) m.tri(P(pts[0]), P(pts[i]), P(pts[i + 1]), colour, f.N(du, 0, 0), fv(pts[0]), fv(pts[i]), fv(pts[i + 1]));
}

export type GambrelOptions = { u0: number; u1: number; W: number; eave: number; knee: number; kneeW: number; ridge: number; over?: number; ends?: number; colour: Color; under: Color; thick?: number };

/** A gambrel (mansard-gabled) roof, ridge along u: steep from the eave (half width W) to the knee (kneeW), flatter to the ridge. */
export function gambrel(m: MeshBuilder, f: LocalFrame, o: GambrelOptions) {
    const over = o.over ?? 0.35, e = o.ends ?? 0.25, t = o.thick ?? 0.14;
    const k = (o.knee - o.eave) / (o.W - o.kneeW);
    const line: [number, number][] = [[o.W + over, o.eave - over * k * 0.5], [o.W, o.eave], [o.kneeW, o.knee], [0, o.ridge]];
    const ua = o.u0 - e, ub = o.u1 + e;
    for (const s of [-1, 1]) for (let i = 0; i + 1 < line.length; i++) {
        const [v0, y0] = line[i], [v1, y1] = line[i + 1];
        const n = f.N(0, s * (y1 - y0), v0 - v1);
        m.quad(f.P(ua, s * v0, y0), f.P(ub, s * v0, y0), f.P(ub, s * v1, y1), f.P(ua, s * v1, y1), o.colour, n);
        m.quad(f.P(ua, s * v0, y0 - t), f.P(ub, s * v0, y0 - t), f.P(ub, s * v1, y1 - t), f.P(ua, s * v1, y1 - t), o.under, [-n[0], -n[1], -n[2]]);
        for (const [u, d] of [[ua, -1], [ub, 1]] as const)
            m.quad(f.P(u, s * v0, y0 - t - 0.08), f.P(u, s * v1, y1 - t - 0.08), f.P(u, s * v1, y1 + 0.02), f.P(u, s * v0, y0 + 0.02), o.under, f.N(d, 0, 0));
        if (i === 0) m.quad(f.P(ua, s * v0, y0 - t), f.P(ub, s * v0, y0 - t), f.P(ub, s * v0, y0), f.P(ua, s * v0, y0), o.under, f.N(0, s, 0));
    }
    frameBox(m, f, ua, ub, -0.12, 0.12, o.ridge - 0.02, o.ridge + 0.06, o.colour.clone().multiplyScalar(0.8));
}

/** A chimney at (u, v), from y0 up to y1, with a cap. */
export function chimney(m: MeshBuilder, f: LocalFrame, u: number, v: number, y0: number, y1: number, colour: Color, w = 0.8) {
    frameBox(m, f, u - w / 2, u + w / 2, v - w / 2, v + w / 2, y0, y1, colour);
    frameBox(m, f, u - w / 2 - 0.07, u + w / 2 + 0.07, v - w / 2 - 0.07, v + w / 2 + 0.07, y1, y1 + 0.1, colour.clone().multiplyScalar(0.7));
}

/** A white flagpole without a flag. */
export function barePole(m: MeshBuilder, f: LocalFrame, u: number, v: number, y: number, h = 9) {
    frameBox(m, f, u - 0.05, u + 0.05, v - 0.05, v + 0.05, y - 0.2, y + h, col('#ecebe6'));
    frameBox(m, f, u - 0.09, u + 0.09, v - 0.09, v + 0.09, y + h, y + h + 0.12, col('#ecebe6'));
}

/** Steps and a landing up to a door at a on wall w whose sill is at y. */
export function stoop(s: Site, w: TileWall, a: number, y: number, wd = 1.6, colour = col('#8d8b86')) {
    const g = s.gnd(w, a, 1.2), n = Math.max(1, Math.round((y - g) / 0.17));
    for (let i = 0; i < n; i++) w.block(a - wd / 2, a + wd / 2, g - 0.2, y - (i * (y - g)) / n, 0, 0.9 + 0.3 * i, colour);
}

/** A roller or sectional door: a plain leaf with panel lines. */
export function bigDoor(w: TileWall, a: number, y: number, wd: number, h: number, colour: Color) {
    const line = colour.clone().multiplyScalar(0.72);
    w.holes.push([a - wd / 2, a + wd / 2, y, y + h]);
    w.block(a - wd / 2, a + wd / 2, y, y + h, -0.14, -0.1, colour);
    for (let k = 1; k * 0.55 < h; k++) w.block(a - wd / 2, a + wd / 2, y + k * 0.55, y + k * 0.55 + 0.025, -0.1, -0.095, line);
    for (const e of [a - wd / 2 - 0.08, a + wd / 2]) w.block(e, e + 0.08, y, y + h + 0.08, 0, 0.04, line);
    w.block(a - wd / 2, a + wd / 2, y + h, y + h + 0.08, 0, 0.04, line);
}

/** A showroom front along wall w: glass from y0 to y1 in bays of `bay`, dark frames. */
export function glassFront(w: TileWall, a0: number, a1: number, y0: number, y1: number, frame: Color, bay = 2.2) {
    const n = Math.max(1, Math.round((a1 - a0) / bay)), b = (a1 - a0) / n;
    w.holes.push([a0, a1, y0, y1]);
    for (let i = 0; i < n; i++) w.pane(a0 + i * b, a0 + (i + 1) * b, y0, y1, -0.08, 0.1 + ((i * 0.37) % 0.35));
    for (let i = 0; i <= n; i++) { const x = Math.min(a1 - 0.07, a0 + i * b); w.block(x, x + 0.07, y0, y1, -0.08, 0.02, frame); }
    for (const y of [y0, y1 - 0.07]) w.block(a0, a1, y, y + 0.07, -0.08, 0.02, frame);
}
