// Södra Esplanaden 2A: the brick block on the south side of Stortorget, between Norra Esplanaden and
// Linnégatan. Three storeys with bands of windows and a dark mansard along Södra Torggatan, cream
// balconies behind, a row of low shops along Norra Esplanaden. Time, A&M Barber, Saving Ma, Röda
// Korset and Smålänningen to the square, Salong Nedal and Securitas on the sides. See refs.md.
import { type CladWall, FacadeStyle, boxDormer, downpipe, flatRoof, frameBox, glaze, type V3 } from '@elmhood/town-kit';
import { type House, type UV, chimney, col, detail, seedAt, shopDoor, shopWindows, spread } from '../../kit.tsx';

const BRICK = col('#97503a'), CREAM = col('#d3c9a8'), WHITE = col('#e4e1d8'), DARK = col('#3a3d41'), BLACK = col('#26282b'), FRAME = col('#c9cbca'), METAL = col('#5b6066'), CLAD = col('#33363a'), ROOF = col('#6a6d70'), GREY = col('#8b8e8f'), CONCRETE = col('#b9b4a8');
// the main house along Södra Torggatan: its back wall, the eaves, the mansard
const VB = -6.1, EAVE = 9.2, KNEE = 12.2, RIDGE = 13.2, INSET = 1.4;
const FASCIA0 = 1.95, FASCIA1 = 2.65;

export default detail('Södra Esplanaden 2A', (h) => {
    const { m, f } = h;
    const u0 = Math.min(...h.ring.map((p) => p[0])), u1 = Math.max(...h.ring.map((p) => p[0])), v0 = Math.min(...h.ring.map((p) => p[1]));
    const north = h.facing(0, -1), east = h.facing(1, 0), west = h.facing(-1, 0);

    square(h, north);
    // the brick gable to Norra Esplanaden, from the low shops to the corner
    const split = 10.4 - VB;
    brickEnd(h, east, split);
    lowShops(h, east, split);

    // the back of the main house: cream, with balconies from end to end on the top floor
    const back = h.wall([-11, VB], [u1, VB]);
    back.plain(0, back.len, 2.8, EAVE, CREAM);
    for (const a of spread(0.4, back.len - 0.4, 4.4)) {
        glaze(back, a - 0.6, 4.1, 1.5, 1.3, { frame: FRAME, cols: 2, seed: seedAt(back, a, 4) });
        glaze(back, a + 1.2, 4.1, 0.9, 1.3, { frame: FRAME, seed: seedAt(back, a + 1.2, 4) });
        glaze(back, a - 0.7, 6.3, 2.0, 2.15, { frame: BLACK, cols: 2, seed: seedAt(back, a, 6) });
        glaze(back, a + 1.2, 7.0, 1.1, 1.4, { frame: FRAME, seed: seedAt(back, a + 1.2, 6) });
        back.block(a + 2.12, a + 2.2, 6.1, 8.8, 0, 1.35, WHITE);
    }
    back.block(0.5, back.len, 5.95, 6.12, 0, 1.5, CONCRETE);
    back.block(0.5, back.len, 6.12, 7.15, 1.42, 1.5, WHITE);
    back.block(back.len - 0.06, back.len, 6.12, 7.15, 0, 1.5, WHITE);
    back.block(0, back.len, EAVE - 0.35, EAVE, 0, 0.5, WHITE);

    // the wing along Linnégatan: two storeys of brick under a flat roof
    const VW = 11.7, UW = -11, HW = 6.1;
    const inner = h.wall([UW, VW], [UW, VB]), end = h.wall([u0, VW], [UW, VW]);
    west.brick(0, VB - v0, 0, EAVE, BRICK);
    west.brick(VB - v0, west.len, 0, HW, BRICK);
    west.plain(0, west.len, h.low, 0, DARK);
    const sec = h.near(145.99, 1.39, [west]).a;
    for (const a of spread(0.6, west.len - 0.6, 3.6)) {
        for (const y of [3.2, 6.3]) if (y < 6 || a < VB - v0) glaze(west, a, y, 2.2, 1.5, { frame: FRAME, cols: 3, seed: seedAt(west, a, y) });
        const g = h.gnd(west, a);
        if (Math.abs(a - sec) > 1.9) glaze(west, a, Math.max(g + 0.7, -0.9), 2.2, 1.4, { frame: BLACK, cols: 2, seed: seedAt(west, a, 0) });
    }
    shopDoor(h, west, sec, h.gnd(west, sec, 0.8) + 2.5, BLACK);
    west.block(sec - 1.4, sec + 1.4, h.gnd(west, sec) + 2.62, h.gnd(west, sec) + 2.76, 0, 1.0, DARK);
    h.signs.on(west, sec, h.gnd(west, sec) + 2.85, 2.4, 0.5, 0.05, { text: 'SECURITAS', bg: '#f2f2f0', fg: '#1d2b4c', dot: '#c8242b' });
    for (const w of [inner, end]) {
        w.plain(0, w.len, h.low, HW, CREAM);
        for (const a of spread(0.8, w.len - 0.8, 3.2)) glaze(w, a, 3.6, 1.6, 1.3, { frame: FRAME, cols: 2, seed: seedAt(w, a, 3) });
    }
    for (const a of spread(0.8, end.len - 0.8, 3.2)) glaze(end, a, 0.4, 1.6, 1.3, { frame: FRAME, cols: 2, seed: seedAt(end, a, 0) });
    slab(h, [[u0, VB], [UW, VB], [UW, VW], [u0, VW]], HW);

    // the low part in the courtyard and along Norra Esplanaden
    const LOW = 3.15;
    const yard = [...h.walls].filter((w) => w !== north && w !== east && w !== west && !(w.uv(w.len / 2)[0] < UW && w.nv > 0.9));
    for (const w of yard) {
        w.plain(0, w.len, h.low, LOW, GREY);
        if (w.len > 6) {
            const d = w.len * 0.3, g = h.gnd(w, d) + 0.1;
            w.door(d, g, 1.1, 2.1, { colour: DARK, casing: GREY, crown: false });
            for (const a of spread(w.len * 0.3 + 1.4, w.len - 0.5, 3)) glaze(w, a, 1.4, 1.5, 0.9, { frame: FRAME, cols: 2, seed: seedAt(w, a, 1) });
        }
    }
    slab(h, [[UW, VB], [u1, VB], [u1, 10.4], [2.9, 10.4], [2.9, 19.1], [-4.5, 19.1], [-4.5, VW], [UW, VW]], LOW);
    for (const [u, v] of [[0, 2], [8, 4], [16, -1]]) frameBox(m, f, u - 0.6, u + 0.6, v - 0.45, v + 0.45, LOW, LOW + 0.9, METAL);

    mansardRoof(h, u0, u1, v0, north, back);
});

