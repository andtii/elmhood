// Gamla lokstallarna, the old railway roundhouse west of the tracks (OSM w50059521), as an arcade
// bar: fifteen brick engine stalls round the turntable (ring.ts), their walls straight chords
// between pillars on the mapped outline. Tall plank doors with glazed tops on the yard side (the
// middle three stand open: the way in), two windows in each stall's back wall, a roof falling
// from the doors to the back with a skylight over every stall, steel trusses on the stall lines
// with neon tubes under them. Inside: the stalls are open to each other, rails still in the floor,
// the inspection pits glazed over and lit, a stage, a lounge, the round bar Vändskivan, the old
// engine at the south end (layout.ts; drawn by interior.ts, which is loaded only when the player
// comes near, and let go again when they leave). The machines and the wall screens are the arcade layer's
// (../../arcade.ts). This file draws the building and exports its collider, hollow inside.
import { component } from 'sigx';
import {
    AdditiveBlending, BufferGeometry, CanvasTexture, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, SRGBColorSpace, Texture, type Material,
} from 'three';
import { createBuildingMaterial, MeshBuilder, type FacadeVertex, type GenBuilding, type V3 } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { inParts } from '../../../../../apps/client/src/world/steps.ts';
import { stepThrough } from '../../../../../apps/client/src/world/slots.ts';
import type { Interior } from './interior.ts';
import { paintRows, SHEET_RH, SHEET_W, type SheetLine } from './sheetPaint.ts';
import { CENTRE, DOOR_H, DOOR_W, H_IN, H_OUT, OPEN, ring, stallFrame, STALLS, WALL_T, type XZ } from './ring.ts';
import { BAR, layout, STAGE, ZONES } from './layout.ts';
import { beam, box, rod } from './kit.ts';
import { BLACK, C, neonCol, tuber } from './palette.ts';
import { timed, useTimedFrame } from '../../../../../apps/client/src/meter/timing.ts';
import { me } from '../../../../../apps/client/src/state.ts';
import { arcadeShows, DROP, LOAD, sightOf } from '../../../../../apps/client/src/arcade/shown.ts';
import { roomShown } from '../../../../../apps/client/src/hall/shown.ts';
import { hallUi } from '../../../../../apps/client/src/hall/notes.ts';

/** The furniture is made, drawn and let go as the arcade's machines are (apps/client/src/arcade/shown.ts):
 *  made within LOAD before its front or once inside, drawn only where one can look in (`roomShown`),
 *  let go beyond DROP from its door. */
const HALL = 'Lokstallarna';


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

/** Neon text, all of the building's in one sheet: each line a row (sheetPaint.ts). Painted by a worker
 *  on an OffscreenCanvas where there is one; on the page, two rows a step, where there is none, or when
 *  the worker fails or hasn't answered in 5 s. (A canvas on the page keeps what is drawn until the
 *  texture's upload reads it, and then rasterizes it all at once: with the blurred strokes, a long
 *  stall.) Nothing waits for it: `done` gets the texture when it is there. Returns what stops it and
 *  frees the texture (and the bitmap). */
