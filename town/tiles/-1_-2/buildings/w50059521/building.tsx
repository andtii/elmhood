// Gamla lokstallarna, the old railway roundhouse west of the tracks (OSM w50059521), as an arcade
// bar: fifteen brick engine stalls round the turntable (ring.ts), their walls straight chords
// between pillars on the mapped outline. Tall plank doors with glazed tops on the yard side (the
// middle three stand open: the way in), two windows in each stall's back wall, a roof falling
// from the doors to the back with a skylight over every stall, steel trusses on the stall lines
// with neon tubes under them. Inside: the stalls are open to each other, rails still in the floor,
// the inspection pits glazed over and lit, a stage, a lounge, the round bar Vändskivan, the old
// engine at the south end (layout.ts). The machines and the wall screens are the arcade layer's
// (../../arcade.ts). This file draws the building and exports its collider, hollow inside.
import { component } from 'sigx';
import {
    AdditiveBlending, BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, SRGBColorSpace, type Material,
} from 'three';
import { createBuildingMaterial, MeshBuilder, type FacadeVertex, type GenBuilding, type V3 } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { CENTRE, DOOR_H, DOOR_W, H_IN, H_OUT, OPEN, ring, stallFrame, STALLS, WALL_T, type XZ } from './ring.ts';
import { BAR, layout, STAGE, ZONES, type Piece } from './layout.ts';
import { annulus, beam, box, drum, framed, rod } from './kit.ts';

const C = {
    brick: new Color('#8a3b2a'),
    brickIn: new Color('#94473a'),
    band: new Color('#b0624a'),
    plinth: new Color('#6f6a64'),
    roof: new Color('#2f3236'),
    ceiling: new Color('#5b4636'),
    floor: new Color('#3e3e44'),
    rail: new Color('#9a9aa0'),
    steel: new Color('#24262c'),
    door: new Color('#6e3a26'),
    frame: new Color('#2a2a2a'),
    sill: new Color('#8a8781'),
    pit: new Color('#0d0b14'),
    wood: new Color('#3a2a22'),
    black: new Color('#141418'),
    chrome: new Color('#b8bcc4'),
    red: new Color('#9a2420'),
    green: new Color('#1e3b2c'),
    deck: new Color('#4a4038'),
    concrete: new Color('#8a8781'),
};
const BLACK = new Color(0, 0, 0);
const neonCol = (hex: string) => new Color(hex);

const BRICK = 14, BOARDS = 9, GLASS = 10;

type Hole = [number, number, number, number];   // a0, a1, y0, y1 (absolute y)

const sub = (p: XZ, q: XZ): XZ => [p[0] - q[0], p[1] - q[1]];
const add = (p: XZ, q: XZ, k = 1): XZ => [p[0] + q[0] * k, p[1] + q[1] * k];
const unit = (v: XZ): XZ => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
const mid = (p: XZ, q: XZ): XZ => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];

/** The unit normal of chord p→q pointing towards (toward = true) or away from the turntable. */
function chordNormal(p: XZ, q: XZ, toward: boolean): XZ {
    const d = unit(sub(q, p));
    let n: XZ = [-d[1], d[0]];
    const m = mid(p, q), c = sub(CENTRE, m);
    if ((n[0] * c[0] + n[1] * c[1] > 0) !== toward) n = [-n[0], -n[1]];
    return n;
}

/**
 * A wall surface on the line p→q (shifted `off` along n), facing n, from yb up to a top going
 * from ytp to ytq, with holes cut out. Brick (or boards) from the building material when `style`.
 */
function face(m: MeshBuilder, p: XZ, q: XZ, n: XZ, off: number, yb: number, ytp: number, ytq: number, holes: Hole[], col: Color, y0: number, style = BRICK, seed = 0.4) {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]), d = unit(sub(q, p));
    const o = add(p, n, off);
    const at = (a: number, y: number): V3 => [o[0] + d[0] * a, y, o[1] + d[1] * a];
    const top = (a: number) => ytp + ((ytq - ytp) * a) / L;
    const wallTop = Math.max(ytp, ytq) - y0;
    const fv = (a: number, y: number): FacadeVertex | undefined => (style ? [a, y - y0, L, -1, style, 3, wallTop, seed] : undefined);
    const nn: V3 = [n[0], 0, n[1]];
    const xs = [0, L, ...holes.flatMap((h) => [h[0], h[1]])].filter((x) => x >= 0 && x <= L).sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i++) {
        const x0 = xs[i]!, x1 = xs[i + 1]!;
        if (x1 - x0 < 1e-4) continue;
        const xm = (x0 + x1) / 2;
        const cut = holes.filter((h) => h[0] <= xm && h[1] >= xm).sort((a, b) => a[2] - b[2]);
        let y = yb;
        const piece = (ya: number, yb0: number, yb1: number) => {
            if (yb0 - ya < 1e-4 && yb1 - ya < 1e-4) return;
            m.quad(at(x0, ya), at(x1, ya), at(x1, yb1), at(x0, yb0), col, nn, fv(x0, ya), fv(x1, ya), fv(x1, yb1), fv(x0, yb0));
        };
        for (const h of cut) { if (h[2] > y) piece(y, h[2], h[2]); y = Math.max(y, h[3]); }
        const t0 = top(x0), t1 = top(x1);
        if (t0 > y || t1 > y) piece(y, Math.max(t0, y), Math.max(t1, y));
    }
}

/** A flat rectangle on line p→q (shifted `off` along n), facing n: a0..a1 along, y0..y1. */
function rect(m: MeshBuilder, p: XZ, q: XZ, n: XZ, off: number, a0: number, a1: number, y0: number, y1: number, col: Color, fv?: (u: number, v: number) => FacadeVertex) {
    const d = unit(sub(q, p)), o = add(p, n, off);
    const at = (a: number, y: number): V3 => [o[0] + d[0] * a, y, o[1] + d[1] * a];
    m.quad(at(a0, y0), at(a1, y0), at(a1, y1), at(a0, y1), col, [n[0], 0, n[1]], fv?.(0, 0), fv?.(1, 0), fv?.(1, 1), fv?.(0, 1));
}

/** A block standing out of the wall line p→q: a0..a1 along, y0..y1, from `o0` to `o1` along n. */
function slab(m: MeshBuilder, p: XZ, q: XZ, n: XZ, a0: number, a1: number, y0: number, y1: number, o0: number, o1: number, col: Color) {
    const d = unit(sub(q, p));
    const at = (a: number, y: number, o: number): V3 => [p[0] + d[0] * a + n[0] * o, y, p[1] + d[1] * a + n[1] * o];
    const N: V3 = [n[0], 0, n[1]], D: V3 = [d[0], 0, d[1]];
    m.quad(at(a0, y0, o1), at(a1, y0, o1), at(a1, y1, o1), at(a0, y1, o1), col, N);
    m.quad(at(a0, y1, o0), at(a1, y1, o0), at(a1, y1, o1), at(a0, y1, o1), col, [0, 1, 0]);
    m.quad(at(a0, y0, o0), at(a1, y0, o0), at(a1, y0, o1), at(a0, y0, o1), col, [0, -1, 0]);
    m.quad(at(a0, y0, o0), at(a0, y1, o0), at(a0, y1, o1), at(a0, y0, o1), col, [-D[0], 0, -D[2]]);
    m.quad(at(a1, y0, o0), at(a1, y1, o0), at(a1, y1, o1), at(a1, y0, o1), col, D);
}