/** Södra Torggatan: shops under a dark fascia, two storeys of brick with bands of windows. */
function square(h: House, w: CladWall) {
    const L = w.len;
    w.plain(0, L, h.low, FASCIA1, DARK);
    w.brick(0, L, FASCIA1, EAVE, BRICK);
    w.block(0, L + 0.6, FASCIA0, FASCIA1, 0, 0.7, BLACK);
    w.block(0, L + 0.6, FASCIA0 - 0.08, FASCIA0, 0, 0.75, WHITE);
    const shops: [x: number, z: number, text: string, bg: string, fg: string, wd: number][] = [
        [189.8, -4.02, 'TIME Tobak · Spel · Godis', '#1f3f7a', '#ffffff', 6.4],
        [179.53, -6.13, 'A&M BARBER', '#17181a', '#e7c15a', 5],
        [172.31, -7.62, 'SAVING MA', '#1c6b3c', '#fff6d8', 5.4],
        [162.81, -9.58, 'RÖDA KORSET', '#f4f3ef', '#c3202a', 5.2],
        [153.12, -11.57, 'Smålänningen', '#f4f3ef', '#174a84', 5.6],
    ];
    const doors = shops.map(([x, z, text, bg, fg, wd]) => {
        const a = h.near(x, z, [w]).a, g = h.gnd(w, a, 0.8);
        shopDoor(h, w, a, g + 2.7, BLACK);
        h.signs.on(w, Math.max(wd / 2 + 0.2, Math.min(L - wd / 2, a)), FASCIA0 + 0.05, wd, 0.6, 0.72, { text, bg, fg, dot: text === 'RÖDA KORSET' ? '#c3202a' : undefined });
        return a;
    });
    // glass between brick piers, following the pavement down the street
    const n = 10, b = L / n;
    for (let i = 0; i < n; i++) {
        const a0 = i * b + 0.3, a1 = (i + 1) * b - 0.3, top = Math.min(FASCIA0 - 0.12, h.gnd(w, a0) + 3, h.gnd(w, a1) + 3);
        shopWindows(h, w, a0, a1, top, BLACK, { bay: 2.2, doors });
        if (!doors.some((d) => Math.abs(d - i * b) < 0.9)) w.block(i * b, i * b + 0.5, h.low, FASCIA0, 0, 0.06, BRICK);
        for (const y of [3.5, 6.5]) ribbon(w, a0 + b / 2 - 0.3, y, 3.4, 3);
    }
    for (const a of [0.15, L / 2, L - 0.15]) downpipe(w, a, FASCIA1 + 0.1, EAVE, CLAD);
}

