// Norra Esplanaden 1: the red brick house on the corner of Södra Parkgatan, from about 1900: two tall
// storeys with segmental windows in pale brick, a toothed cornice, red sheet-metal roofs and a
// round turret with a domed cap on the corner. Lenas Hudvård is inside. See refs.md.
import { type CladWall, FacadeStyle, boxDormer, cylinder, downpipe, gableRoof, glaze, wallFan, type V3 } from '@elmhood/town-kit';
import { type House, chimney, col, detail, seedAt, spread, stoop } from '../../kit.tsx';

const BRICK = col('#9c5644'), PALE = col('#cdbd9f'), GRANITE = col('#85817c'), FRAME = col('#d9dde0'), ROOF = col('#8f4033'), TRIM = col('#b9ad98'), GLASS = col('#1a1e21'), PIPE = col('#8c382c'), DOOR = col('#5a3a2c'), WOOD = col('#6d5646');
const FL = 1.15, S = 3.65, EAVE = 8.6, PITCH = 0.62;

export default detail('Norra Esplanaden 1', (h) => {
    const us = h.ring.map((p) => p[0]), vs = h.ring.map((p) => p[1]);
    const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs);
    const uw = -2.5, vm = 2.8;                     // the wing's inner wall, the main house's back wall
    for (const w of h.walls) face(h, w);
    const door = h.near(236.06, 4.47);
    {
        const { w, a } = door, y = 0.6;
        w.door(a, y, 1.25, 2.5, { colour: DOOR, casing: PALE, casingW: 0.16, glazed: 0.45, crown: true, double: true });
        stoop(h, w, a, y, 2.0, GRANITE, 0.9);
        h.signs.on(w, a + 1.9, 2.2, 1.5, 0.42, 0.04, { text: 'Lenas Hudvård', bg: '#f4efe6', fg: '#5c3b46', font: 'Georgia, serif', italic: true, weight: '600' });
    }
    // the roofs: along Södra Parkgatan, and over the wing along Norra Esplanaden
    const W = (vm - v0) / 2, vc = (vm + v0) / 2, main = { u0, u1, W, eave: EAVE + 0.12, ridge: EAVE + 0.12 + W * PITCH, over: 0.45, gableOver: [0.1, 0.35] as [number, number], thick: 0.18, colour: ROOF, under: TRIM, fascia: ROOF };
    gableRoof(h.m, h.f.sub(0, vc, 0), main);
    const Ww = (uw - u0) / 2, uc = (uw + u0) / 2;
    const wf = h.f.sub(uc, vc, Math.PI / 2);
    gableRoof(h.m, wf, { ...main, u0: -W, u1: v1 - vc, W: Ww, ridge: EAVE + 0.12 + Ww * PITCH, gableOver: [0.1, 0.35] });
    gableBrick(h, [[u1, v0], [u1, vm]], main.ridge - 0.2);
    gableBrick(h, [[u0, v0], [u0, vm]], main.ridge - 0.2);
    gableBrick(h, [[uw, v1], [u0, v1]], EAVE + Ww * PITCH - 0.1);
    gableBrick(h, [[u0, v0], [uw, v0]], EAVE + Ww * PITCH - 0.1);
    // a dormer each way, and the chimneys
    for (const w of h.walls) {
        if (w.len < 15) continue;
        for (const a of w.nv < -0.9 ? [w.len * 0.36, w.len * 0.62] : [w.len * 0.36]) {
            const d = boxDormer(h.m, h.f, w, a, 1.7, EAVE + 0.9, 1.55, PITCH, 1.1, ROOF, ROOF);
            d.window(0.85, EAVE + 1.25, 1.1, 1.0, { casing: FRAME, sash: FRAME, casingW: 0.08, crown: false, sashes: 2, transom: null });
            d.done();
        }
    }
    for (const u of [-1, 7]) chimney(h, u, vc + 0.6, main.ridge - 0.9, main.ridge + 1.1, BRICK);
    chimney(h, uc, 5, EAVE + Ww * PITCH - 0.8, EAVE + Ww * PITCH + 1, BRICK);
    turret(h, u0 + 0.7, v0 + 0.7);
});

/** Granite, two storeys of brick, pale corners and bands, the toothed cornice, segmental windows. */
function face(h: House, w: CladWall) {
    const L = w.len;
    w.plain(0, L, h.low, FL - 0.35, GRANITE);
    w.block(0, L, FL - 0.35, FL - 0.2, 0, 0.06, PALE);
    w.brick(0, L, FL - 0.35, EAVE, BRICK);
    w.block(0, L, FL + S - 0.45, FL + S - 0.2, 0, 0.05, BRICK);
    w.block(0, L, EAVE - 0.75, EAVE - 0.62, 0, 0.06, PALE);
    w.block(0, L, EAVE - 0.28, EAVE, 0, 0.22, BRICK);
    for (let a = 0.15; a < L - 0.2; a += 0.42) w.block(a, a + 0.2, EAVE - 0.5, EAVE - 0.28, 0, 0.14, PALE);
    // quoins
    for (let y = FL - 0.1, i = 0; y < EAVE - 1; y += 0.32, i++) {
        const q = i % 2 ? 0.3 : 0.45;
        w.rect(0, q, y, y + 0.28, 0.02, PALE);
        w.rect(L - q, L, y, y + 0.28, 0.02, PALE);
    }
    if (L < 4) return;
    const d = h.near(236.06, 4.47);
    for (const a of spread(0.9, L - 0.9, 2.75)) {
        for (let k = 0; k < 2; k++) {
            if (k === 0 && d.w === w && Math.abs(d.a - a) < 1.5) continue;
            arched(w, a, FL + 0.75 + k * S, 1.2, 1.75);
        }
        const g = h.gnd(w, a) + 0.18;
        if (g + 0.5 < FL - 0.4) glaze(w, a, g, 0.8, 0.45, { frame: FRAME, cols: 2, depth: 0.08, seed: 0.2 });
    }
    downpipe(w, 0.55, h.gnd(w, 0.5) + 0.1, EAVE - 0.3, PIPE);
}

