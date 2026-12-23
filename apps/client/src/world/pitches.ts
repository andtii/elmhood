// The sports pitches the map has (town/play.gen.json, tools/pipeline/src/pitches.ts): goals, hoops and nets by what is played there and how
// large it is, in the buildings' mesh of the tile each stands in, and their lines in its street markings. That a pitch has them, and which
// size, is a guess; where it lies and its game are the map's. Pure.
import { footballGoal, hoopStand, tennisNet, type GenTile, type MeshBuilder, type XZ } from '@elmhood/town-kit';
import type { Clearing } from './nature/clearings.ts';
import { ASPHALT } from './ground/asphalt.ts';
import { tint, type SurfaceBuilder } from './ground/builder.ts';
import { layPoly } from './ground/layPoly.ts';
import { SURF } from './ground/surf.ts';
import { WHITE, bar } from './ground/streetPaint.ts';
import file from '../../../../town/play.gen.json' with { type: 'json' };

type Box = { id: string; s: string; on?: string; at: number[] };
type Bounds = GenTile['bounds'];
/** A thing on a pitch: its place, the way it runs (u, radians from east towards south); its open side is to -v. */
export type PitchThing = { kind: 'goal' | 'hoop' | 'net'; x: number; z: number; angle: number; w?: number; h?: number };
/** A line on it from a to b, `half` its width (m). */
export type PitchLine = { a: XZ; b: XZ; half: number };

/** From so long: a full pitch, one for seven a side (m). */
const FULL = 85, SEVEN = 45;
/** Half the length of the longest there is: on ground larger than that the pitch is an ordinary one in its middle (m). */
const LONGEST = 60;
/** A tennis court, and with the room round it. */
const COURT = { hl: 11.885, hw: 5.485, single: 4.115, serve: 6.4 }, ROOM = 17.5;

/** What stands on a pitch and what is painted on it. */
export function layPitch({ s, at }: Box): { things: PitchThing[]; lines: PitchLine[] } {
    const [x, z, angle, l, w] = at as [number, number, number, number, number], [hl, hw] = l > LONGEST ? [52.5, Math.min(w, 34)] : [l, w], c = Math.cos(angle), n = Math.sin(angle), P = (u: number, v: number): XZ => [x + u * c - v * n, z + u * n + v * c];
    const things: PitchThing[] = [], lines: PitchLine[] = [], L = 2 * hl, f = s.includes('f'), b = s.includes('b'), t = s.includes('t') && !f;
    const HALF = 0.06, line = (u0: number, v0: number, u1: number, v1: number, more = HALF) => { const k = more / Math.hypot(u1 - u0, v1 - v0), du = (u1 - u0) * k, dv = (v1 - v0) * k; lines.push({ a: P(u0 - du, v0 - dv), b: P(u1 + du, v1 + dv), half: HALF }); };
    const rect = (u0: number, v0: number, u1: number, v1: number) => { line(u0, v0, u1, v0); line(u1, v0, u1, v1); line(u1, v1, u0, v1); line(u0, v1, u0, v0); };
    const arc = (u: number, v: number, r: number, from = 0, to = 2 * Math.PI) => { const k = Math.ceil((r * (to - from)) / 1.2); for (let i = 0; i < k; i++) { const [p, q] = [from + ((to - from) * i) / k, from + ((to - from) * (i + 1)) / k]; line(u + Math.cos(p) * r, v + Math.sin(p) * r, u + Math.cos(q) * r, v + Math.sin(q) * r, 0); } };
    /** at an end (`e` -1 or 1) of the pitch, open to its middle */
    const end = (kind: PitchThing['kind'], e: number, u: number, more = {}) => { const [px, pz] = P(e * u, 0); things.push({ kind, x: px, z: pz, angle: angle - (e * Math.PI) / 2, ...more }); };
    if (f) {
        const [wide, high, r] = L >= FULL ? [7.32, 2.44, 9.15] : L >= SEVEN ? [5, 2, 6] : [3, 2, 2.5];
        rect(-hl, -hw, hl, hw); line(0, -hw, 0, hw); arc(0, 0, r);
        for (const e of [-1, 1]) {
            end('goal', e, hl, { w: wide, h: high });
            for (const [deep, across] of L >= FULL ? [[16.5, 40.32], [5.5, 18.32]] : L >= SEVEN ? [[9, Math.min(24, hw * 1.3)]] : []) { const k = Math.min(across!, 2 * hw) / 2; line(e * hl, -k, e * (hl - deep!), -k); line(e * hl, k, e * (hl - deep!), k); line(e * (hl - deep!), -k, e * (hl - deep!), k); }
        }
    }
    if (t) {
        // one beside the other, as many as there is room for
        const many = Math.max(1, Math.round((2 * hw) / ROOM));
        for (let i = 0; i < many; i++) {
            const v = (i - (many - 1) / 2) * ((2 * hw) / many), [px, pz] = P(0, v), { single, serve } = COURT;
            things.push({ kind: 'net', x: px, z: pz, angle: angle + Math.PI / 2 });
            rect(-COURT.hl, v - COURT.hw, COURT.hl, v + COURT.hw);
            for (const e of [-1, 1]) { line(-COURT.hl, v + e * single, COURT.hl, v + e * single); line(e * serve, v - single, e * serve, v + single); }
            line(-serve, v, serve, v);
        }
    }
    if (b) for (const e of L < 18 && !f ? [1] : [-1, 1]) {
        // (behind a goal, reaching in over it)
        end('hoop', e, hl + (f ? 1.5 : 0.3));
        if (f || t || L < 18) continue;
        rect(e * hl, -2.45, e * (hl - 5.8), 2.45); arc(e * (hl - 5.8), 0, 1.8);
    }
    if (b && !f && !t && L >= 18) { rect(-hl, -hw, hl, hw); line(0, -hw, 0, hw); arc(0, 0, 1.8); }
    return { things, lines };
}