/** Three windows side by side over a dark panel. */
function ribbon(w: CladWall, a: number, y: number, wd: number, cols: number) {
    glaze(w, a, y, wd, 1.55, { frame: FRAME, cols, depth: 0.12, fw: 0.05, seed: seedAt(w, a, y) });
    w.block(a - wd / 2, a + wd / 2, y - 0.75, y - 0.02, 0, 0.04, CLAD);
}

/** The brick end wall: dark below, bands of windows towards the square's corner. */
function brickEnd(h: House, w: CladWall, a0: number) {
    const L = w.len;
    w.plain(a0, L, h.low, FASCIA1, DARK);
    w.brick(a0, L, FASCIA1, EAVE, BRICK);
    w.block(a0, L, FASCIA0, FASCIA1, 0, 0.5, WHITE);
    w.block(a0, L, FASCIA0 - 0.1, FASCIA0, 0, 0.52, BLACK);
    for (const y of [3.5, 6.5]) { ribbon(w, L - 2.3, y, 3.4, 3); ribbon(w, a0 + 3.4, y, 2.2, 2); }
    // posters on the dark wall by the corner, a yellow parcel sign over them
    for (let i = 0; i < 4; i++) {
        const a = L - 1.4 - i * 1.25, y = h.gnd(w, a) + 0.95;
        w.block(a - 0.35, a + 0.35, y, y + 1.0, 0, 0.03, WHITE);
        w.rect(a - 0.29, a + 0.29, y + 0.06, y + 0.94, 0.035, col(['#b7402f', '#d9c07a', '#5b7f8f', '#c98a7a'][i]));
    }
    h.signs.on(w, L - 4.6, 2.95, 1.5, 0.42, 0.06, { text: 'Paket', bg: '#f5c518', fg: '#b3161d' });
    // the dark end of the mansard, a band of windows in it
    const at = (a: number, y: number): V3 => w.at(a, y, 0.01);
    const d = L - a0, pts: [number, number][] = [[a0, EAVE], [L, EAVE], [L - INSET, KNEE], [a0 + d / 2, RIDGE], [a0 + INSET, KNEE]];
    const fv = (a: number, y: number) => [a, y, 1, -1, FacadeStyle.Industrial, 3, 1000, 0.4] as const;
    for (let i = 1; i + 1 < pts.length; i++) h.m.tri(at(...pts[0]), at(...pts[i]), at(...pts[i + 1]), CLAD, w.n, fv(...pts[0]), fv(...pts[i]), fv(...pts[i + 1]));
    for (let i = 0; i < 6; i++) {
        const a = a0 + 2.2 + i * 1.5;
        w.pane(a, a + 1.25, EAVE + 0.55, EAVE + 1.85, 0.05, seedAt(w, a, 9));
        for (const x of [a - 0.06, a + 1.25]) w.rect(x, x + 0.06, EAVE + 0.5, EAVE + 1.9, 0.06, FRAME);
        for (const y of [EAVE + 0.49, EAVE + 1.85]) w.rect(a - 0.06, a + 1.31, y, y + 0.06, 0.06, FRAME);
    }
}

