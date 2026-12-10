// Shared by the hand-detailed buildings of this tile: detail() wraps a build function as a building
// component, Site is what that function gets to work with. Heights are metres above the base.
import { Color } from 'three';
import { CladWall, FacadeStyle, addGable, glaze, type GlazeOptions, type RoofLook, type Site as KitSite, type Wall } from '@elmhood/town-kit';
import { detail as kitDetail } from '../../../apps/client/src/world/detailKit.tsx';

export const col = (hex: string) => new Color(hex);

export type Site = ReturnType<typeof cladSite>;

/** The shared site with walls that take brick, boards, sheet metal or render, and can be added to. */
function cladSite(b: KitSite) {
    const walls: CladWall[] = [];
    /** a wall from one point of the frame to another, seen from outside left to right */
    const wall = (u0: number, v0: number, u1: number, v1: number) => {
        const L = Math.hypot(u1 - u0, v1 - v0) || 1, tu = (u1 - u0) / L, tv = (v1 - v0) / L;
        const w = new CladWall(b.m, b.f, u0, v0, tu, tv, -tv, tu, L);
        walls.push(w);
        return w;
    };
    b.ring.forEach((p, i) => { const q = b.ring[(i + 1) % b.ring.length]; wall(p[0], p[1], q[0], q[1]); });
    const outer = [...walls];
    /** the footprint's walls facing (nu, nv), the longest first */
    const facing = (nu: number, nv: number) => outer.filter((w) => w.nu * nu + w.nv * nv > 0.85).sort((p, q) => q.len - p.len);
    /** the footprint's wall nearest to a world point, and where along it that point is */
    const near = (x: number, z: number) => { const { w, a } = b.near(x, z, outer); return { w: w as CladWall, a }; };
    return { ...b, walls, outer, wall, facing, near };
}

/** A building.tsx's default export: `build` fills the site's MeshBuilder and signs (the walls are finished after it). */
export const detail = (name: string, build: (s: Site) => void) => kitDetail(name, (b) => {
    const s = cladSite(b);
    build(s);
    for (const w of s.walls) w.done();
});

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