/** A tall window under a flat arch, all in pale brick. */
function arched(w: CladWall, a: number, y: number, wd: number, ht: number) {
    const top = y + ht, hw = wd / 2, rise = 0.22, R = (hw * hw + rise * rise) / (2 * rise), t = Math.asin(hw / R);
    w.rect(a - hw - 0.2, a + hw + 0.2, y, top, 0.02, PALE);
    wallFan(w, a, top + rise - (R + 0.22) + 0.22, R + 0.22, Math.PI / 2 - t * 1.12, Math.PI / 2 + t * 1.12, 0.021, PALE, 6);
    wallFan(w, a, top + rise - R, R, Math.PI / 2 - t, Math.PI / 2 + t, 0.03, GLASS, 6);
    w.pane(a - hw, a + hw, y, top, 0.035, seedAt(w, a, y));
    for (const [p, q, y0, y1] of [[-hw, -hw + 0.06, y, top], [hw - 0.06, hw, y, top], [-0.035, 0.035, y, top + rise - 0.03], [-hw, hw, y, y + 0.06], [-hw, hw, y + ht * 0.66, y + ht * 0.66 + 0.06]]) w.rect(a + p, a + q, y0, y1, 0.045, FRAME);
    w.block(a - hw - 0.26, a + hw + 0.26, y - 0.14, y, 0, 0.1, PALE);
}

/** The brick of a gable over the wall from p to q (facing left of that way), up to its ridge. */
function gableBrick(h: House, [p, q]: [[number, number], [number, number]], ridge: number) {
    const w = h.wall(p, q), m = w.len / 2;
    // the pair of points may run either way round: face out of the house
    const at = (a: number, y: number): V3 => w.at(a, y, 0);
    const c = Math.hypot(...w.uv(m, 1)) > Math.hypot(...w.uv(m, -1)) ? 1 : -1;
    const n: V3 = [w.n[0] * c, 0, w.n[2] * c];
    const fv = (a: number, y: number) => [a, y, 100, -1, FacadeStyle.Brick, 3, ridge + 1, 0.5] as const;
    h.m.tri(at(0, EAVE), at(w.len, EAVE), at(m, ridge), BRICK, n, fv(0, EAVE), fv(w.len, EAVE), fv(m, ridge));
}

/** The corner turret: a short round drum over the eaves, its red cap and a spike. */
function turret(h: House, u: number, v: number) {
    const R = 1.55, y0 = EAVE - 0.2, y1 = EAVE + 1.5, N = 12;
    cylinder(h.m, h.f, u, v, R, y0, y1, 0, Math.PI * 2, BRICK, N);
    cylinder(h.m, h.f, u, v, R + 0.15, y1, y1 + 0.18, 0, Math.PI * 2, PALE, N);
    const prof: [number, number][] = [[R + 0.2, y1 + 0.18], [R + 0.02, y1 + 0.9], [R - 0.3, y1 + 1.7], [R - 0.8, y1 + 2.35], [0.3, y1 + 2.7], [0.16, y1 + 3.1], [0, y1 + 3.5]];
    for (let k = 0; k + 1 < prof.length; k++) for (let i = 0; i < N; i++) {
        const [r0, a0] = prof[k], [r1, a1] = prof[k + 1], t0 = (i / N) * Math.PI * 2, t1 = ((i + 1) / N) * Math.PI * 2, tm = (t0 + t1) / 2;
        const P = (r: number, t: number, y: number): V3 => h.f.P(u + Math.cos(t) * r, v + Math.sin(t) * r, y);
        const n = h.f.N(Math.cos(tm) * (a1 - a0), Math.sin(tm) * (a1 - a0), r0 - r1);
        if (r1 < 0.01) h.m.tri(P(r0, t0, a0), P(r0, t1, a0), P(0, 0, a1), ROOF, n);
        else h.m.quad(P(r0, t0, a0), P(r0, t1, a0), P(r1, t1, a1), P(r1, t0, a1), ROOF, n);
    }
    cylinder(h.m, h.f, u, v, 0.03, y1 + 3.4, y1 + 4.5, 0, Math.PI * 2, WOOD, 5);
    // small windows round the drum
    for (let i = 0; i < 5; i++) {
        const t = Math.PI * (0.8 + i * 0.22);
        const c: [number, number] = [u + Math.cos(t) * (R + 0.01), v + Math.sin(t) * (R + 0.01)], s: [number, number] = [-Math.sin(t) * 0.3, Math.cos(t) * 0.3];
        const n = h.f.N(Math.cos(t), Math.sin(t), 0);
        h.m.quad(h.f.P(c[0] - s[0], c[1] - s[1], y0 + 0.5), h.f.P(c[0] + s[0], c[1] + s[1], y0 + 0.5), h.f.P(c[0] + s[0], c[1] + s[1], y1 - 0.2), h.f.P(c[0] - s[0], c[1] - s[1], y1 - 0.2), GLASS, n);
    }
}