/** The sides and head of an opening a0..a1, y0..y1 through a wall from the face on p→q (offset 0) back `depth` against n. */
function reveal(m: MeshBuilder, p: XZ, q: XZ, n: XZ, a0: number, a1: number, y0: number, y1: number, depth: number, col: Color, sill = true) {
    const d = unit(sub(q, p));
    const at = (a: number, y: number, o: number): V3 => [p[0] + d[0] * a + n[0] * o, y, p[1] + d[1] * a + n[1] * o];
    m.quad(at(a0, y0, 0), at(a0, y1, 0), at(a0, y1, -depth), at(a0, y0, -depth), col, [d[0], 0, d[1]]);
    m.quad(at(a1, y0, 0), at(a1, y1, 0), at(a1, y1, -depth), at(a1, y0, -depth), col, [-d[0], 0, -d[1]]);
    m.quad(at(a0, y1, 0), at(a1, y1, 0), at(a1, y1, -depth), at(a0, y1, -depth), col, [0, -1, 0]);
    if (sill) m.quad(at(a0, y0, 0), at(a1, y0, 0), at(a1, y0, -depth), at(a0, y0, -depth), col, [0, 1, 0]);
}

/** Neon text, all of the building's in one canvas: each line a row. */
function signSheet(lines: { text: string; colour: string }[]) {
    const W = 1024, RH = 128;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = RH * lines.length;
    const g = cv.getContext('2d')!;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((l, i) => {
        const y = i * RH + RH / 2;
        g.font = `600 92px "Trebuchet MS", "Arial Rounded MT Bold", Verdana, sans-serif`;
        const w = Math.min(W - 60, g.measureText(l.text).width);
        // the tube: a soft glow of the colour, a white-hot core
        g.shadowColor = l.colour; g.shadowBlur = 26;
        g.strokeStyle = l.colour; g.lineWidth = 10; g.lineJoin = 'round';
        g.strokeText(l.text, W / 2, y, w);
        g.shadowBlur = 8;
        g.strokeText(l.text, W / 2, y, w);
        g.shadowBlur = 0;
        g.strokeStyle = '#fff6fb'; g.lineWidth = 3;
        g.strokeText(l.text, W / 2, y, w);
    });
    const tex = new CanvasTexture(cv);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 4;
    return { tex, rows: lines.length };
}

