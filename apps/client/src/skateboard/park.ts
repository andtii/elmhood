// A skatepark as its tile describes it (town/tiles/<id>/skate.ts), and the shapes of its pieces:
// where a quarterpipe's curve is at a point, what is a rail one can grind, where the rack's boards
// stand. Pure, tested. All in world metres; a piece's `yaw` is in the player's sense: it faces
// (-sin yaw, -cos yaw).
import { bikeHomeX, bikeHomeZ, bikeId } from '@elmhood/protocol';
import type { BoardKind } from './kinds.ts';

/** A quarterpipe: `x, z` the middle of its foot (where the curve starts), facing out over the park.
 *  `w` wide, `h` high, the curve's radius `r` (≥ h), a deck `deck` m deep behind its coping. */
export type Quarter = { x: number; z: number; yaw: number; w: number; h: number; r: number; deck?: number };
/** A funbox: a flat top `w` × `d`, `h` high, with banks `bank` m long on its four sides. */
export type Funbox = { x: number; z: number; yaw: number; w: number; d: number; h: number; bank: number };
/** A kicker: a wedge `w` wide and `len` long, rising to `h` at its lip, facing the way one rides off it. */
export type Kicker = { x: number; z: number; yaw: number; w: number; len: number; h: number };
/** A rail or a ledge: its top from a to b ([x, z, height above the park's floor]). */
export type Rail = { kind: 'rail' | 'ledge'; a: [number, number, number]; b: [number, number, number] };
/** Where the boards are lent: `x, z` the rack's middle, boards along its local x; `kinds`: what stands
 *  in it, place by place (RACK when it doesn't say). */
export type Rack = { x: number; z: number; yaw: number; kinds?: readonly BoardKind[] };
export type Lamp = [number, number];

export type Park = {
    id: string;
    name: string;
    /** the concrete slab: a ring of [x, z] */
    slab: [number, number][];
    /** no 🛹 mark of its own on the map: its place has one (a game's place) */
    mark?: false;
    /** what the slab is: concrete (the default) or packed dirt */
    surface?: 'concrete' | 'dirt';
    /** its top above sea level is the highest ground under it plus this (m) */
    lift?: number;
    quarters: Quarter[];
    funboxes: Funbox[];
    kickers: Kicker[];
    rails: Rail[];
    rack: Rack;
    lamps: Lamp[];
};

/** Which way a yaw faces, and its right hand. */
export const ahead = (yaw: number) => ({ x: -Math.sin(yaw), z: -Math.cos(yaw) });
export const right = (yaw: number) => ({ x: Math.cos(yaw), z: -Math.sin(yaw) });

// ---------- the quarterpipe's curve ----------

/** How deep (m) a quarter reaches from its foot to its coping. */
export const quarterDepth = (q: Quarter) => Math.sqrt(q.r * q.r - (q.r - q.h) * (q.r - q.h));
/** The curve's angle at its coping (rad from flat). */
export const quarterTop = (q: Quarter) => Math.asin(quarterDepth(q) / q.r);
/** Along the curve from its foot to its coping (m). */
export const quarterArc = (q: Quarter) => q.r * quarterTop(q);

/** A point in a quarter's frame: `u` m in from its foot (towards the coping), `v` m to the right. */
export function quarterLocal(q: Quarter, x: number, z: number): { u: number; v: number } {
    const f = ahead(q.yaw), r = right(q.yaw), dx = x - q.x, dz = z - q.z;
    return { u: -(dx * f.x + dz * f.z), v: dx * r.x + dz * r.z };
}
/** ...and back: the world (x, z) of (u, v). */
export function quarterWorld(q: Quarter, u: number, v: number): { x: number; z: number } {
    const f = ahead(q.yaw), r = right(q.yaw);
    return { x: q.x - f.x * u + r.x * v, z: q.z - f.z * u + r.z * v };
}
/** The curve's height above the park at `u` in from its foot (the deck's behind it). */
export function quarterHeight(q: Quarter, u: number): number {
    if (u <= 0) return 0;
    const d = quarterDepth(q);
    if (u >= d) return q.h;
    return q.r - Math.sqrt(q.r * q.r - u * u);
}
/** A place `s` m along the curve from its foot: in from the foot (u), up (y), its angle. */
export function onCurve(q: Quarter, s: number): { u: number; y: number; angle: number } {
    const a = Math.max(0, Math.min(quarterTop(q), s / q.r));
    return { u: q.r * Math.sin(a), y: q.r * (1 - Math.cos(a)), angle: a };
}

