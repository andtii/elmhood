import type { Color } from 'three';
import { type LocalFrame, gableRoof } from '../hand.ts';
import type { MeshBuilder } from '../mesh-builder.ts';
import { hipRoof } from './hip-roof.ts';
import { ringWalls } from './ring-walls.ts';

export type OutbuildingOptions = {
    /** wall height above the floor level y0, and the roof pitch (rise per run) */
    eave: number; pitch: number;
    wall: Color; trim: Color; roof: Color; plinth: Color;
    /** standing boards (a wooden shed) or plain render */
    boards?: boolean;
    /** hipped instead of gabled */
    hip?: boolean;
};

/**
 * A small outbuilding (shed, garage, bike store, utility house) on a near-rectangular footprint:
 * walls of boards or render with corner trims, and a gable or hip roof whose ridge runs along the
 * longer side. Returns the walls (add doors and windows, then call done() on each), the eave and
 * ridge heights, and the gable-end walls.
 */
export function outbuilding(m: MeshBuilder, f: LocalFrame, ring: [number, number][], y0: number, low: number, o: OutbuildingOptions) {
    const walls = ringWalls(m, f, ring);
    const e = y0 + o.eave;
    for (const w of walls) {
        w.plain(0, w.len, low, y0 + 0.15, o.plinth);
        if (o.boards) w.boards(0, w.len, y0 + 0.15, e, o.wall, 0.5); else w.plain(0, w.len, y0 + 0.15, e, o.wall);
        for (const a of [0, w.len - 0.12]) w.block(a, a + 0.12, y0 + 0.15, e, 0, 0.04, o.trim);
    }
    const us = ring.map((p) => p[0]), vs = ring.map((p) => p[1]);
    const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs);
    const alongU = u1 - u0 >= v1 - v0;
    const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
    const half = alongU ? (u1 - u0) / 2 : (v1 - v0) / 2, W = alongU ? (v1 - v0) / 2 : (u1 - u0) / 2;
    const ridge = e + W * o.pitch;
    const rf = f.sub(cu, cv, alongU ? 0 : Math.PI / 2);
    const roof = { u0: -half, u1: half, W, eave: e, ridge, over: 0.3, thick: 0.12, colour: o.roof, under: o.trim, fascia: o.trim };
    if (o.hip) hipRoof(m, rf, roof); else gableRoof(m, rf, { ...roof, gableOver: [0.25, 0.25] });
    // the gable ends: the walls facing along the ridge
    const ends = walls.filter((w) => Math.abs(alongU ? w.nu : w.nv) > 0.9);
    if (!o.hip) for (const w of ends) {
        if (o.boards) w.gable(0, w.len, e, w.len / 2, ridge, o.wall, 0.5);
        else m.tri(w.at(0, e, 0.002), w.at(w.len, e, 0.002), w.at(w.len / 2, ridge, 0.002), o.wall, w.n);
    }
    return { walls, e, ridge, ends, sides: walls.filter((w) => !ends.includes(w)) };
}
