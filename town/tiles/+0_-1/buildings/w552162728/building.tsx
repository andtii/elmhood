// Missionskyrkan, Linnégatan 8: a yellow church with a dark spire at its north-east corner, and the
// pale grey parish hall joined to it on the south, its gable to the car park. See refs.md.
import { type CladWall, FacadeStyle, archWindow, downpipe, flatRoof, frameBox, gableRoof, glaze, wallFan, type V3 } from '@elmhood/town-kit';
import { type House, STONE, col, detail, seedAt, spread, stoop } from '../../kit.tsx';

const YELLOW = col('#d6b878'), CREAM = col('#ece3cd'), RUST = col('#9a5a35'), SLATE = col('#34373c'), BOARDS = col('#d3d4cf'), WHITE = col('#f1f0ea'), GLASS = col('#1b2126'), DARK = col('#4a3527'), METAL = col('#3f4347');
const EAVE = 4.6, HALL = 3.0;
// the frame: u to the south, v to the west. The nave lies north, the hall south, a link between
const TOWER = { u: -13.95, v: -7.9, s: 4.8 }, TOP = 12.4, SPIRE = 22.5;

export default detail('Missionskyrkan', (h) => {
    const { m, f } = h;
    for (const w of h.walls) {
        const [u, v] = w.uv(w.len / 2, -0.3);
        if (u < -7.8) nave(h, w, v < -8.6); else if (u > 7.3) hall(h, w); else link(h, w);
    }
    // the nave's roof, ridge east to west
    const c = (-18.8 - 8.0) / 2, W = (18.8 - 8.0) / 2, ridge = EAVE + W * 0.95;
    const nf = f.sub(c, 0.95, Math.PI / 2);
    gableRoof(m, nf, { u0: -9.65, u1: 9.7, W, eave: EAVE, ridge, over: 0.4, gableOver: [0.3, 0.3], thick: 0.16, colour: SLATE, under: CREAM, fascia: CREAM, steps: 0.7 });
    for (const s of [-1, 1]) {
        const at = (p: number, y: number): V3 => nf.P(s < 0 ? -9.65 : 9.7, p, y), fv = (p: number, y: number) => [p + 50, y + 10, 1, -1, FacadeStyle.Office, 3, 1000, 0.4] as const;
        m.tri(at(-W, EAVE), at(W, EAVE), at(0, ridge - 0.1), YELLOW, nf.N(s, 0, 0), fv(-W, EAVE), fv(W, EAVE), fv(0, ridge));
    }
    // the hall's roof, ridge east to west; the link's is flat
    const hw = (18.8 - 7.35) / 2, hc = (18.8 + 7.35) / 2, hr = HALL + hw * 0.55, hf = f.sub(hc, 0.65, Math.PI / 2);
    gableRoof(m, hf, { u0: -8.95, u1: 8.95, W: hw, eave: HALL, ridge: hr, over: 0.5, gableOver: [0.45, 0.45], thick: 0.16, colour: SLATE, under: WHITE, fascia: WHITE, steps: 0.8 });
    const gable = h.near(111.33, 99.99).w;
    for (const s of [-1, 1]) {
        const at = (p: number, y: number): V3 => hf.P(s * 8.95, p, y), fv = (p: number, y: number) => [p + 50, y, 100, -1, FacadeStyle.Boards, 3, hr, 0.4] as const;
        m.tri(at(-hw, HALL), at(hw, HALL), at(0, hr - 0.1), BOARDS, hf.N(s, 0, 0), fv(-hw, HALL), fv(hw, HALL), fv(0, hr));
    }
    h.signs.on(gable, gable.len / 2, HALL + 0.75, 4.4, 0.55, 0.12, { text: 'MISSIONSKYRKAN', fg: '#2d3034' });
    flatRoof(m, f, [[-8.2, -2.7], [-8.2, 9.5], [7.35, 9.5], [7.35, -2.7]], 3.4, 0.3, 0.2, METAL, WHITE, WHITE);
    tower(h);
});

/** Yellow render on a stone foot, tall round-headed windows. */
function nave(h: House, w: CladWall, east: boolean) {
    w.plain(0, w.len, h.low, 0.2, STONE);
    w.plain(0, w.len, 0.2, EAVE, YELLOW);
    w.block(0, w.len, EAVE - 0.3, EAVE - 0.02, 0, 0.1, CREAM);
    if (w.len < 4 || east && w.len < 6) return;
    for (const a of spread(0.7, w.len - 0.7, 3.2)) archWindow(w, a, 1.0, 1.15, 2.2, { casing: CREAM, sash: WHITE, casingW: 0.12, sashes: 2, transom: 0.5, crown: false, seed: seedAt(w, a, 1) }, CREAM, GLASS);
}

function link(h: House, w: CladWall) {
    w.plain(0, w.len, h.low, 0.1, STONE);
    w.plain(0, w.len, 0.1, 3.4, YELLOW);
    if (w.len < 4) return;
    for (const a of spread(0.6, w.len - 0.6, 2.6)) glaze(w, a, 0.95, 1.7, 1.5, { frame: WHITE, cols: 2, seed: seedAt(w, a, 1) });
}