export default component<BuildingDetailProps>((ctx) => {
    const g = ctx.props.gen, heightAt = ctx.props.heightAt;
    const r = ring(g), y0 = r.y0, yg = r.ground - 0.6;
    const m = new MeshBuilder();       // the building material: brick, wood, glass, steel
    const neon = new MeshBuilder();    // unlit tubes and lights
    const halo = new MeshBuilder();    // the tubes' glow, added
    const glass = new MeshBuilder();   // the skylights
    const signs = new MeshBuilder();   // neon text (uv in facadeA's place: see below)
    const signQuads: { a: V3; b: V3; c: V3; d: V3; row: number }[] = [];

    const tube = (a: V3, b: V3, col: Color, t = 0.035) => {
        rod(neon, a, b, t, col, 6, false);
        // the glow: two ribbons crossing along the tube
        const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1, nx = -dz / L * 0.13, nz = dx / L * 0.13, h = 0.13;
        const dim = col.clone().multiplyScalar(0.55);
        halo.quad([a[0], a[1] - h, a[2]], [b[0], b[1] - h, b[2]], [b[0], b[1] + h, b[2]], [a[0], a[1] + h, a[2]], dim);
        halo.quad([a[0] - nx, a[1], a[2] - nz], [b[0] - nx, b[1], b[2] - nz], [b[0] + nx, b[1], b[2] + nz], [a[0] + nx, a[1], a[2] + nz], dim);
    };

    const zoneRows = [...new Set(ZONES.map((z) => z.name))];
    const lines = [
        { text: 'LOKSTALLARNA', colour: '#ff3ea5' },
        { text: 'SPEL & BAR', colour: '#2de2e6' },
        { text: 'ÖPPET', colour: '#ffc845' },
        ...zoneRows.map((t) => ({ text: t, colour: ZONES.find((z) => z.name === t)!.colour })),
    ];
    const rowOf = (t: string) => lines.findIndex((l) => l.text === t);
    /** A sign on a plane: centre c, unit `right` along it, facing n, w × h. Both sides when `two`. */
    const sign = (c: V3, right: XZ, w: number, h: number, row: number, two = false) => {
        const P = (u: number, v: number): V3 => [c[0] + right[0] * u, c[1] + v, c[2] + right[1] * u];
        signQuads.push({ a: P(-w / 2, -h / 2), b: P(w / 2, -h / 2), c: P(w / 2, h / 2), d: P(-w / 2, h / 2), row });
        if (two) signQuads.push({ a: P(w / 2, -h / 2), b: P(-w / 2, -h / 2), c: P(-w / 2, h / 2), d: P(w / 2, h / 2), row });
    };

    const extend = (p: XZ, q: XZ, e: number): [XZ, XZ] => { const d = unit(sub(q, p)); return [add(p, d, -e), add(q, d, e)]; };
    const da = Math.abs(r.ang[1]! - r.ang[0]!), eIn = WALL_T * Math.tan(da / 2);
    const roofT = 0.32, eave = 0.55;
    /** The roof's underside over stall k at s across (0..1) and t from the door wall's face (0) to the back wall's (1). */
    const roofAt = (k: number, s: number, t: number): V3 => {
        const i = add(r.inner[k]!, sub(r.inner[k + 1]!, r.inner[k]!), s), o = add(r.outer[k]!, sub(r.outer[k + 1]!, r.outer[k]!), s);
        const p = add(i, sub(o, i), t);
        return [p[0], y0 + H_IN + (H_OUT - H_IN) * t, p[1]];
    };

    for (let k = 0; k < STALLS; k++) {
        const I0 = r.inner[k]!, I1 = r.inner[k + 1]!, O0 = r.outer[k]!, O1 = r.outer[k + 1]!;
        const f = stallFrame(r, k), open = OPEN.includes(k);
        // ── the door wall: yard face, inside face, the door
        const nIn = chordNormal(I0, I1, true), Lin = Math.hypot(I1[0] - I0[0], I1[1] - I0[1]);
        const d0 = Lin / 2 - DOOR_W / 2, d1 = Lin / 2 + DOOR_W / 2, dTop = y0 + DOOR_H;
        face(m, I0, I1, nIn, 0, yg, y0 + H_IN, y0 + H_IN, [[d0, d1, y0, dTop]], C.brick, y0);
        const [J0, J1] = extend(add(I0, nIn, -WALL_T), add(I1, nIn, -WALL_T), eIn);
        const Lj = Lin + 2 * eIn;
        face(m, J0, J1, [-nIn[0], -nIn[1]], 0, y0, y0 + H_IN, y0 + H_IN, [[Lj / 2 - DOOR_W / 2, Lj / 2 + DOOR_W / 2, y0, dTop]], C.brickIn, y0);
        reveal(m, I0, I1, nIn, d0, d1, y0, dTop, WALL_T, C.band);
        // the plinth under the doorway, down to the yard
        slab(m, I0, I1, nIn, 0, Lin, yg, y0 - 0.02, 0, 0.12, C.plinth);
        // pilasters at the pillars, a band under the eaves, a brick arch over the door
        slab(m, I0, I1, nIn, -0.05, 0.42, yg, y0 + H_IN, 0, 0.2, C.brick);
        slab(m, I0, I1, nIn, Lin - 0.42, Lin + 0.05, yg, y0 + H_IN, 0, 0.2, C.brick);
        slab(m, I0, I1, nIn, 0.42, Lin - 0.42, y0 + H_IN - 0.6, y0 + H_IN - 0.35, 0, 0.12, C.band);
        slab(m, I0, I1, nIn, d0 - 0.35, d1 + 0.35, dTop, dTop + 0.45, 0, 0.08, C.band);
        if (!open) {
            // two plank leaves, glazed above
            const o = -0.28;
            const boards = (u: number, v: number): FacadeVertex => [d0 + u * DOOR_W, v * DOOR_H, Lin, -1, BOARDS, 3, DOOR_H, 0.3 + k * 0.01];
            rect(m, I0, I1, nIn, o, d0, d1, y0, y0 + DOOR_H * 0.55, C.door, boards);
            for (const [a, b] of [[d0, Lin / 2], [Lin / 2, d1]] as const) {
                for (let c = 0; c < 2; c++) for (let row = 0; row < 3; row++) {
                    const pa = a + 0.15 + c * ((b - a - 0.3) / 2) + 0.04, pb = a + 0.15 + (c + 1) * ((b - a - 0.3) / 2) - 0.04;
                    const ya = y0 + DOOR_H * 0.58 + row * (DOOR_H * 0.38 / 3) + 0.04, yb2 = y0 + DOOR_H * 0.58 + (row + 1) * (DOOR_H * 0.38 / 3) - 0.04;
                    rect(m, I0, I1, nIn, o - 0.02, pa, pb, ya, yb2, BLACK, (u, v) => [u, v, 0, 0, GLASS, 0, 0, 0.21 + k * 0.05 + row * 0.13 + c * 0.07]);
                }
                rect(m, I0, I1, nIn, o + 0.005, a, b, y0 + DOOR_H * 0.55, y0 + DOOR_H, C.door);
            }
            slab(m, I0, I1, nIn, Lin / 2 - 0.04, Lin / 2 + 0.04, y0, dTop, o, o + 0.04, C.frame);
            // inside: the backs of the leaves, the glass dark
            rect(m, I0, I1, [-nIn[0], -nIn[1]], 0.36, Lin - d1, Lin - d0, y0, dTop, C.door);
            rect(m, I0, I1, [-nIn[0], -nIn[1]], 0.37, Lin - d1 + 0.2, Lin - d0 - 0.2, y0 + DOOR_H * 0.58, y0 + DOOR_H * 0.96, new Color('#1d2a3a'));
        } else {
            // the leaves swung right open, out into the yard; a neon frame round the doorway
            for (const [a, s] of [[d0, -1], [d1, 1]] as const) {
                const p = add(add(I0, unit(sub(I1, I0)), a), nIn, 0.05);
                const q = add(p, nIn, DOOR_W / 2 - 0.05);
                const side: XZ = [unit(sub(I1, I0))[0] * s, unit(sub(I1, I0))[1] * s];
                face(m, add(p, side, 0.06), add(q, side, 0.06), side, 0, y0, dTop, dTop, [], C.door, y0, BOARDS, 0.33);
                face(m, q, p, [-side[0], -side[1]], 0, y0, dTop, dTop, [], C.door, y0, BOARDS, 0.37);
            }
            const col = neonCol(k === 7 ? '#ff3ea5' : '#2de2e6');
            const P = (a: number, y: number): V3 => { const p = add(add(I0, unit(sub(I1, I0)), a), nIn, 0.14); return [p[0], y, p[1]]; };
            tube(P(d0 - 0.12, y0 + 0.1), P(d0 - 0.12, dTop + 0.12), col);
            tube(P(d1 + 0.12, y0 + 0.1), P(d1 + 0.12, dTop + 0.12), col);
            tube(P(d0 - 0.12, dTop + 0.12), P(d1 + 0.12, dTop + 0.12), col);
            // a concrete apron down to the yard, rails across it
            const out = 2.6, a0 = add(add(I0, unit(sub(I1, I0)), d0 - 0.3), nIn, 0.12), a1 = add(add(I0, unit(sub(I1, I0)), d1 + 0.3), nIn, 0.12);
            const b0 = add(a0, nIn, out), b1 = add(a1, nIn, out);
            const h0 = heightAt(b0[0], b0[1]) + 0.03, h1 = heightAt(b1[0], b1[1]) + 0.03;
            m.quad([a0[0], y0, a0[1]], [a1[0], y0, a1[1]], [b1[0], h1, b1[1]], [b0[0], h0, b0[1]], C.concrete, [0, 1, 0]);
            // its signs: the name over the middle door, SPEL & BAR and ÖPPET over the others
            const c = add(mid(I0, I1), nIn, 0.24), right: XZ = unit(sub(I0, I1));
            if (k === 7) sign([c[0], y0 + 6.05, c[1]], right, 5.6, 0.7, rowOf('LOKSTALLARNA'));
            else sign([c[0], y0 + 6.05, c[1]], right, 4.6, 0.58, rowOf(k === 6 ? 'ÖPPET' : 'SPEL & BAR'));
        }

        // ── the back wall: outside face, inside face, two windows
        const nOut = chordNormal(O0, O1, false), Lo = Math.hypot(O1[0] - O0[0], O1[1] - O0[1]);
        const [Q0, Q1] = extend(add(O0, nOut, -WALL_T), add(O1, nOut, -WALL_T), -eIn);
        const Lq = Lo - 2 * eIn;
        const wins = [0.24, 0.76].map((s) => [s * Lo - 0.75, s * Lo + 0.75, y0 + 1.5, y0 + 4.1] as Hole);
        const winsIn = wins.map((h) => [h[0] - eIn, h[1] - eIn, h[2], h[3]] as Hole);
        face(m, O0, O1, nOut, 0, yg, y0 + H_OUT, y0 + H_OUT, wins, C.brick, y0);
        face(m, Q0, Q1, [-nOut[0], -nOut[1]], 0, y0, y0 + H_OUT, y0 + H_OUT, winsIn.map((h) => [Lq - h[1], Lq - h[0], h[2], h[3]] as Hole), C.brickIn, y0);
        slab(m, O0, O1, nOut, 0, Lo, y0 + H_OUT - 0.5, y0 + H_OUT - 0.28, 0, 0.1, C.band);
        for (const h of wins) {
            reveal(m, O0, O1, nOut, h[0], h[1], h[2], h[3], WALL_T, C.band);
            rect(m, O0, O1, nOut, -0.18, h[0], h[1], h[2], h[3], BLACK, (u, v) => [u, v, 0, 0, GLASS, 0, 0, 0.6 + k * 0.03 + h[0] * 0.01]);
            for (const u of [1 / 3, 2 / 3]) slab(m, O0, O1, nOut, h[0] + (h[1] - h[0]) * u - 0.025, h[0] + (h[1] - h[0]) * u + 0.025, h[2], h[3], -0.17, -0.14, C.frame);
            slab(m, O0, O1, nOut, h[0] - 0.08, h[1] + 0.08, h[2] - 0.12, h[2], -0.05, 0.1, C.sill);
            slab(m, O0, O1, nOut, h[0] - 0.25, h[1] + 0.25, h[3], h[3] + 0.35, 0, 0.06, C.band);
            // inside, the glass dark against the room (night) or bright (day): a plain blue-grey
            rect(m, O0, O1, [-nOut[0], -nOut[1]], 0.3, Lo - h[1], Lo - h[0], h[2], h[3], new Color('#3a4a5a'));
        }
        // the darts' boards on stall 13's back wall
        if (k === 13) for (const u of [-1.7, 0, 1.7]) {
            const p = add(add(Q0, unit(sub(Q1, Q0)), Lq / 2 + u), nOut, -0.03), y = y0 + 1.73;
            rod(m, [p[0], y, p[1]], [p[0] - nOut[0] * 0.04, y, p[1] - nOut[1] * 0.04], 0.23, C.black, 18);
            rod(m, [p[0] - nOut[0] * 0.02, y, p[1] - nOut[1] * 0.02], [p[0] - nOut[0] * 0.05, y, p[1] - nOut[1] * 0.05], 0.17, new Color('#c9b48a'), 18);
            rod(neon, [p[0] - nOut[0] * 0.05, y, p[1] - nOut[1] * 0.05], [p[0] - nOut[0] * 0.06, y, p[1] - nOut[1] * 0.06], 0.02, neonCol('#ff3ea5'), 8);
        }

        // ── the floor, rails to the door, the pits glazed over
        const fl = (s: number, t: number): V3 => { const p = add(add(I0, sub(I1, I0), s), sub(add(O0, sub(O1, O0), s), add(I0, sub(I1, I0), s)), t); return [p[0], y0, p[1]]; };
        m.quad(fl(0, 0.01), fl(1, 0.01), fl(1, 1), fl(0, 1), C.floor, [0, 1, 0]);
        // the doorway's floor runs out to the face of the wall
        const railTo = k === 0 ? STAGE.d0 - 0.5 : k === 14 ? f.depth - 2 : f.depth * 0.62;
        for (const s of [-0.7175, 0.7175]) {
            const a = f.at(0.05, s), b = f.at(railTo, s);
            box(m, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, unit(sub(b, a)), 0.07, Math.hypot(b[0] - a[0], b[1] - a[1]), y0, y0 + (k === 14 ? 0.15 : 0.012), C.rail);
        }
        if (k === 4 || k === 5) {
            const P = (d: number, w: number): V3 => { const p = f.at(d, w); return [p[0], y0 + 0.006, p[1]]; };
            m.quad(P(3.5, -0.62), P(3.5, 0.62), P(17.5, 0.62), P(17.5, -0.62), C.pit, [0, 1, 0]);
            const v = neonCol('#9b7bff');
            const e = (a: V3, b: V3) => rod(neon, a, b, 0.02, v, 5, false);
            e(P(3.5, -0.62), P(17.5, -0.62)); e(P(3.5, 0.62), P(17.5, 0.62)); e(P(3.5, -0.62), P(3.5, 0.62)); e(P(17.5, -0.62), P(17.5, 0.62));
            for (let d = 5; d < 17.5; d += 2.5) e(P(d, -0.45), P(d, 0.45));
        }

        // ── the roof: underside boards, top, eaves, a skylight
        const ts = [-eave / f.depth, 0.38, 0.56, 1 + eave / f.depth], ss = [0, 0.18, 0.82, 1];
        const up = (v: V3, h = roofT): V3 => [v[0], v[1] + h, v[2]];
        for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
            if (i === 1 && j === 1) continue;   // the skylight
            const a = roofAt(k, ss[j]!, ts[i]!), b = roofAt(k, ss[j + 1]!, ts[i]!), c = roofAt(k, ss[j + 1]!, ts[i + 1]!), d = roofAt(k, ss[j]!, ts[i + 1]!);
            m.quad(a, b, c, d, C.ceiling, [0, -1, 0]);
            m.quad(up(a), up(b), up(c), up(d), C.roof, [0, 1, 0]);
        }
        {
            const a = roofAt(k, ss[1]!, ts[1]!), b = roofAt(k, ss[2]!, ts[1]!), c = roofAt(k, ss[2]!, ts[2]!), d = roofAt(k, ss[1]!, ts[2]!);
            const curb = 0.16;
            for (const [p, q] of [[a, b], [b, c], [c, d], [d, a]] as const) {
                const n: V3 = [(p[0] + q[0]) / 2 - (a[0] + c[0]) / 2, 0, (p[2] + q[2]) / 2 - (a[2] + c[2]) / 2];
                m.quad(p, q, up(q, roofT + curb), up(p, roofT + curb), C.steel, [-n[0], 0, -n[2]]);
                m.quad(up(p, roofT), up(q, roofT), up(q, roofT + curb), up(p, roofT + curb), C.roof, n);
            }
            glass.quad(up(a, roofT + curb), up(b, roofT + curb), up(c, roofT + curb), up(d, roofT + curb), new Color('#cfe3ee'), [0, 1, 0]);
            for (const s of [0.25, 0.5, 0.75]) { const p = roofAt(k, ss[1]! + (ss[2]! - ss[1]!) * s, ts[1]!), q = roofAt(k, ss[1]! + (ss[2]! - ss[1]!) * s, ts[2]!); beam(m, [p[0], p[2]], [q[0], q[2]], p[1] + roofT + curb, q[1] + roofT + curb, 0.05, 0.05, C.steel); }
        }
        // the eaves' fascia, door side and back
        for (const t of [ts[0]!, ts[3]!]) {
            const a = roofAt(k, 0, t), b = roofAt(k, 1, t);
            const n: V3 = t < 0.5 ? [nIn[0], 0, nIn[1]] : [nOut[0], 0, nOut[1]];
            m.quad(a, b, up(b), up(a), C.roof, n);
        }

        // ── the zone's name, hung under the roof facing the door
        const zone = ZONES[k]!;
        const sd = k === 7 ? 6.2 : Math.min(f.depth * 0.42, 9), sp = f.at(sd, 0);
        const yS = y0 + H_IN + (H_OUT - H_IN) * (sd / f.depth) - 1.25;
        sign([sp[0], yS, sp[1]], [-f.across[0], -f.across[1]], zone.name.length > 8 ? 4.2 : 3.2, 0.55, rowOf(zone.name), true);
        for (const s of [-1, 1]) { const p = f.at(sd, s * 1.3); m.quad([p[0] - 0.01, yS + 0.3, p[1]], [p[0] + 0.01, yS + 0.3, p[1]], [p[0] + 0.01, yS + 1.6, p[1]], [p[0] - 0.01, yS + 1.6, p[1]], C.steel); }
    }

    // ── the end walls (north and south), trapezoids under the falling roof
    for (const k of [0, STALLS]) {
        const I = r.inner[k]!, O = r.outer[k]!, f = stallFrame(r, k === 0 ? 0 : STALLS - 1);
        const inside = f.at(f.depth / 2, 0);
        const dI = unit(sub(O, I));
        let n: XZ = [-dI[1], dI[0]];
        if ((inside[0] - I[0]) * n[0] + (inside[1] - I[1]) * n[1] > 0) n = [-n[0], -n[1]];
        const L = Math.hypot(O[0] - I[0], O[1] - I[1]);
        const wins: Hole[] = [[L * 0.35 - 0.7, L * 0.35 + 0.7, y0 + 1.5, y0 + 4.0], [L * 0.65 - 0.7, L * 0.65 + 0.7, y0 + 1.5, y0 + 3.7]];
        face(m, I, O, n, 0, yg, y0 + H_IN, y0 + H_OUT, wins, C.brick, y0);
        const Ii = add(I, n, -WALL_T), Oi = add(O, n, -WALL_T);
        face(m, Oi, Ii, [-n[0], -n[1]], 0, y0, y0 + H_OUT, y0 + H_IN, wins.map((h) => [L - h[1], L - h[0], h[2], h[3]] as Hole), C.brickIn, y0);
        for (const h of wins) {
            reveal(m, I, O, n, h[0], h[1], h[2], h[3], WALL_T, C.band);
            rect(m, I, O, n, -0.18, h[0], h[1], h[2], h[3], BLACK, (u, v) => [u, v, 0, 0, GLASS, 0, 0, 0.77 + h[0] * 0.01]);
            slab(m, I, O, n, h[0] - 0.08, h[1] + 0.08, h[2] - 0.12, h[2], -0.05, 0.1, C.sill);
        }
        // the roof's end fascia
        const kk = k === 0 ? 0 : STALLS - 1, s = k === 0 ? 0 : 1;
        const a = roofAt(kk, s, -eave / f.depth), b = roofAt(kk, s, 1 + eave / f.depth);
        m.quad(a, b, [b[0], b[1] + roofT, b[2]], [a[0], a[1] + roofT, a[2]], C.roof, [n[0], 0, n[1]]);
    }

    // ── trusses on the stall lines, two columns each, neon under them
    for (let k = 1; k < STALLS; k++) {
        const I = r.inner[k]!, O = r.outer[k]!, d = unit(sub(O, I)), L = Math.hypot(O[0] - I[0], O[1] - I[1]);
        const p = add(I, d, WALL_T), q = add(O, d, -WALL_T);
        const yt = (t: number) => y0 + H_IN + (H_OUT - H_IN) * t;
        const tp = WALL_T / L, tq = 1 - WALL_T / L;
        beam(m, p, q, yt(tp), yt(tq), 0.22, 0.5, C.steel);
        beam(m, p, q, yt(tp) - 0.5, yt(tq) - 0.5, 0.3, 0.06, C.steel);
        for (const t of [0.36, 0.68]) {
            const c = add(I, d, L * t);
            box(m, c[0], c[1], d, 0.28, 0.28, y0, yt(t) - 0.5, C.steel);
            box(m, c[0], c[1], d, 0.4, 0.4, y0, y0 + 0.12, C.steel);
        }
        const col = neonCol(k % 2 ? '#ff3ea5' : '#2de2e6');
        const a = add(p, d, 0.3), b = add(q, d, -0.3);
        tube([a[0], yt(tp) - 0.62, a[1]], [b[0], yt(tq) - 0.62, b[1]], col);
    }
    // a purple tube along the inside of the back wall, an amber one over the doors
    for (let k = 0; k < STALLS; k++) {
        const O0 = r.outer[k]!, O1 = r.outer[k + 1]!, I0 = r.inner[k]!, I1 = r.inner[k + 1]!;
        const nO = chordNormal(O0, O1, false), nI = chordNormal(I0, I1, true);
        const a = add(O0, nO, -WALL_T - 0.12), b = add(O1, nO, -WALL_T - 0.12);
        tube([a[0], y0 + H_OUT - 0.75, a[1]], [b[0], y0 + H_OUT - 0.75, b[1]], neonCol('#9b7bff'));
        const c = add(I0, nI, -WALL_T - 0.12), e = add(I1, nI, -WALL_T - 0.12);
        tube([c[0], y0 + DOOR_H + 0.8, c[1]], [e[0], y0 + DOOR_H + 0.8, e[1]], neonCol('#ffc845'));
    }

    // ── furniture
    const { pieces } = layout(r);
    for (const p of pieces) drawPiece(m, neon, tube, p, y0);

    // ── the yard: rails from the open doors to the turntable, the turntable's deck and its ring
    {
        const [cx, cz] = CENTRE, R = 10.5;
        const ground = (x: number, z: number) => heightAt(x, z);
        for (let k = 0; k < STALLS; k++) {
            const f = stallFrame(r, k);
            for (const s of [-0.7175, 0.7175]) {
                // from the door wall's face out to the turntable's edge, laid on the ground
                const a = f.at(0, s), dist = Math.hypot(a[0] - cx, a[1] - cz) - R, steps = Math.ceil(dist / 2.5);
                for (let i = 0; i < steps; i++) {
                    const p = f.at(-(dist * i) / steps, s), q = f.at(-(dist * (i + 1)) / steps, s);
                    const hp = ground(p[0], p[1]) + 0.05, hq = ground(q[0], q[1]) + 0.05;
                    beam(m, p, q, hp + 0.02, hq + 0.02, 0.07, 0.12, C.rail);
                }
            }
        }
        // the deck: boards over the old pit, following the ground; a concrete rim; a pink ring of light
        const n = 40, hc = ground(cx, cz) + 0.06;
        for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2;
            const P = (rr: number, t: number, lift = 0.06): V3 => { const x = cx + Math.cos(t) * rr, z = cz + Math.sin(t) * rr; return [x, ground(x, z) + lift, z]; };
            m.tri([cx, hc, cz], P(R - 0.4, a), P(R - 0.4, b), C.deck, [0, 1, 0]);
            m.quad(P(R - 0.4, a), P(R, a, 0.22), P(R, b, 0.22), P(R - 0.4, b), C.concrete, [0, 1, 0]);
            m.quad(P(R, a, 0.22), P(R, b, 0.22), P(R, b, -0.2), P(R, a, -0.2), C.concrete, [Math.cos((a + b) / 2), 0, Math.sin((a + b) / 2)]);
            rod(neon, P(R - 0.2, a, 0.24), P(R - 0.2, b, 0.24), 0.03, neonCol('#ff3ea5'), 5, false);
        }
        // the bridge across it, pointing at the bar's doors
        const f7 = stallFrame(r, 7), d = f7.out;
        const p0: XZ = [cx - d[0] * (R - 0.5), cz - d[1] * (R - 0.5)], p1: XZ = [cx + d[0] * (R - 0.5), cz + d[1] * (R - 0.5)];
        const h0 = ground(...p0), h1 = ground(...p1);
        for (const s of [-1.1, 1.1]) {
            const a: XZ = [p0[0] + f7.across[0] * s, p0[1] + f7.across[1] * s], b: XZ = [p1[0] + f7.across[0] * s, p1[1] + f7.across[1] * s];
            beam(m, a, b, h0 + 0.5, h1 + 0.5, 0.3, 0.44, C.steel);
        }
        for (const s of [-0.7175, 0.7175]) {
            const a: XZ = [p0[0] + f7.across[0] * s, p0[1] + f7.across[1] * s], b: XZ = [p1[0] + f7.across[0] * s, p1[1] + f7.across[1] * s];
            beam(m, a, b, h0 + 0.2, h1 + 0.2, 0.07, 0.12, C.rail);
        }
    }

    // the signs' geometry: a plain textured quad list (uv per corner)
    const sheet = signSheet(lines);
    const signGeo = signGeometry(signQuads, sheet.rows);

    const geo = m.geometry(), mat = createBuildingMaterial();
    const body = new Mesh(geo, mat);
    body.castShadow = body.receiveShadow = true;
    body.name = 'lokstallarna';
    const neonGeo = neon.geometry(), neonMat = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    const haloGeo = halo.geometry(), haloMat = new MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.28, blending: AdditiveBlending, depthWrite: false, side: DoubleSide });
    const glassGeo = glass.geometry(), glassMat = new MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.28, roughness: 0.08, metalness: 0.3, side: DoubleSide, depthWrite: false });
    const signMat = new MeshBasicMaterial({ map: sheet.tex, transparent: true, toneMapped: false, depthWrite: false, blending: AdditiveBlending });
    const root = new Group();
    root.add(body);
    const extra: [BufferGeometry, Material, string][] = [[neonGeo, neonMat, 'neon'], [haloGeo, haloMat, 'neon-glow'], [glassGeo, glassMat, 'skylights'], [signGeo, signMat, 'neon-signs']];
    for (const [gg, mm, name] of extra) {
        const mesh = new Mesh(gg, mm);
        mesh.name = name;
        if (name === 'neon-glow' || name === 'neon-signs' || name === 'skylights') mesh.renderOrder = 2;
        root.add(mesh);
    }
    ctx.onUnmounted(() => {
        for (const [gg, mm] of extra) { gg.dispose(); mm.dispose(); }
        geo.dispose(); mat.dispose(); sheet.tex.dispose();
    });
    return () => <primitive object={root} />;
});

