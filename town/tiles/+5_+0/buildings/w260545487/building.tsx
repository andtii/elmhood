// The Willys row, Handelsvägen 18 (OSM w260545487): five shops under five gables of red cladding,
// each with a white field over its entrance: Jem & Fix, Iittala outlet, Kronans Apotek, Willys and
// Animalix. Porches over the entrances here, the canopy between them in w1421583068, the yards and
// the car park in tile.tsx. Sources and guesses in refs.md.
import { Color } from 'three';
import { CladWall, bigDoor, downpipe, frameBox, glaze, steelDoor, type LocalFrame, type MeshBuilder, type Site, type V3 } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';
import { DEEP, DEPTH, EAVE, ENTRANCES, FLOOR, FRONT, GABLES, rowFrame } from '../../row.ts';
import { willysSign } from '../../willysMark.ts';

// each surface its own colour object: CladWall remembers what a wall is made of by it
const RED = new Color('#a1362d'), RIBBED = new Color('#9b332b'), WHITE = new Color('#e6e5e1');
const PLINTH = new Color('#b3b0a8'), TRIM = new Color('#dcdcd8'), ROOF = new Color('#a3a7a9'), ROOF_DARK = new Color('#8b8f92');
const PORCH = new Color('#2f3337'), PORCH_RED = new Color('#a1362d'), SOFFIT = new Color('#8d9194');
const FRAME = new Color('#5a6065'), DOOR = new Color('#565d63'), SASH = new Color('#e9e8e4'), GREY = new Color('#6b7075'), DARK = new Color('#2b2e31'), STEEL = new Color('#9aa0a3'), CONCRETE = new Color('#a7a59e');

type Stripe = { a0: number; a1: number };
type Gable = { a0: number; a1: number; peak: number; top: number; white?: Stripe; whiteFrom?: number };

/** The height of a gable's wall at a. */
const topAt = (g: Gable, a: number) => a <= g.peak ? EAVE + ((g.top - EAVE) * (a - g.a0)) / (g.peak - g.a0) : EAVE + ((g.top - EAVE) * (g.a1 - a)) / (g.a1 - g.peak);

/** A gable's wall: plinth, ribbed metal as high as the canopy, smooth panels over it, and its white field. */
function gableWall(w: CladWall, g: Gable, low: number, ribs: boolean) {
    const y0 = 0.75, y1 = ribs ? 3.2 : y0, from = g.whiteFrom ?? y1;
    w.plain(g.a0, g.a1, low, y0, PLINTH);
    if (ribs) {
        // the white field goes all the way down at Willys
        const full = g.white && from <= y0;
        if (full) { w.metal(g.a0, g.white!.a0, y0, y1, RIBBED); w.plain(g.white!.a0, g.white!.a1, y0, y1, WHITE); w.metal(g.white!.a1, g.a1, y0, y1, RIBBED); }
        else w.metal(g.a0, g.a1, y0, y1, RIBBED);
    }
    const cuts = [g.a0, g.a1, g.peak, ...(g.white ? [g.white.a0, g.white.a1] : [])].sort((p, q) => p - q);
    for (let i = 0; i + 1 < cuts.length; i++) {
        const p = cuts[i], q = cuts[i + 1], mid = (p + q) / 2;
        if (q - p < 0.01) continue;
        const inWhite = g.white && mid > g.white.a0 && mid < g.white.a1;
        const lowWhite = inWhite ? Math.max(y1, from) : 0;
        if (inWhite && lowWhite > y1) w.panels(p, q, y1, lowWhite, RED, 6, 1.1);
        w.panels(p, q, inWhite ? lowWhite : y1, EAVE, inWhite ? WHITE : RED, 6, 1.1);
        const tp = topAt(g, p), tq = topAt(g, q), c = inWhite ? WHITE : RED;
        w.tri([p, EAVE], [q, EAVE], [q, tq], c);
        w.tri([p, EAVE], [q, tq], [p, tp], c);
    }
}

