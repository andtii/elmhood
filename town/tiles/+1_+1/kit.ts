// Shared parts for the hand-detailed buildings of tile +1_+1. What @elmhood/town-kit has is
// re-exported from here, so a building in this tile imports from this file only.
import { Color, Group, Mesh } from 'three';
import { lowestRound, CladWall, LocalFrame, MeshBuilder, SignSheet, createBuildingMaterial, footprintUV, frameBox, glaze, type GenBuilding, type TileWall } from '@elmhood/town-kit';
export { CladWall, SignSheet, TileWall, awning, balcony, barRail, barrel, clipU, downpipe, flatRoof, frenchRail, glaze, hipRoof, mansard, steps, wallFan } from '@elmhood/town-kit';

export type UV = [number, number];
type HeightAt = (x: number, z: number) => number;

/** A building under construction: its frame, its mesh, its walls and the ground round it. */
export class Site {
    readonly f: LocalFrame;
    readonly m = new MeshBuilder();
    readonly signs = new SignSheet();
    readonly ring: UV[];
    /** the lowest ground along the footprint, a little deeper (walls start here) */
    readonly low: number;
    readonly walls: CladWall[] = [];
    constructor(readonly g: GenBuilding, private readonly heightAt: HeightAt) {
        this.f = LocalFrame.of(g);
        this.ring = footprintUV(g);
        this.low = lowestRound(this.ring, (u, v) => this.ground(u, v)) - 0.4;
    }
    /** Ground height at (u, v), above the base. */
    ground = (u: number, v: number) => { const [x, , z] = this.f.P(u, v, 0); return this.heightAt(x, z) - this.g.base; };
    /** Ground in front of a wall at a. */
    groundAt = (w: TileWall, a: number, out = 0.6) => this.ground(...w.uv(a, out));
    /** One wall per edge of a ring (the footprint's by default). */
    raise(ring: UV[] = this.ring) {
        const made = ring.map((p, i) => {
            const q = ring[(i + 1) % ring.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
            const tu = (q[0] - p[0]) / L, tv = (q[1] - p[1]) / L;
            return new CladWall(this.m, this.f, p[0], p[1], tu, tv, -tv, tu, L);
        });
        this.walls.push(...made);
        return made;
    }
    /** How far along wall w the world point (x, z) is. */
    along(w: TileWall, x: number, z: number) {
        const dx = x - this.f.cx, dz = z - this.f.cz, { c, s } = this.f;
        return (dx * c + dz * s - w.ou) * w.tu + (-dx * s + dz * c - w.ov) * w.tv;
    }
    /** The wall nearest the world point (x, z), and how far along it the point is. */
    wallBy(x: number, z: number, walls = this.walls) {
        let best = walls[0], bd = Infinity;
        for (const w of walls) {
            const a = Math.max(0, Math.min(w.len, this.along(w, x, z))), p = w.at(a, 0);
            const d = Math.hypot(p[0] - x, p[2] - z);
            if (d < bd) { bd = d; best = w; }
        }
        return { w: best, a: this.along(best, x, z) };
    }
    /** The finished building: one mesh for the walls and roofs, one for the signs. */
    finish(name: string) {
        for (const w of this.walls) w.done();
        const geo = this.m.geometry(), mat = createBuildingMaterial();
        const mesh = new Mesh(geo, mat);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.name = name;
        const group = new Group();
        group.add(mesh);
        const sign = this.signs.build();
        if (sign) group.add(sign);
        return { group, dispose: () => { geo.dispose(); mat.dispose(); this.signs.dispose(); } };
    }
}

/** A shop's door: glazed, standing on the ground (or on `floor`), with a glazed light over it up to `top`. */
export function shopDoor(s: Site, w: TileWall, a: number, top: number, frame: Color, o: { wd?: number; floor?: number; double?: boolean } = {}) {
    const y = o.floor ?? s.groundAt(w, a, 0.8) + 0.04, wd = o.wd ?? 1.15, h = Math.min(2.2, top - y);
    w.door(a, y, wd, h, { colour: frame, casing: frame, casingW: 0.07, glazed: 0.86, sash: frame, crown: false, fanlight: Math.max(0, top - y - h), double: o.double });
    w.block(a - wd / 2 - 0.1, a + wd / 2 + 0.1, y - 0.5, y - 0.005, -0.1, 0.35, STONE);
}

export const STONE = new Color('#8f8c86');

/** n windows evenly along [a0, a1] (or as many as fit `gap` metres apart). */
export function spread(a0: number, a1: number, gap: number): number[] {
    const n = Math.max(1, Math.round((a1 - a0) / gap)), b = (a1 - a0) / n;
    return Array.from({ length: n }, (_, i) => a0 + b * (i + 0.5));
}

/** A run of shop windows from a0 to a1: panes standing a little above the ground in front, up to `top`. */
export function shopWindows(s: Site, w: TileWall, a0: number, a1: number, top: number, frame: Color, bay = 2.2, riser = 0.45, skip: number[] = []) {
    for (const a of spread(a0, a1, bay)) {
        const b = (a1 - a0) / Math.max(1, Math.round((a1 - a0) / bay));
        if (skip.some((d) => Math.abs(d - a) < b / 2 + 0.75)) continue;
        const y = s.groundAt(w, a) + riser;
        glaze(w, a, y, b - 0.2, top - y, { frame, cols: b > 2.6 ? 2 : 1, fw: 0.06, depth: 0.1 });
    }
}

/** A chimney through a roof at (u, v): a brick shaft with a thin cap. */
export function chimney(s: Site, u: number, v: number, y0: number, y1: number, col: Color, cap: Color, hu = 0.35, hv = 0.35) {
    frameBox(s.m, s.f, u - hu, u + hu, v - hv, v + hv, y0, y1, col);
    frameBox(s.m, s.f, u - hu - 0.06, u + hu + 0.06, v - hv - 0.06, v + hv + 0.06, y1, y1 + 0.1, cap);
}

/** A ring wound so its walls face out (as footprintUV winds it), without zero-length edges. */
export function wound(r: UV[]): UV[] {
    const t = r.filter((p, i) => { const q = r[(i + 1) % r.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.05; });
    let a = 0;
    for (let i = 0; i < t.length; i++) { const p = t[i], q = t[(i + 1) % t.length]; a += p[0] * q[1] - q[0] * p[1]; }
    return a > 0 ? t.reverse() : t;
}