/** Quads with uvs into the sign sheet's rows. */
function signGeometry(quads: { a: V3; b: V3; c: V3; d: V3; row: number }[], rows: number) {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    quads.forEach((q, i) => {
        const v0 = 1 - (q.row + 1) / rows, v1 = 1 - q.row / rows;
        pos.push(...q.a, ...q.b, ...q.c, ...q.d);
        uv.push(0, v0, 1, v0, 1, v1, 0, v1);
        idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    });
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeBoundingSphere();
    return g;
}

/** One piece of furniture (layout.ts). */
function drawPiece(m: MeshBuilder, neon: MeshBuilder, tube: (a: V3, b: V3, c: Color, t?: number) => void, p: Piece, y0: number) {
    const f: XZ = [p.fx, p.fz], yb = y0 + (p.y ?? 0), P = framed(p.x, p.z, f);
    switch (p.kind) {
        case 'stage': {
            box(m, p.x, p.z, f, p.w, p.l, y0, yb + p.h, new Color('#2a2230'));
            const a = P(-p.w / 2, p.l / 2 + 0.01, yb + p.h - 0.06), b = P(p.w / 2, p.l / 2 + 0.01, yb + p.h - 0.06);
            tube(a, b, neonCol('#ff3ea5'), 0.025);
            // two steps up at its side
            box(m, ...(([x, , z]) => [x, z] as const)(P(-p.w / 2 + 0.6, p.l / 2 + 0.35, 0)), f, 1.0, 0.35, y0, y0 + p.h / 2, new Color('#2a2230'));
            break;
        }
        case 'booth': {
            box(m, p.x, p.z, f, p.w, p.l, yb, yb + p.h, C.black);
            tube(P(-p.w / 2, p.l / 2 + 0.01, yb + 0.5), P(p.w / 2, p.l / 2 + 0.01, yb + 0.5), neonCol('#2de2e6'), 0.02);
            for (const u of [-0.6, 0.6]) { const c = P(u, -0.05, yb + p.h); rod(m, c, [c[0], c[1] + 0.03, c[2]], 0.18, new Color('#303036'), 16); }
            break;
        }
        case 'speaker': {
            box(m, p.x, p.z, f, p.w, p.l, yb, yb + p.h, C.black);
            for (const [y, rr] of [[0.5, 0.26], [1.3, 0.18], [1.7, 0.07]] as const) {
                const c = P(0, p.l / 2, yb + y);
                rod(m, c, P(0, p.l / 2 + 0.02, yb + y), rr, new Color('#2b2b30'), 14);
            }
            break;
        }
        case 'hitable': {
            rod(m, [p.x, y0, p.z], [p.x, y0 + 0.03, p.z], 0.25, C.steel, 12);
            rod(m, [p.x, y0, p.z], [p.x, y0 + p.h - 0.04, p.z], 0.04, C.chrome, 8);
            rod(m, [p.x, y0 + p.h - 0.04, p.z], [p.x, y0 + p.h, p.z], 0.36, C.wood, 16);
            break;
        }
        case 'stool': {
            rod(m, [p.x, y0, p.z], [p.x, y0 + 0.02, p.z], 0.2, C.steel, 10);
            rod(m, [p.x, y0, p.z], [p.x, y0 + p.h - 0.06, p.z], 0.03, C.chrome, 6);
            rod(m, [p.x, y0 + 0.3, p.z], [p.x, y0 + 0.33, p.z], 0.16, C.chrome, 10, false);
            rod(m, [p.x, y0 + p.h - 0.06, p.z], [p.x, y0 + p.h, p.z], 0.19, C.red, 12);
            break;
        }
        case 'sofa': {
            const col = new Color(p.colour ?? '#5a2a6e');
            box(m, p.x, p.z, f, p.w, p.l, y0, y0 + 0.42, col);
            const back = P(0, -p.l / 2 + 0.12, 0);
            box(m, back[0], back[2], f, p.w, 0.24, y0, y0 + p.h, col);
            for (const s of [-1, 1]) { const a = P(s * (p.w / 2 - 0.1), 0, 0); box(m, a[0], a[2], f, 0.2, p.l, y0, y0 + 0.62, col); }
            break;
        }
        case 'lowtable': box(m, p.x, p.z, f, p.w, p.l, y0, y0 + p.h, C.wood); break;
        case 'shuffle': {
            box(m, p.x, p.z, f, p.w, p.l, y0, y0 + p.h - 0.06, C.wood);
            box(m, p.x, p.z, f, p.w - 0.12, p.l - 0.12, y0 + p.h - 0.06, y0 + p.h, new Color('#d9c9a0'));
            break;
        }
        case 'bar': drawBar(m, neon, tube, p.x, p.z, y0); break;
        case 'loco': drawLoco(m, neon, p, y0); break;
    }
}