/** The low shops along Norra Esplanaden: the empty restaurant, Salong Nedal, a blank dark piece. */
function lowShops(h: House, w: CladWall, a1: number) {
    const G = 2.15, TOP = 3.15;
    w.plain(0, a1, h.low, TOP, DARK);
    w.block(0, 0.35, h.low, TOP, 0, 0.1, CREAM);
    const nedal = 11.0;
    shopDoor(h, w, nedal, G, WHITE);
    shopWindows(h, w, 9.6, 14.6, G, WHITE, { bay: 2.4, riser: 0.55, doors: [nedal] });
    // the restaurant is closed, so its door is drawn as glass
    glaze(w, 5.2, h.gnd(w, 5.2) + 0.1, 1.7, G - h.gnd(w, 5.2) - 0.1, { frame: BLACK, cols: 2, seed: 0.1 });
    for (const a of [1.5, 3.4, 7.0, 8.4]) { const y = h.gnd(w, a) + 0.75; glaze(w, a, y, a > 8 ? 1.0 : 1.6, G - y, { frame: BLACK, seed: 0.1 }); }
    w.block(0.35, 9.2, G + 0.1, TOP, 0, 0.12, WHITE);
    w.block(9.2, 14.8, G + 0.1, TOP, 0, 0.14, WHITE);
    w.block(0.35, a1, TOP - 0.06, TOP + 0.12, 0, 0.3, CLAD);
    h.signs.on(w, 4.8, G + 0.15, 8.2, 0.82, 0.13, { text: 'A&O  Lunch och Fest', fg: '#3d4650', bg: '#eceae2', font: 'Georgia, serif', weight: '600' });
    h.signs.on(w, 12, G + 0.4, 5.2, 0.56, 0.15, { text: 'Salong Nedal', fg: '#c01f2c', bg: '#f1efe9' });
    h.signs.on(w, 12, G + 0.14, 5.2, 0.26, 0.15, { text: 'DAM & HERR', fg: '#222222', bg: '#f1efe9' });
    // a heat pump in the dark corner
    w.block(15, 15.95, 1.5, 2.15, 0.02, 0.35, WHITE);
    w.rect(15.1, 15.65, 1.58, 2.07, 0.36, METAL);
}

/** A flat roof with a thin edge over a ring, wound either way. */
function slab(h: House, ring: UV[], top: number) {
    let area = 0;
    ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; area += p[0] * q[1] - q[0] * p[1]; });
    flatRoof(h.m, h.f, area > 0 ? [...ring].reverse() : ring, top, 0.12, 0.14, ROOF, CLAD, CLAD);
}

/** The mansard along Södra Torggatan: steep dark metal with dormers, a low ridge over it. */
function mansardRoof(h: House, u0: number, u1: number, v0: number, north: CladWall, back: CladWall) {
    const { m, f } = h, vc = (v0 + VB) / 2, k = (KNEE - EAVE) / INSET;
    const line: [number, number][] = [[VB + 0.35, EAVE - 0.05], [VB - INSET, KNEE], [vc, RIDGE], [v0 + INSET, KNEE], [v0 - 0.35, EAVE - 0.05]];
    for (let i = 0; i + 1 < line.length; i++) {
        const [va, ya] = line[i], [vb, yb] = line[i + 1];
        const flip = i < 2 ? 1 : -1;
        m.quad(f.P(u0, va, ya), f.P(u1, va, ya), f.P(u1, vb, yb), f.P(u0, vb, yb), METAL, f.N(0, flip * Math.abs(yb - ya), Math.abs(vb - va)));
    }
    for (const [v, y] of [[VB + 0.35, EAVE - 0.05], [v0 - 0.35, EAVE - 0.05]] as const) frameBox(m, f, u0, u1, v - 0.04, v + 0.04, y - 0.28, y + 0.02, WHITE);
    // the west end
    const pts: V3[] = line.map(([v, y]) => f.P(u0, v, y));
    for (let i = 1; i + 1 < pts.length; i++) m.tri(pts[0], pts[i], pts[i + 1], CLAD, f.N(-1, 0, 0));
    for (const w of [north, back]) for (const a of spread(2, w.len - 2, 5.6)) {
        const d = boxDormer(m, f, w, a, 1.7, EAVE + 0.75, 1.6, k, 0.15, CLAD, CLAD);
        glaze(d, 0.85, EAVE + 0.95, 1.4, 1.15, { frame: WHITE, cols: 2, depth: 0.05, seed: seedAt(w, a, 10) });
        d.done();
    }
    for (const u of [-16, -4, 9, 20]) chimney(h, u, vc + 1.5, RIDGE - 0.4, RIDGE + 1.1, CLAD, 0.5, 0.4);
}