/** A gable's roof: two slopes from the front to the back, with white boards along both gables. */
function gableRoofs(m: MeshBuilder, f: LocalFrame, g: Gable, back: number, first: boolean, last: boolean) {
    const over = 0.45, v0 = over, v1 = -back - over, lift = 0.16;
    for (const s of [-1, 1] as const) {
        const end = s < 0 ? g.a0 : g.a1, k = (g.top - EAVE) / Math.abs(g.peak - end);
        const out = (s < 0 && first) || (s > 0 && last) ? 0.6 : 0;
        const e = end + s * out, ye = EAVE + lift - out * k, yp = g.top + lift, n = f.N(s * k, 0, 1);
        m.quad(f.P(g.peak, v0, yp), f.P(g.peak, v1, yp), f.P(e, v1, ye), f.P(e, v0, ye), ROOF, n);
        // standing seams
        for (let t = 0.07; t < 1; t += 0.07) {
            const u = g.peak + (e - g.peak) * t, y = yp + (ye - yp) * t;
            m.quad(f.P(u, v0, y + 0.045), f.P(u, v1, y + 0.045), f.P(u, v1, y - 0.01), f.P(u, v0, y - 0.01), ROOF_DARK, f.N(s, 0, 0.2));
        }
        // boards and soffits at both ends
        for (const [v, d] of [[v0, 1], [v1, -1]] as const) {
            m.quad(f.P(g.peak, v, yp + 0.04), f.P(e, v, ye + 0.04), f.P(e, v, ye - 0.38), f.P(g.peak, v, yp - 0.38), TRIM, f.N(0, d, 0));
            m.quad(f.P(g.peak, v, yp - 0.2), f.P(e, v, ye - 0.2), f.P(e, v - d * over, ye - 0.2), f.P(g.peak, v - d * over, yp - 0.2), TRIM, [0, -1, 0]);
        }
        // the gutter along an outer eave
        if (out) {
            const u0 = Math.min(e, e + s * 0.14), u1 = Math.max(e, e + s * 0.14);
            frameBox(m, f, u0, u1, v1, v0, ye - 0.16, ye + 0.02, TRIM);
            m.quad(f.P(e, v0, ye - 0.1), f.P(e, v1, ye - 0.1), f.P(end, v1, ye - 0.1), f.P(end, v0, ye - 0.1), TRIM, [0, -1, 0]);
        }
    }
    frameBox(m, f, g.peak - 0.2, g.peak + 0.2, v1, v0, g.top + lift - 0.02, g.top + lift + 0.06, ROOF_DARK);
}

/** The pitched porch over an entrance: its gable over the canopy's edge, dark roof back to the wall. */
function porch(s: Site, f: LocalFrame, w: CladWall, u: number, width: number) {
    const m = s.m, h = width / 2, v1 = 5.7, y0 = 3.3, y1 = y0 + width * 0.27, t = 0.12, o = 0.35;
    const k = (y1 - y0) / h;
    for (const d of [-1, 1]) {
        const ue = u + d * (h + o), ye = y0 - o * k + t;
        m.quad(f.P(u, 0, y1 + t), f.P(u, v1 + 0.2, y1 + t), f.P(ue, v1 + 0.2, ye), f.P(ue, 0, ye), PORCH, f.N(d * k, 0, 1));
        m.quad(f.P(u, 0, y1), f.P(u, v1 + 0.2, y1), f.P(ue, v1 + 0.2, ye - t), f.P(ue, 0, ye - t), SOFFIT, f.N(0, 0, -1));
        m.quad(f.P(u, v1 + 0.2, y1 + t + 0.03), f.P(ue, v1 + 0.2, ye + 0.03), f.P(ue, v1 + 0.2, ye - 0.24), f.P(u, v1 + 0.2, y1 - 0.14), TRIM, f.N(0, 1, 0));
        m.quad(f.P(ue, 0, ye), f.P(ue, v1 + 0.2, ye), f.P(ue, v1 + 0.2, ye - 0.16), f.P(ue, 0, ye - 0.16), TRIM, f.N(d, 0, 0));
    }
    const front = new CladWall(m, f, u - h, v1, 1, 0, 0, 1, width), red = PORCH_RED;
    front.metal(0, width, y0 - 0.35, y0, red);
    front.done();
    front.tri([0, y0], [width, y0], [h, y1], red);
    m.quad(f.P(u - h, 0, y0 - 0.02), f.P(u + h, 0, y0 - 0.02), f.P(u + h, v1, y0 - 0.02), f.P(u - h, v1, y0 - 0.02), SOFFIT, [0, -1, 0]);
    void w;
}