/** Vändskivan: a round counter, the bottles in the middle, a ring of light over it. */
function drawBar(m: MeshBuilder, neon: MeshBuilder, tube: (a: V3, b: V3, c: Color, t?: number) => void, x: number, z: number, y0: number) {
    const R = BAR.r, top = y0 + BAR.top;
    drum(m, x, z, R - 0.08, y0, top - 0.06, new Color('#3b1f2b'), 40);
    annulus(m, x, z, top, R - 0.75, R + 0.12, new Color('#1d1b22'), 40);
    annulus(m, x, z, top - 0.06, R - 0.75, R + 0.12, new Color('#1d1b22'), 40, false);
    drum(m, x, z, R + 0.12, top - 0.06, top, new Color('#1d1b22'), 40);
    drum(m, x, z, R - 0.75, y0, top, new Color('#2a2228'), 40, false);
    // light under the counter's lip
    for (let i = 0; i < 40; i++) {
        const a = (i / 40) * Math.PI * 2, b = ((i + 1) / 40) * Math.PI * 2, rr = R - 0.02;
        rod(neon, [x + Math.cos(a) * rr, top - 0.1, z + Math.sin(a) * rr], [x + Math.cos(b) * rr, top - 0.1, z + Math.sin(b) * rr], 0.02, neonCol('#ffc845'), 5, false);
    }
    // the back bar: a column with shelves of bottles
    drum(m, x, z, 0.75, y0, y0 + 2.6, new Color('#22202a'), 24);
    annulus(m, x, z, y0 + 2.6, 0, 0.75, new Color('#22202a'), 24);
    const bottle = ['#3dff9b', '#ffc845', '#ff6b3d', '#2de2e6', '#9b7bff', '#ff3ea5'];
    for (const [y, rr] of [[1.25, 0.95], [1.75, 0.92], [2.25, 0.9]] as const) {
        annulus(m, x, z, y0 + y, 0.75, rr + 0.12, new Color('#5b4636'), 24);
        for (let i = 0; i < 18; i++) {
            const a = (i / 18) * Math.PI * 2 + y, bx = x + Math.cos(a) * rr, bz = z + Math.sin(a) * rr;
            rod(neon, [bx, y0 + y, bz], [bx, y0 + y + 0.26, bz], 0.035, neonCol(bottle[(i + Math.round(y * 4)) % bottle.length]!).multiplyScalar(0.8), 5);
        }
    }
    // the hood: a ring of pink light hung over the counter
    for (let i = 0; i < 40; i++) {
        const a = (i / 40) * Math.PI * 2, b = ((i + 1) / 40) * Math.PI * 2;
        tube([x + Math.cos(a) * R, y0 + 3.4, z + Math.sin(a) * R], [x + Math.cos(b) * R, y0 + 3.4, z + Math.sin(b) * R], neonCol('#ff3ea5'), 0.04);
    }
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; rod(m, [x + Math.cos(a) * R, y0 + 3.4, z + Math.sin(a) * R], [x + Math.cos(a) * R * 0.9, y0 + 5.6, z + Math.sin(a) * R * 0.9], 0.012, C.steel, 4, false); }
}