// ---------- rails ----------

/** A stretch one can grind: from a to b (world x, z and the top's height above sea level). */
export type Grindable = { ax: number; az: number; ay: number; bx: number; bz: number; by: number; spot?: string; ledge: boolean };

/** The nearest point of a grindable to (x, z): how far along (0..1), the distance across, the top's height there. */
export function alongRail(g: Grindable, x: number, z: number): { t: number; d: number; y: number } {
    const dx = g.bx - g.ax, dz = g.bz - g.az, l2 = dx * dx + dz * dz || 1e-9;
    const t = Math.max(0, Math.min(1, ((x - g.ax) * dx + (z - g.az) * dz) / l2));
    const px = g.ax + dx * t, pz = g.az + dz * t;
    return { t, d: Math.hypot(x - px, z - pz), y: g.ay + (g.by - g.ay) * t };
}
export const railLength = (g: Grindable) => Math.hypot(g.bx - g.ax, g.bz - g.az);

/** The park's rails and ledges as grindables, `floor` the slab's top. */
export function parkRails(p: Park, floor: number): Grindable[] {
    return p.rails.map((r) => ({ ax: r.a[0], az: r.a[1], ay: floor + r.a[2], bx: r.b[0], bz: r.b[1], by: floor + r.b[2], ledge: r.kind === 'ledge' }));
}

/** The funboxes' and quarters' copings are ledges too: a funbox's top edges, a quarter's lip. */
export function edgeRails(p: Park, floor: number): Grindable[] {
    const out: Grindable[] = [];
    for (const q of p.quarters) {
        const d = quarterDepth(q), a = quarterWorld(q, d, -q.w / 2), b = quarterWorld(q, d, q.w / 2);
        out.push({ ax: a.x, az: a.z, ay: floor + q.h, bx: b.x, bz: b.z, by: floor + q.h, ledge: true });
    }
    for (const f of p.funboxes) {
        const fw = ahead(f.yaw), rt = right(f.yaw), y = floor + f.h;
        const c = (s: number, t: number) => ({ x: f.x + rt.x * s * f.w / 2 + fw.x * t * f.d / 2, z: f.z + rt.z * s * f.w / 2 + fw.z * t * f.d / 2 });
        for (const [s0, t0, s1, t1] of [[-1, -1, -1, 1], [1, -1, 1, 1]]) {
            const a = c(s0, t0), b = c(s1, t1);
            out.push({ ax: a.x, az: a.z, ay: y, bx: b.x, bz: b.z, by: y, ledge: true });
        }
    }
    return out;
}

// ---------- the rack ----------

/** The rack's places: which board stands in each, along its local x. */
export const RACK: readonly BoardKind[] = ['skate', 'skate', 'skate', 'skate', 'skate', 'skate', 'long', 'long', 'long', 'kick', 'kick', 'kick'];
const GAP: Record<BoardKind, number> = { skate: 0.32, long: 0.36, kick: 0.5, bmx: 0.75 };

export type Place = { design: number; id: number; kind: BoardKind; x: number; z: number; yaw: number };

/** Where each board of a rack stands: its id (protocol bikes.ts: the place's), to the decimetre. */
export function rackPlaces(r: Rack): Place[] {
    const kinds = r.kinds ?? RACK, w = kinds.reduce((s, k) => s + GAP[k], 0), rt = right(r.yaw);
    let along = -w / 2;
    return kinds.map((kind, i) => {
        along += GAP[kind] / 2;
        const id = bikeId(r.x + rt.x * along, r.z + rt.z * along);
        along += GAP[kind] / 2;
        return { id, kind, design: i % 3, x: bikeHomeX(id), z: bikeHomeZ(id), yaw: r.yaw };
    });
}