/** A shop's glass entrance: panes on both sides of a pair of glazed doors. */
function entrance(w: CladWall, a: number, wd: number, gnd: number) {
    const dw = 2.2, side = (wd - dw) / 2, y = Math.max(gnd, -0.1) + 0.02, top = 2.75;
    for (const d of [-1, 1]) glaze(w, a + d * (dw / 2 + side / 2), y, side - 0.08, top - y, { frame: FRAME, cols: 2, rows: 1, fw: 0.08, depth: 0.14 });
    w.door(a, y, dw, top - y - 0.45, { colour: FRAME, casing: FRAME, casingW: 0.06, double: true, glazed: 0.9, fanlight: 0.4, sash: FRAME, crown: false });
}

/** A white-framed window. */
const pane = (w: CladWall, a: number, y: number, wd = 1, h = 1.2) => glaze(w, a, y, wd, h, { frame: SASH, cols: wd > 1.2 ? 2 : 1, fw: 0.09 });

/** The spotlights on arms over a sign. */
function spots(m: MeshBuilder, w: CladWall, a0: number, a1: number, y: number, n: number) {
    for (let i = 0; i < n; i++) {
        const a = a0 + ((a1 - a0) * i) / (n - 1);
        w.block(a - 0.02, a + 0.02, y, y + 0.04, 0, 0.75, DARK, m);
        w.block(a - 0.11, a + 0.11, y - 0.12, y + 0.1, 0.65, 0.9, DARK, m);
    }
}