const boxes = (file as unknown as { pitches: Box[] }).pitches, laid = new Map<Box, ReturnType<typeof layPitch>>();
/** The pitches that reach into a tile. */
const nearBoxes = (b: Bounds) => boxes.filter(({ at: [x, z, , hl, hw] }) => { const r = Math.hypot(hl!, hw!) + 3; return x! > b.minX - r && x! < b.maxX + r && z! > b.minZ - r && z! < b.maxZ + r; });
const near = (b: Bounds) => nearBoxes(b).map((p) => laid.get(p) ?? laid.set(p, layPitch(p)).get(p)!);
const inside = (b: Bounds, x: number, z: number) => x >= b.minX && x < b.maxX && z > b.minZ && z <= b.maxZ;

/** No scattered tree stands on a pitch. */
export const PITCH_CLEARINGS: Clearing[] = boxes.map(({ at: [x, z, a, hl, hw] }) => { const u = hl! - hw!; return { pts: [[x! - Math.cos(a!) * u, z! - Math.sin(a!) * u], [x! + Math.cos(a!) * u, z! + Math.sin(a!) * u]], r: hw! + 2 }; });

/** Draws what stands in a tile, and what is solid of it. */
export function drawPitches(bounds: Bounds, m: MeshBuilder, solid: MeshBuilder, y: (x: number, z: number) => number) {
    const b = { m, solid, y, month: 6 };
    for (const { x, z, angle, kind, w, h } of near(bounds).flatMap((p) => p.things)) if (inside(bounds, x, z)) {
        if (kind === 'goal') footballGoal(b, x, z, angle, w, h); else if (kind === 'hoop') hoopStand(b, x, z, angle); else tennisNet(b, x, z, angle);
    }
}

/** What a pitch that isn't grass is laid with: its ground, and the court in the middle of it where that has a colour of its own. */
const LAID: Record<string, { c: string; inner?: string; type: number; rough: number }> = {
    asphalt: { c: ASPHALT, type: SURF.asphalt, rough: 0.92 }, court: { c: '#a4583f', inner: '#4d7d5a', type: SURF.plain, rough: 0.9 }, clay: { c: '#b0654a', type: SURF.gravel, rough: 1 },
};
/** The ground of a pitch over the grass, under the lines, and how wide what is round its court is (m). */
const LIFT = 0.035, RIM = 1.2;

/** Lays the ground of those that aren't grass, and paints the lines, each tile its own part. */
export function paintPitches(t: Pick<GenTile, 'bounds' | 'terrain'>, surface: SurfaceBuilder, marks: SurfaceBuilder) {
    for (const p of nearBoxes(t.bounds)) {
        const look = LAID[p.on ?? ''], [x, z, a, hl, hw] = p.at as [number, number, number, number, number], c = Math.cos(a), s = Math.sin(a);
        if (!look) continue;
        const lay = (u0: number, v0: number, u1: number, v1: number, colour: string) => layPoly(surface, t.terrain[0]!, ([[u0, v0], [u1, v0], [u1, v1], [u0, v1]] as const).map(([i, j]) => [x + i * c - j * s, 0, z + i * s + j * c]), LIFT, tint(colour), look.type, look.rough);
        if (!look.inner) { lay(-hl, -hw, hl, hw, look.c); continue; }
        // (beside each other, not one over the other: they would flicker from afar)
        const u = hl - RIM, v = hw - RIM;
        lay(-u, -v, u, v, look.inner);
        for (const e of [-1, 1]) { lay(-hl, Math.min(e * v, e * hw), hl, Math.max(e * v, e * hw), look.c); lay(Math.min(e * u, e * hl), -v, Math.max(e * u, e * hl), v, look.c); }
    }
    for (const { a, b, half } of near(t.bounds).flatMap((p) => p.lines)) {
        const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2)), on = (i: number): XZ => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n];
        for (let i = 0; i < n; i++) { const [mx, mz] = on(i + 0.5); if (inside(t.bounds, mx, mz)) bar(marks, t.terrain[0]!, on(i), on(i + 1), half, WHITE); }
    }
}