/** The old steam engine: frame, six red driving wheels, boiler, smokebox, chimney, dome, cab. */
function drawLoco(m: MeshBuilder, neon: MeshBuilder, p: Piece, y0: number) {
    const f: XZ = [p.fx, p.fz], P = framed(p.x, p.z, f), y = y0 + 0.15;
    const L = p.l / 2;
    // the frame and the buffer beams
    box(m, p.x, p.z, f, 1.9, p.l - 0.6, y + 0.85, y + 1.25, C.black);
    for (const s of [-1, 1]) { const c = P(0, s * (L - 0.15), 0); box(m, c[0], c[2], f, 2.6, 0.3, y + 0.75, y + 1.35, C.red); for (const u of [-0.8, 0.8]) rod(m, P(u, s * (L - 0.05), y + 1.05), P(u, s * (L + 0.3), y + 1.05), 0.17, C.black, 10); }
    // the driving wheels, three each side, and the coupling rods
    for (const s of [-1, 1]) for (const v of [-1.6, 0, 1.6]) {
        const c = P(s * 0.75, v + 0.6, y + 0.8);
        rod(m, c, P(s * 0.88, v + 0.6, y + 0.8), 0.78, C.red, 18);
        rod(m, P(s * 0.88, v + 0.6, y + 0.8), P(s * 0.92, v + 0.6, y + 0.8), 0.2, C.black, 10);
    }
    for (const s of [-1, 1]) { const a = P(s * 0.95, -1.0, y + 0.6), b = P(s * 0.95, 2.2, y + 0.6); rod(m, a, b, 0.05, C.chrome, 6); }
    // pony wheels in front
    for (const s of [-1, 1]) rod(m, P(s * 0.72, -3.1, y + 0.45), P(s * 0.84, -3.1, y + 0.45), 0.45, C.red, 14);
    // boiler, smokebox, chimney, dome, sand box
    const by = y + 2.15;
    rod(m, P(0, -3.6, by), P(0, 1.6, by), 0.82, C.green, 20);
    rod(m, P(0, -4.2, by), P(0, -3.6, by), 0.86, C.black, 20);
    rod(m, P(0, -3.9, by + 0.6), P(0, -3.9, by + 1.6), 0.24, C.black, 12);
    rod(m, P(0, -3.9, by + 1.5), P(0, -3.9, by + 1.7), 0.32, C.black, 12);
    rod(m, P(0, -1.4, by + 0.6), P(0, -1.4, by + 1.15), 0.32, new Color('#b08a3a'), 12);
    rod(m, P(0, 0.4, by + 0.6), P(0, 0.4, by + 1.0), 0.26, C.green, 12);
    // the cab, its roof, its windows (lit amber from inside)
    const cab = P(0, 2.9, 0);
    box(m, cab[0], cab[2], f, 2.5, 2.4, y + 1.25, y + 3.4, C.green);
    box(m, cab[0], cab[2], f, 2.8, 2.9, y + 3.4, y + 3.55, C.black);
    for (const s of [-1, 1]) {
        const a = P(s * 1.26, 2.4, y + 2.3), b = P(s * 1.26, 3.4, y + 2.3);
        rod(neon, a, b, 0.02, neonCol('#ffc845'), 4, false);
    }
    // a number plate
    box(m, ...(([x, , z]) => [x, z] as const)(P(0, -4.23, 0)), f, 0.7, 0.04, by - 0.1, by + 0.15, new Color('#b08a3a'));
    // a rope round it on posts
    const corners: [number, number][] = [[-2.2, -L - 0.9], [2.2, -L - 0.9], [2.2, L + 0.5], [-2.2, L + 0.5]];
    for (let i = 0; i < 4; i++) {
        const [u0, v0] = corners[i]!, [u1, v1] = corners[(i + 1) % 4]!;
        rod(m, P(u0, v0, y0), P(u0, v0, y0 + 0.95), 0.04, new Color('#b08a3a'), 8);
        const steps = 6;
        for (let j = 0; j < steps; j++) {
            const t0 = j / steps, t1 = (j + 1) / steps, sag = (t: number) => 0.18 * Math.sin(Math.PI * t);
            rod(m, P(u0 + (u1 - u0) * t0, v0 + (v1 - v0) * t0, y0 + 0.9 - sag(t0)), P(u0 + (u1 - u0) * t1, v0 + (v1 - v0) * t1, y0 + 0.9 - sag(t1)), 0.018, new Color('#7a1d2a'), 5, false);
        }
    }
}