const row = detail('willys-row', (s) => {
    const { m, g } = s, f = rowFrame();
    /** the ground at (u, v) over the pavement's height */
    const gy = (u: number, v: number) => s.ground(...local(s, f.P(u, v, 0))) + g.base - FLOOR;
    const low = -1.2;

    // ---- the front, seen from the car park: a = u
    const front = new CladWall(m, f, 0, 0, 1, 0, 0, 1, FRONT);
    const gables: Gable[] = [
        { ...GABLES[0], white: { a0: 9.2, a1: 15 }, whiteFrom: 3.2 },
        { ...GABLES[1], white: { a0: 31.2, a1: 37.2 }, whiteFrom: 3.2 },
        { ...GABLES[2], white: { a0: 54.2, a1: 60.2 }, whiteFrom: 3.2 },
        { ...GABLES[3], white: { a0: 84.5, a1: 108 }, whiteFrom: 0 },
        { ...GABLES[4], white: { a0: 126, a1: 132.4 }, whiteFrom: 3.2 },
    ];
    for (const e of ENTRANCES) entrance(front, e.u, e.glass, gy(e.u, 0.6));
    steelDoor(front, 43.5, DOOR, 1, 2.15, 0, gy(43.5, 0.5)); steelDoor(front, 112.5, DOOR, 1.8, 2.15, 0, gy(112.5, 0.5)); steelDoor(front, 135.6, DOOR, 1, 2.15, 0, gy(135.6, 0.5));
    steelDoor(front, 95.2, DOOR, 1, 2.15, 0, gy(95.2, 0.5)); steelDoor(front, 103.7, DOOR, 1, 2.15, 0, gy(103.7, 0.5));
    pane(front, 50, 1.0, 1.2, 1.5); pane(front, 63.2, 1.0, 1.2, 1.5);
    glaze(front, 89, 1.05, 4.2, 1.1, { frame: SASH, cols: 4, fw: 0.08 });
    for (const x of gables) gableWall(front, x, low, true);
    front.done();
    for (const x of [24, 40, 72, 120]) downpipe(front, x, 0, EAVE - 0.1, TRIM);
    // concrete shows as a line of red flashing over Willys' white foot
    front.block(84.5, 108, 0.72, 0.82, 0, 0.04, RED);
    for (const [a0, a1] of [[46, 48.2], [116, 118.2]] as const) front.block(a0, a1, 0.42, 0.48, 0.25, 0.75, GREY);   // benches
    for (const e of ENTRANCES) porch(s, f, front, e.u, e.porch);
    spots(m, front, 90.2, 102.6, 10.35, 8);
    // "Hämta": where orders are picked up, dark lockers under a red strip
    front.block(75.4, 83.6, 0, 2.5, 0, 1.5, DARK);
    front.block(75.2, 83.8, 2.5, 3.0, 0, 1.7, new Color('#c8262b'));
    for (let i = 1; i < 8; i++) front.block(75.4 + i * 1.02, 75.43 + i * 1.02, 0.15, 2.4, 1.5, 1.51, GREY);

    const put = (w: CladWall, a: number, y: number, wd: number, out = 0.06): [V3, V3] => [w.at(a - wd / 2, y, out), w.at(a + wd / 2, y, out)];
    s.marks.add(put(front, 96.3, 6.85, 12.6, 0.12), 3.05, willysSign());
    s.signs.on(front, 91, 5.6, 12.2, 0.95, 0.05, { text: 'Vard. 8-21   Lör. 8-21   Sön. 9-21', fg: '#2a2a2c', weight: '700' });
    s.signs.on(front, 80.6, 2.52, 3.2, 0.46, 1.72, { text: 'Hämta', fg: '#ffffff', weight: '700' });
    s.marks.add(put(front, 12.1, 6.9, 5.2, 0.1), 1.75, JEM_FIX);
    s.signs.on(front, 12, 2.35, 2, 0.5, 5.0, { text: 'jem & fix', fg: '#ffffff', bg: '#c8262b', weight: '800' });
    s.marks.add(put(front, 34.2, 5.6, 4.6, 0.1), 1.5, IITTALA);
    s.marks.add(put(front, 57.2, 7.6, 5.0, 0.1), 1.15, APOTEK);
    s.marks.add(put(front, 57.2, 5.1, 2.1, 0.1), 2.1, ROUND);
    s.marks.add(put(front, 129.2, 5.9, 2.4, 0.1), 2.4, ANIMALIX);

    // ---- the north-east side: a from the front corner
    const side = new CladWall(m, f, FRONT, 0, 0, -1, 1, 0, DEEP);
    const sy = (a: number) => gy(FRONT + 0.5, -a);
    side.plain(0, DEEP, low, 0.95, PLINTH);
    side.panels(0, DEEP, 0.95, EAVE, RED, 6, 1.1);
    pane(side, 17.4, 1.7); pane(side, 40.6, 1.75); pane(side, 45.4, 1.75, 1.8); pane(side, 34.6, 1.75);
    steelDoor(side, 36.4, DOOR, 1.8, 2.15, 0, sy(36.4)); steelDoor(side, 42.8, DOOR, 1, 2.15, 0, sy(42.8)); steelDoor(side, 49, DOOR, 1, 2.15, 0, sy(49));
    side.done();
    for (const a of [9.6, 18.6, 33.6, 57]) downpipe(side, a, 0.2, EAVE - 0.1, TRIM);
    side.block(19.6, 32.4, 1.7, 5.7, 0, 0.12, WHITE);
    s.marks.add(put(side, 26, 2.1, 12, 0.14), 3.0, willysSign());
    s.signs.on(side, 41.6, 3.7, 16.8, 1.05, 0.05, { text: 'Vard. 8-21   Lör. 8-21   Sön. 9-21', fg: '#f2f1ee', weight: '700' });
    spots(m, side, 34, 49, 5.1, 10);
    s.marks.add(put(side, 11.8, 4.9, 3.6, 0.08), 1.2, JEM_FIX);

    // ---- the back, seen from the yard. Willys and Animalix stand deeper than the rest
    const back = new CladWall(m, f, FRONT, -DEEP, -1, 0, 0, -1, FRONT - 72), by = (u: number, d = DEEP) => gy(u, -d - 0.6);
    const flip = (x: Gable, white: Stripe, from: number, e: number): Gable => ({ a0: e - x.a1, a1: e - x.a0, peak: e - x.peak, top: x.top, white: { a0: e - white.a1, a1: e - white.a0 }, whiteFrom: from });
    const A = flip(GABLES[4], { a0: 126.6, a1: 131.8 }, 5.0, FRONT), B = flip(GABLES[3], { a0: 86.2, a1: 106.2 }, 4.9, FRONT);
    const ba = (u: number) => FRONT - u;
    steelDoor(back, ba(95.4), DOOR, 1, 2.15, 0, by(95.4) + 0.9); steelDoor(back, ba(82), DOOR, 1, 2.15, 0, by(82)); steelDoor(back, ba(79.4), DOOR, 1.8, 2.15, 0, by(79.4));
    gableWall(back, A, low, false); gableWall(back, B, low, false);
    back.done();
    s.marks.add(put(back, ba(96.2), 6.4, 15.4, 0.12), 3.7, willysSign());
    spots(m, back, ba(103.6), ba(88.8), 10.3, 10);
    for (const [i, t] of ['Vard. 8-21', 'Lör. 8-21', 'Sön. 9-21'].entries()) s.signs.on(back, ba(129.2), 7.4 - i * 0.95, 4.2, 0.8, 0.06, { text: t, fg: '#2a2a2c', weight: '700' });
    downpipe(back, ba(120), 0.5, EAVE, TRIM);

    const rear = new CladWall(m, f, 72, -DEPTH, -1, 0, 0, -1, 72), ra = (u: number) => 72 - u, ry = (u: number) => by(u, DEPTH);
    for (const [x, white] of [[GABLES[2], { a0: 52.4, a1: 60.6 }], [GABLES[1], { a0: 28.8, a1: 35.2 }], [GABLES[0], { a0: 8.2, a1: 15.8 }]] as const) gableWall(rear, flip(x, white, 5.2, 72), low, false);
    for (const u of [67.2, 64.8, 45.6, 43.8]) steelDoor(rear, ra(u), DOOR, 1, 2.15, 0, ry(u));
    steelDoor(rear, ra(36), DOOR, 1, 2.15, 0, ry(36));
    for (const u of [61, 50.4, 47.2, 38.4]) pane(rear, ra(u), ry(u) + 1.0);
    bigDoor(rear, ra(57.6), ry(57.6), 2.6, 3, DOOR); bigDoor(rear, ra(31.6), ry(31.6), 2.8, 2.9, DOOR);
    rear.done();
    for (const u of [40, 24]) downpipe(rear, ra(u), 0, EAVE, TRIM);
    s.marks.add(put(rear, ra(12), 6.4, 6.2, 0.1), 2.1, JEM_FIX);
    // where the deep part steps out past the rest
    const step = new CladWall(m, f, 72, -DEEP, 0, 1, -1, 0, DEEP - DEPTH);
    step.plain(0, DEEP - DEPTH, low, 0.75, PLINTH); step.panels(0, DEEP - DEPTH, 0.75, EAVE + 0.1, RED, 6, 1.1);
    step.done();

    // ---- the south-west side, seen from Jem & Fix's yard
    const yard = new CladWall(m, f, 0, -DEPTH, 0, 1, -1, 0, DEPTH), yy = (a: number) => gy(-0.6, a - DEPTH);
    yard.plain(0, DEPTH, low, 0.75, PLINTH); yard.panels(0, DEPTH, 0.75, EAVE, RED, 6, 1.1);
    for (const a of [DEPTH - 4.6, DEPTH - 11.8]) pane(yard, a, 1.0, 1.1, 1.6);
    steelDoor(yard, DEPTH - 14.2, DOOR, 1, 2.15, 0, yy(DEPTH - 14.2)); bigDoor(yard, 18, yy(18), 3.6, 3.4, DOOR);
    yard.done();
    for (const a of [DEPTH - 7.8, 8]) downpipe(yard, a, 0, EAVE - 0.1, TRIM);

    // ---- roofs
    for (const [i, x] of GABLES.entries()) gableRoofs(m, f, x, i < 3 ? DEPTH : DEEP, i === 0, i === GABLES.length - 1);
    // fans and skylights on them
    for (const [u, v, y] of [[60, -38, 11.6], [92, -20, 12], [101, -48, 11.9], [126, -30, 9], [34, -40, 9.4], [110, -30, 9.6]] as const) {
        frameBox(m, f, u - 0.7, u + 0.7, v - 0.7, v + 0.7, y - 0.4, y + 0.9, ROOF_DARK);
        frameBox(m, f, u - 1, u + 1, v - 1, v + 1, y + 0.9, y + 1.1, GREY);
    }

    loadingBay(m, f, by);
});

