// Shared by the hand-detailed buildings of this tile: detail() wraps a build function as a building
// component, Site is what that function gets to work with. Heights are metres above the base.
import { component } from 'sigx';
import { Color, Group, Mesh } from 'three';
import {
    CladWall, FacadeStyle, LocalFrame, MeshBuilder, SignSheet, addGable, createBuildingMaterial, footprintUV, frameBox, glaze,
    type GenBuilding, type GlazeOptions, type RoofLook, type Wall,
} from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../apps/client/src/world/detail.ts';

export const col = (hex: string) => new Color(hex);

export type Site = ReturnType<typeof makeSite>;

export function makeSite(g: GenBuilding, heightAt: (x: number, z: number) => number) {
    const f = LocalFrame.of(g), m = new MeshBuilder(), signs = new SignSheet();
    const ring = footprintUV(g);
    /** a wall from one point of the frame to another, seen from outside left to right */
    const wall = (u0: number, v0: number, u1: number, v1: number) => {
        const L = Math.hypot(u1 - u0, v1 - v0) || 1, tu = (u1 - u0) / L, tv = (v1 - v0) / L;
        const w = new CladWall(m, f, u0, v0, tu, tv, -tv, tu, L);
        walls.push(w);
        return w;
    };
    const walls: CladWall[] = [];
    ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; wall(p[0], p[1], q[0], q[1]); });
    const outer = [...walls];
    /** the walls facing (nu, nv), the longest first */
    const facing = (nu: number, nv: number) => outer.filter((w) => w.nu * nu + w.nv * nv > 0.85).sort((a, b) => b.len - a.len);
    /** the outer wall nearest to a world point, and where along it that point is */
    const near = (x: number, z: number) => {
        let best = outer[0], at = 0, d = Infinity;
        for (const w of outer) {
            const [x0, , z0] = w.at(0, 0), [x1, , z1] = w.at(w.len, 0);
            const t = Math.min(w.len, Math.max(0, ((x - x0) * (x1 - x0) + (z - z0) * (z1 - z0)) / w.len));
            const e = Math.hypot(x0 + ((x1 - x0) * t) / w.len - x, z0 + ((z1 - z0) * t) / w.len - z);
            if (e < d) { d = e; best = w; at = t; }
        }
        return { w: best, a: at };
    };
    /** ground height above the base, at (u, v) and in front of a wall */
    const ground = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return heightAt(x, z) - g.base; };
    const gnd = (w: Wall, a: number, out = 0.5) => ground(...w.uv(a, out));
    const low = Math.min(...ring.map(([u, v]) => ground(u, v))) - 0.5;
    return { g, f, m, signs, ring, walls, outer, wall, facing, near, ground, gnd, low };
}

/** A building.tsx's default export: `build` fills the site's MeshBuilder and signs (the walls are finished after it). */
export function detail(name: string, build: (s: Site) => void) {
    return component<BuildingDetailProps>((ctx) => {
        const s = makeSite(ctx.props.gen, ctx.props.heightAt);
        build(s);
        for (const w of s.walls) w.done();
        const geo = s.m.geometry(), mat = createBuildingMaterial();
        const mesh = new Mesh(geo, mat), group = new Group();
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.name = name;
        group.add(mesh);
        const sheet = s.signs.build();
        if (sheet) group.add(sheet);
        ctx.onUnmounted(() => { geo.dispose(); mat.dispose(); s.signs.dispose(); });
        return () => <primitive object={group} />;
    });
}

/** Positions of n things spread evenly over a0 .. a1. */
export const spread = (n: number, a0: number, a1: number) => Array.from({ length: n }, (_, i) => a0 + ((a1 - a0) * (i + 0.5)) / n);

/** Windows at these places along a wall. */
export function windows(w: Wall, at: number[], y: number, wd: number, h: number, o: GlazeOptions) {
    for (const a of at) if (a > wd / 2 + 0.2 && a < w.len - wd / 2 - 0.2) glaze(w, a, y, wd, h, o);
}

/** A window standing on the wall's face, where no opening can be cut (gable triangles). */
export function proud(w: Wall, a: number, y: number, wd: number, h: number, frame: Color) {
    w.block(a - wd / 2 - 0.1, a + wd / 2 + 0.1, y - 0.1, y + h + 0.1, 0, 0.05, frame);
    for (const s of [-1, 1]) w.pane(a + (s * wd) / 4 - wd / 4 + 0.03, a + (s * wd) / 4 + wd / 4 - 0.03, y, y + h, 0.06, 0.4);
}

/** Wooden casing round an opening: boards left, right and over it, a sill under it. */
export function casing(w: Wall, a: number, y: number, wd: number, h: number, c: Color, cw = 0.1) {
    for (const e of [a - wd / 2 - cw, a + wd / 2]) w.block(e, e + cw, y - cw, y + h + cw, 0, 0.03, c);
    w.block(a - wd / 2, a + wd / 2, y + h, y + h + cw, 0, 0.03, c);
    w.block(a - wd / 2 - cw, a + wd / 2 + cw, y - cw, y, 0, 0.06, c);
}

/**
 * A gable roof `h` high over the rectangle u0..u1, v0..v1 of the frame, its ridge along `along`,
 * on walls whose tops are at `eave`; `open`: which ends (low, high) show a gable.
 */
export function gableOver(s: Site, [u0, u1, v0, v1]: [number, number, number, number], along: 'u' | 'v', eave: number, h: number, look: RoofLook, open: [boolean, boolean] = [true, true]) {
    const [x, y, z] = s.f.P((u0 + u1) / 2, (v0 + v1) / 2, eave);
    const half = along === 'u' ? (u1 - u0) / 2 : (v1 - v0) / 2, W = along === 'u' ? (v1 - v0) / 2 : (u1 - u0) / 2;
    addGable(s.m, { cx: x, cz: z, angle: s.f.angle + (along === 'u' ? 0 : Math.PI / 2), u0: -half, u1: half, W, h, open }, y, { cover: FacadeStyle.Tiles, ...look });
}

/** A chimney at (u, v), from y0 up to y1, with a cap. */
export function chimney(s: Site, u: number, v: number, y0: number, y1: number, c: Color, w = 0.8) {
    frameBox(s.m, s.f, u - w / 2, u + w / 2, v - w / 2, v + w / 2, y0, y1, c);
    frameBox(s.m, s.f, u - w / 2 - 0.07, u + w / 2 + 0.07, v - w / 2 - 0.07, v + w / 2 + 0.07, y1, y1 + 0.1, c.clone().multiplyScalar(0.7));
}

/** Steps and a landing up to a door at a on wall w whose sill is at y. */
export function stoop(s: Site, w: Wall, a: number, y: number, wd = 1.6, c = col('#8d8b86')) {
    const g = s.gnd(w, a, 1.2), n = Math.max(1, Math.round((y - g) / 0.17));
    for (let i = 0; i < n; i++) w.block(a - wd / 2, a + wd / 2, g - 0.2, y - (i * (y - g)) / n, 0, 0.9 + 0.3 * i, c);
}