/**
 * The collider (see apps/client/src/world/detail.ts): the brick walls with their doorways (shut
 * doors are solid), the end walls, the roof, the floor, the trusses' columns, the furniture. The
 * open doorways are the way in; the floor meets the yard over a ramp.
 */
export function collider(g: GenBuilding): { vertices: Float32Array; indices: Uint32Array } {
    const r = ring(g), y0 = r.y0, yb = r.ground - 1.2, top = y0 + H_IN + 0.4;
    const m = new MeshBuilder(), k0 = new Color();
    for (let k = 0; k < STALLS; k++) {
        const I0 = r.inner[k]!, I1 = r.inner[k + 1]!, O0 = r.outer[k]!, O1 = r.outer[k + 1]!;
        const nIn = chordNormal(I0, I1, true), Lin = Math.hypot(I1[0] - I0[0], I1[1] - I0[1]);
        const d0 = Lin / 2 - DOOR_W / 2, d1 = Lin / 2 + DOOR_W / 2;
        // the door wall: its yard face is the chord, the wall lies behind it, away from the yard
        const nAway: XZ = [-nIn[0], -nIn[1]];
        const solid = (p: XZ, q: XZ, n: XZ, a0: number, a1: number, ya: number, yb2: number) => {
            const d = unit(sub(q, p)), A = add(p, d, a0), B = add(p, d, a1), c = add(mid(A, B), n, WALL_T / 2);
            box(m, c[0], c[1], n, a1 - a0 + 0.12, WALL_T, ya, yb2, k0);
        };
        solid(I0, I1, nAway, 0, d0, yb, top);
        solid(I0, I1, nAway, d1, Lin, yb, top);
        solid(I0, I1, nAway, d0, d1, y0 + DOOR_H, top);
        if (!OPEN.includes(k)) solid(I0, I1, nAway, d0, d1, yb, y0 + DOOR_H);
        else {
            // under the threshold, and a ramp out to the yard (2.6 m, down 0.4)
            solid(I0, I1, nAway, d0, d1, yb, y0);
            const u = unit(sub(I1, I0)), a0 = add(I0, u, d0 - 0.3), a1 = add(I0, u, d1 + 0.3);
            const b0 = add(a0, nIn, 2.6), b1 = add(a1, nIn, 2.6);
            m.quad([a0[0], y0, a0[1]], [a1[0], y0, a1[1]], [b1[0], y0 - 0.45, b1[1]], [b0[0], y0 - 0.45, b0[1]], k0, [0, 1, 0]);
        }
        // the back wall
        const nOut = chordNormal(O0, O1, false), Lo = Math.hypot(O1[0] - O0[0], O1[1] - O0[1]);
        solid(O0, O1, [-nOut[0], -nOut[1]], 0, Lo, yb, top);
        // the floor: a slab from the door wall to the back wall
        const fl = (s: number, t: number): V3 => { const i = add(I0, sub(I1, I0), s), o = add(O0, sub(O1, O0), s), p = add(i, sub(o, i), t); return [p[0], y0, p[1]]; };
        m.quad(fl(0, 0), fl(1, 0), fl(1, 1), fl(0, 1), k0, [0, 1, 0]);
        // the roof
        const rf = (s: number, t: number): V3 => { const v = fl(s, t); return [v[0], y0 + H_IN + (H_OUT - H_IN) * t, v[2]]; };
        m.quad(rf(0, 0), rf(1, 0), rf(1, 1), rf(0, 1), k0, [0, -1, 0]);
    }
    // the end walls
    for (const k of [0, STALLS]) {
        const I = r.inner[k]!, O = r.outer[k]!, f = stallFrame(r, k === 0 ? 0 : STALLS - 1), inside = f.at(f.depth / 2, 0);
        const d = unit(sub(O, I));
        let n: XZ = [-d[1], d[0]];
        if ((inside[0] - I[0]) * n[0] + (inside[1] - I[1]) * n[1] < 0) n = [-n[0], -n[1]];
        const c = add(mid(I, O), n, WALL_T / 2);
        box(m, c[0], c[1], n, Math.hypot(O[0] - I[0], O[1] - I[1]) + 0.2, WALL_T, yb, top, k0);
    }
    // the trusses' columns
    for (let k = 1; k < STALLS; k++) {
        const I = r.inner[k]!, O = r.outer[k]!, d = unit(sub(O, I)), L = Math.hypot(O[0] - I[0], O[1] - I[1]);
        for (const t of [0.36, 0.68]) { const c = add(I, d, L * t); box(m, c[0], c[1], d, 0.32, 0.32, y0, y0 + 4.5, k0); }
    }
    // the furniture: boxes round what stands
    const { pieces } = layout(r);
    for (const p of pieces) {
        const f: XZ = [p.fx, p.fz];
        if (p.kind === 'stool' || p.kind === 'hitable') { box(m, p.x, p.z, f, 0.36, 0.36, y0, y0 + p.h, k0); continue; }
        if (p.kind === 'bar') { for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, b = ((i + 1) / 16) * Math.PI * 2, rr = BAR.r + 0.1; const pa: XZ = [p.x + Math.cos(a) * rr, p.z + Math.sin(a) * rr], pb: XZ = [p.x + Math.cos(b) * rr, p.z + Math.sin(b) * rr]; const c = mid(pa, pb), dd = unit(sub(pb, pa)); box(m, c[0], c[1], [-dd[1], dd[0]], Math.hypot(pb[0] - pa[0], pb[1] - pa[1]) + 0.05, 0.9, y0, y0 + BAR.top, k0); } continue; }
        if (p.kind === 'loco') { box(m, p.x, p.z, f, 4.4, p.l + 1.4, y0, y0 + 1.0, k0); box(m, p.x, p.z, f, 2.8, p.l, y0, y0 + 3.6, k0); continue; }
        const yb2 = y0 + (p.y ?? 0);
        box(m, p.x, p.z, f, p.w, p.l, p.kind === 'stage' ? y0 - 0.1 : yb2, yb2 + p.h, k0);
    }
    return m.trimesh();
}