/** Willys' loading bay on the back: a grey metal shed, the gate lorries back up to, and its stairs. */
function loadingBay(m: MeshBuilder, f: LocalFrame, by: (u: number) => number) {
    const y0 = by(108) - 1.2, floor = Math.max(by(108) + 1.1, 1.6), v0 = -DEEP, v1 = v0 - 6.4;
    frameBox(m, f, 100.6, 118.4, v1, v0, y0, floor, CONCRETE);
    const shed = new CladWall(m, f, 118.4, v1, -1, 0, 0, -1, 17.8);
    shed.metal(5.6, 17.8, floor, floor + 3.2, GREY); shed.done();
    const end = new CladWall(m, f, 100.6, v1, 0, 1, -1, 0, 6.4);
    end.metal(0, 6.4, floor, floor + 3.2, GREY); end.done();
    frameBox(m, f, 100.2, 118.8, v1 - 0.7, v0, floor + 3.2, floor + 3.45, STEEL);
    for (const u of [112.6, 115.5, 118.2]) frameBox(m, f, u - 0.08, u + 0.08, v1, v1 + 0.16, floor, floor + 3.2, GREY);
    m.quad(f.P(112.8, v1 + 0.6, floor), f.P(118.4, v1 + 0.6, floor), f.P(118.4, v1 + 0.6, floor + 3.2), f.P(112.8, v1 + 0.6, floor + 3.2), DARK, f.N(0, -1, 0));
    // the gate
    frameBox(m, f, 97.2, 97.5, v1 - 2, v0, y0, floor + 3.8, GREY); frameBox(m, f, 100.3, 100.6, v1 - 2, v0, y0, floor + 3.8, GREY);
    frameBox(m, f, 97.2, 100.6, v1 - 2, v0, floor + 3.2, floor + 3.8, GREY); frameBox(m, f, 97.5, 100.3, v1 - 1, v0, y0, floor, CONCRETE);
    frameBox(m, f, 97.5, 100.3, v0 - 0.4, v0 - 0.3, floor, floor + 3.2, DARK);
    // stairs to the staff door
    const g = by(95.5);
    for (let i = 0; i < 5; i++) frameBox(m, f, 94.2, 97, v0 - 1.4 - i * 0.3, v0, y0, g + 0.9 - i * 0.18, STEEL);
}