function paintSheet(lines: SheetLine[], done: (tex: Texture) => void): () => void {
    let worker: Worker | null = null, timer = 0, over = false, tex: Texture | null = null, bitmap: ImageBitmap | null = null;
    const stopWorker = () => { clearTimeout(timer); worker?.terminate(); worker = null; };
    const finish = (t: Texture) => {
        if (over) { t.dispose(); return; }
        t.colorSpace = SRGBColorSpace;
        t.anisotropy = 4;
        tex = t;
        done(t);
    };
    const onPage = () => {
        stopWorker();
        if (over || tex) return;
        const cv = document.createElement('canvas');
        cv.width = SHEET_W; cv.height = SHEET_RH * lines.length;
        const g = cv.getContext('2d');
        if (!g) return;
        const rows = (function* () { for (let i = 0; i < lines.length; i += 2) { if (i > 0) yield; paintRows(g, lines, i, i + 2); } })();
        void stepThrough(rows, () => over, (f) => timed('handgjort', f, 'w50059521 signs')).then(
            (ok) => { if (ok) finish(new CanvasTexture(cv)); },
            (e: unknown) => console.warn('w50059521: signs not painted', e),
        );
    };
    if (typeof OffscreenCanvas === 'undefined' || typeof Worker === 'undefined' || typeof createImageBitmap === 'undefined') onPage();
    else {
        try {
            worker = new Worker(new URL('./sheet.worker.ts', import.meta.url), { type: 'module', name: 'lokstallarna-signs' });
            worker.onmessage = (e: MessageEvent<{ bitmap?: ImageBitmap; error?: string }>) => {
                stopWorker();
                const b = e.data.bitmap;
                if (!b) { console.warn('w50059521: signs painted on the page', e.data.error); onPage(); return; }
                if (over) { b.close(); return; }
                bitmap = b;
                const t = new Texture(b);
                t.flipY = false;   // the worker flipped it: WebGL doesn't flip an ImageBitmap
                t.needsUpdate = true;
                finish(t);
            };
            worker.onerror = (e) => { console.warn('w50059521: signs painted on the page', e.message); onPage(); };
            worker.postMessage({ lines });
            timer = window.setTimeout(() => { if (!tex) { console.warn('w50059521: no signs from the worker in 5 s'); onPage(); } }, 5000);
        } catch { onPage(); }
    }
    return () => { over = true; stopWorker(); tex?.dispose(); bitmap?.close(); };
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

    const tube = tuber(neon, halo);

    const zoneRows = [...new Set(ZONES.map((z) => z.name))];
    const lines = [
        { text: 'LOKSTALLARNA', colour: '#ff3ea5' },
        { text: 'SPEL & BAR', colour: '#2de2e6' },
        { text: 'ÖPPET', colour: '#ffc845' },
        ...zoneRows.map((t) => ({ text: t, colour: ZONES.find((z) => z.name === t)!.colour })),
        { text: 'ÖL · CIDER', colour: '#ffc845' },
        { text: 'DRINKAR', colour: '#2de2e6' },
        { text: 'LÄSK · SNACKS', colour: '#3dff9b' },
        { text: 'KAFFE', colour: '#ff6b3d' },
        { text: 'NÖDUTGÅNG', colour: '#3dff9b' },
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

    // the materials, and the root the furniture goes into (below), here; the building itself a part a
    // frame (world/steps.ts): three stalls at a time, the ends, the trusses, the yard, the signs
    const mat = createBuildingMaterial();
    const neonMat = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    const haloMat = new MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, opacity: 0.28, blending: AdditiveBlending, depthWrite: false, side: DoubleSide });
    const glassMat = new MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.28, roughness: 0.08, metalness: 0.3, side: DoubleSide, depthWrite: false });
    const root = new Group(), made: { dispose(): void }[] = [mat, neonMat, haloMat, glassMat];
    // the neon signs' sheet: started now, nothing waits for it; the sign mesh shows when it comes
    let signTex: Texture | null = null, signMesh: Mesh | null = null;
    const showSigns = () => {
        if (!signTex || !signMesh) return;
        const m = signMesh.material as MeshBasicMaterial;
        m.map = signTex; m.needsUpdate = true;
        signMesh.visible = true;
    };
    ctx.onUnmounted(paintSheet(lines, (t) => { signTex = t; showSigns(); }));
    void inParts(ctx, root, (function* () {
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
            // (stall 13's dartboards are machines: arcade.ts)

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
            // the way out at the ends, over the door inside
            if (k === 0 || k === STALLS - 1) { const p = f.at(WALL_T + 0.06, 0); sign([p[0], y0 + DOOR_H + 0.35, p[1]], [f.out[1], -f.out[0]], 1.9, 0.32, rowOf('NÖDUTGÅNG')); }
            if (k % 3 === 2) yield;
        }
        yield;
        // ── the bar's menu, four signs hung on its ring of light, facing out
        {
            const f = stallFrame(r, BAR.k), [bx, bz] = f.at(BAR.d, BAR.w), toward = Math.atan2(-f.out[1], -f.out[0]);
            ['ÖL · CIDER', 'DRINKAR', 'LÄSK · SNACKS', 'KAFFE'].forEach((t, i) => {
                const a = toward + (i * Math.PI) / 2, n: XZ = [Math.cos(a), Math.sin(a)], c: V3 = [bx + n[0] * (BAR.r + 0.06), y0 + 3.78, bz + n[1] * (BAR.r + 0.06)];
                sign(c, [n[1], -n[0]], t.length > 8 ? 2.6 : 1.9, 0.42, rowOf(t));
            });
        }

        yield;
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

        yield;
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

        yield;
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

        yield;
        // the signs' geometry: a plain textured quad list (uv per corner)
        const signGeo = signGeometry(signQuads, lines.length);

        const geo = m.geometry();
        made.push(geo);
        const body = new Mesh(geo, mat);
        body.castShadow = body.receiveShadow = true;
        body.name = 'lokstallarna';
        const neonGeo = neon.geometry(), haloGeo = halo.geometry(), glassGeo = glass.geometry();
        const signMat = new MeshBasicMaterial({ map: signTex, transparent: true, toneMapped: false, depthWrite: false, blending: AdditiveBlending });
        root.add(body);
        const extra: [BufferGeometry, Material, string][] = [[neonGeo, neonMat, 'neon'], [haloGeo, haloMat, 'neon-glow'], [glassGeo, glassMat, 'skylights'], [signGeo, signMat, 'neon-signs']];
        for (const [gg, mm, name] of extra) {
            made.push(gg, mm);
            const mesh = new Mesh(gg, mm);
            mesh.name = name;
            if (name === 'neon-glow' || name === 'neon-signs' || name === 'skylights') mesh.renderOrder = 2;
            if (name === 'neon-signs') { mesh.visible = !!signTex; signMesh = mesh; }
            root.add(mesh);
        }
        showSigns();
    })(), 'w50059521').catch((e: unknown) => console.warn('w50059521: not built', e));
    // the furniture: made when the player comes before its front (or in), drawn only where one can
    // look in, let go far off; its door as the arcade's (arcade.ts: the middle stall's, facing in)
    const front = stallFrame(r, 7), [dx, dz] = front.at(-6, 0);
    /** How much farther out than the arcade (m) the furniture starts: it takes a few frames now. */
    const EARLY = 15;
    const door = { x: dx, z: dz, yaw: front.yawOf(front.out[0], front.out[1]) };
    let inside: { meshes: Mesh[]; dispose(): void } | null = null, loading = false, gone = false, failed = false, every = 0;
    /** after a failed fetch of the furniture's code, the waits (s) before the next tries */
    const FETCH_WAITS = [2, 8, 30];
    let fetches = 0, retryAt = 0;
    useTimedFrame('lokstallarna', (_, dt) => {
        if (inside) for (const mesh of inside.meshes) mesh.visible = roomShown(HALL);
        if ((every -= dt) > 0) return;
        every = 0.5;
        const at = sightOf(door, y0, me.position.x, me.position.y, me.position.z, hallUi.hall === HALL);
        // (a part a step: world/slots.ts. Started a little farther out than the arcade itself, so that
        // whoever walks straight in finds the hall furnished)
        // (a build that threw isn't tried again: the hall stays bare. Fetching its code is, after 2, 8
        // and 30 s: a phone that lost its signal for a moment)
        if (!inside && !loading && !failed && performance.now() >= retryAt && arcadeShows(at, false, LOAD + EARLY)) {
            loading = true;
            void import('./interior.ts').then(async (mod) => {
                let built: Interior | null = null;
                try {
                    const ok = await stepThrough((function* () { built = yield* mod.interiorParts(r, { body: mat, neon: neonMat, halo: haloMat }); })(), () => gone, (f) => timed('handgjort', f, 'w50059521 furniture'));
                    const b = built as Interior | null;
                    if (!ok || gone || inside) { b?.dispose(); return; }
                    if (!b) return;
                    inside = b;
                    for (const mesh of b.meshes) mesh.visible = roomShown(HALL);
                    root.add(...b.meshes);
                } catch (e) {
                    failed = true;
                    console.warn('w50059521: furniture not built', e);
                } finally {
                    loading = false;
                }
            }, (e: unknown) => {
                loading = false;
                const wait = FETCH_WAITS[fetches++];
                if (wait === undefined) failed = true;
                else retryAt = performance.now() + wait * 1000;
                console.warn('w50059521: furniture not fetched', e);
            });
        } else if (inside && !at.inside && at.distance > DROP) {
            root.remove(...inside.meshes);
            inside.dispose();
            inside = null;
        }
    });
    ctx.onUnmounted(() => {
        gone = true;
        inside?.dispose();
        for (const d of made) d.dispose();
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