/** The parish hall: pale boards, white trim, small-paned windows, the glazed door in the east gable. */
function hall(h: House, w: CladWall) {
    w.plain(0, w.len, h.low, 0.15, STONE);
    w.boards(0, w.len, 0.15, HALL, BOARDS, 0.4);
    for (const a of [0, w.len - 0.14]) w.block(a, a + 0.14, 0.15, HALL, 0, 0.04, WHITE);
    if (w.len < 3) return;
    const door = h.near(111.33, 99.99), mine = door.w === w;
    for (const a of spread(0.8, w.len - 0.8, 2.9)) if (!mine || Math.abs(a - door.a) > 1.7) w.window(a, 0.95, 1.3, 1.3, { casing: WHITE, sash: WHITE, casingW: 0.1, sashes: 2, transom: 0.62, crown: false, recess: 0.08, seed: seedAt(w, a, 1) });
    if (!mine) return;
    const y = Math.max(0.2, h.gnd(w, door.a, 1) + 0.12);
    w.door(door.a, y, 1.7, 2.15, { colour: DARK, casing: WHITE, double: true, glazed: 0.7, crown: false });
    stoop(h, w, door.a, y, 2.6, STONE, 1.2);
    w.block(door.a - 1.5, door.a + 1.5, y + 2.4, y + 2.52, 0, 1.3, SLATE);
    for (const s of [-1.4, 1.4]) w.block(door.a + s - 0.06, door.a + s + 0.06, y, y + 2.4, 1.15, 1.27, WHITE);
    downpipe(w, 0.35, 0, HALL - 0.2, WHITE);
}

/** The tower: yellow, a pair of louvred openings under arches on each side, and the spire. */
function tower(h: House) {
    const { m, f } = h, r = TOWER.s / 2, { u, v } = TOWER;
    const ring: [number, number][] = [[u - r, v - r], [u - r, v + r], [u + r, v + r], [u + r, v - r]];
    for (let i = 0; i < 4; i++) {
        const w = h.wall(ring[i], ring[(i + 1) % 4]), c = w.len / 2;
        w.plain(0, w.len, h.low, 0.3, STONE);
        w.plain(0, w.len, 0.3, TOP, YELLOW);
        for (const [y, d] of [[8.2, 0.08], [TOP - 0.35, 0.18], [4.5, 0.06]]) w.block(-d, w.len + d, y, y + 0.3, 0, d, CREAM);
        for (const a of [0, w.len - 0.4]) w.block(a, a + 0.4, 0.3, TOP, 0, 0.05, CREAM);
        for (const a of [c - 0.85, c + 0.85]) {
            w.rect(a - 0.62, a + 0.62, 8.9, 10.6, 0.03, CREAM);
            wallFan(w, a, 10.6, 0.62, 0, Math.PI, 0.03, CREAM, 8);
            w.rect(a - 0.45, a + 0.45, 9.05, 10.6, 0.05, RUST);
            wallFan(w, a, 10.6, 0.45, 0, Math.PI, 0.05, RUST, 8);
            for (let y = 9.15; y < 10.7; y += 0.22) w.block(a - 0.42, a + 0.42, y, y + 0.06, 0.05, 0.1, DARK);
        }
        glaze(w, c, 5.6, 0.7, 1.6, { frame: WHITE, rows: 2, depth: 0.08, seed: 0.2 });
        if (w.nv < -0.9) {
            const y = h.gnd(w, c, 1) + 0.25;
            w.door(c, y, 1.6, 2.5, { colour: DARK, casing: CREAM, casingW: 0.2, double: true, glazed: 0, crown: false, fanlight: 0.4 });
            stoop(h, w, c, y, 2.6, STONE, 0.8);
        }
    }
    // the spire: four sides with a flared foot, and a cross
    const ks: [number, number][] = [[r + 0.35, TOP], [r - 0.35, TOP + 1.1], [0.12, SPIRE]];
    for (let k = 0; k < 2; k++) for (let i = 0; i < 4; i++) {
        const [r0, y0] = ks[k], [r1, y1] = ks[k + 1], q = [[-1, -1], [1, -1], [1, 1], [-1, 1]], a = q[i], b = q[(i + 1) % 4];
        const n = f.N(((a[0] + b[0]) / 2) * (y1 - y0), ((a[1] + b[1]) / 2) * (y1 - y0), r0 - r1);
        m.quad(f.P(u + a[0] * r0, v + a[1] * r0, y0), f.P(u + b[0] * r0, v + b[1] * r0, y0), f.P(u + b[0] * r1, v + b[1] * r1, y1), f.P(u + a[0] * r1, v + a[1] * r1, y1), SLATE, n);
    }
    frameBox(m, f, u - 0.05, u + 0.05, v - 0.05, v + 0.05, SPIRE - 0.3, SPIRE + 1.5, METAL);
    frameBox(m, f, u - 0.4, u + 0.4, v - 0.04, v + 0.04, SPIRE + 0.85, SPIRE + 0.95, METAL);
}