/** (u, v) in the site's own frame of a world point. */
function local(s: Site, p: V3): [number, number] {
    const dx = p[0] - s.f.cx, dz = p[2] - s.f.cz;
    return [dx * s.f.c + dz * s.f.s, -dx * s.f.s + dz * s.f.c];
}

type C = CanvasRenderingContext2D;
const text = (c: C, t: string, x: number, y: number, px: number, font = '800 {} Helvetica, Arial, sans-serif', max?: number) => { c.font = font.replace('{}', `${px}px`); c.fillText(t, x, y, max); };
const centre = (c: C) => { c.textAlign = 'center'; c.textBaseline = 'middle'; };

const JEM_FIX = { bg: '#c8262b', draw: (c: C, w: number, h: number) => {
    centre(c); c.fillStyle = '#ffffff';
    text(c, 'jem & fix', w / 2, h * 0.4, h * 0.56, '900 {} "Arial Rounded MT Bold", Helvetica, Arial, sans-serif', w * 0.86);
    text(c, 'LÅGPRIS BYGGMARKNAD', w / 2, h * 0.83, h * 0.19, undefined, w * 0.86);
} };
const IITTALA = { bg: '#232427', draw: (c: C, w: number, h: number) => {
    centre(c); c.fillStyle = '#f2f1ee';
    c.beginPath(); c.arc(w * 0.17, h * 0.42, h * 0.17, 0, Math.PI * 2); c.fillStyle = '#c8262b'; c.fill();
    c.fillStyle = '#f2f1ee';
    text(c, 'i', w * 0.17, h * 0.43, h * 0.26); text(c, 'iittala', w * 0.58, h * 0.4, h * 0.34, '600 {} Helvetica, Arial, sans-serif');
    text(c, 'outlet', w * 0.5, h * 0.8, h * 0.2, '500 {} Helvetica, Arial, sans-serif');
} };
const APOTEK = { draw: (c: C, w: number, h: number) => {
    c.fillStyle = '#ee7f2d';
    c.beginPath();
    for (const [i, [x, y]] of ([[0.04, 0.3], [0.1, 0.52], [0.15, 0.14], [0.2, 0.52], [0.26, 0.3], [0.23, 0.82], [0.07, 0.82]] as const).entries()) (i ? c.lineTo(w * x, h * y) : c.moveTo(w * x, h * y));
    c.fill();
    centre(c); c.fillStyle = '#44474b';
    text(c, 'APOTEK', w * 0.63, h * 0.54, h * 0.66, '500 {} "Gill Sans", "Trebuchet MS", sans-serif', w * 0.7);
} };
/** The round dark red sign under the pharmacy's: too far off in the picture to read. */
const ROUND = { draw: (c: C, w: number, h: number) => {
    c.fillStyle = '#9c1f2e'; c.beginPath(); c.arc(w / 2, h / 2, w * 0.48, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#d9929a'; c.lineWidth = w * 0.02; c.beginPath(); c.arc(w / 2, h / 2, w * 0.34, 0, Math.PI * 2); c.stroke();
} };
const ANIMALIX = { draw: (c: C, w: number, h: number) => {
    c.strokeStyle = '#4a4e52'; c.lineWidth = w * 0.025;
    c.beginPath(); c.arc(w / 2, h / 2, w * 0.46, 0, Math.PI * 2); c.stroke();
    c.fillStyle = '#4a4e52';
    for (const [x, y, r] of [[0.36, 0.3, 0.09], [0.6, 0.24, 0.07], [0.68, 0.74, 0.1], [0.4, 0.76, 0.08]]) { c.beginPath(); c.arc(w * x, h * y, w * r, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#e6e5e1'; c.fillRect(w * 0.04, h * 0.4, w * 0.92, h * 0.24);
    centre(c); c.fillStyle = '#3d4145'; text(c, 'Animalix', w / 2, h * 0.52, h * 0.22, 'italic 700 {} "Brush Script MT", Georgia, serif', w * 0.9);
} };

export default row;
