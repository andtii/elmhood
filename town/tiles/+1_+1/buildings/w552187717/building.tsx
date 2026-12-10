// Kulturhuset Blohmé and Älmhults bibliotek, Skolgatan (OSM w552187717):
//   - the old school (Blohmé): two storeys of red brick, three gables on the lawn side with a round
//     window in each, white windows with small panes, ochre panels between the upper windows of the
//     lower parts, brown tile roofs with yellow barge boards;
//   - the library built on to its north end: low, dark green ribbed cladding over a pale foot, bands
//     of big windows, and a broad red tile roof on deep eaves with two roof lights.
// See refs.md. The generated massing stays as the physics collider.
import { component } from 'sigx';
import { Color } from 'three';
import { frameBox, gableRoof, type GableRoofOptions } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { type CladWall, type UV, Site, clipU, downpipe, flatRoof, glaze, hipRoof, spread, steps, wallFan } from '../../kit.ts';

const C = {
    dark: new Color('#8f5846'), light: new Color('#b0694c'), arch: new Color('#6d3a2b'), granite: new Color('#85817c'), ochre: new Color('#c7a565'),
    white: new Color('#ece9e2'), tiles: new Color('#6b4538'), barge: new Color('#c9a862'), pipe: new Color('#8f6a52'), door: new Color('#e4e0d6'),
    green: new Color('#5b675f'), cream: new Color('#d9d1c0'), beige: new Color('#a99c83'), red: new Color('#a04c34'), eaves: new Color('#5a574f'), steel: new Color('#9aa0a3'),
};
const U_SPLIT = -7.6;                         // the old school lies south of it (u runs south)
const PL = 0.5, UP = 3.5, EAVE = 6.5, RIDGE = 10.4;
const LIB = 4.5, LIB_RIDGE = 7.6;

export default component<BuildingDetailProps>((ctx) => {
    const s = new Site(ctx.props.gen, ctx.props.heightAt);
    const { f, m, low } = s;
    const us = s.ring.map((p) => p[0]), uE = Math.max(...us), uN = Math.min(...us);
    const old = wound(clipU(s.ring, U_SPLIT, uE + 1)), lib = wound(clipU(s.ring, uN - 1, U_SPLIT));

    // ---- the old school ----
    const walls = s.raise(old);
    const front = walls.find((w) => w.nv < -0.9 && w.len > 30)!, back = walls.find((w) => w.nv > 0.9 && w.len > 30)!, end = walls.find((w) => w.nu > 0.9)!;
    const bays: [number, number][] = [[0, 9.2], [18.4, 27.0], [front.len - 9.2, front.len]];       // the gables
    const inBay = (a: number) => bays.findIndex(([p, q]) => a >= p && a <= q);
    const win = (w: CladWall, a: number, y: number, wd: number, h: number) => {
        const lights = Math.max(2, Math.round(wd / 0.72));
        glaze(w, a, y, wd, h, { frame: C.white, cols: lights * 2, rows: 4, fw: 0.1, bar: 0.035, depth: 0.14, sill: C.pipe });
        for (let i = 1; i < lights; i++) { const x = a - wd / 2 + (wd * i) / lights; w.rect(x - 0.05, x + 0.05, y, y + h, -0.1, C.white); }
        w.rect(a - wd / 2, a + wd / 2, y + h * 0.5 - 0.05, y + h * 0.5 + 0.05, -0.1, C.white);
        const t = y + h;
        m.quad(w.at(a - wd / 2 - 0.02, t, 0.02), w.at(a + wd / 2 + 0.02, t, 0.02), w.at(a + wd / 2 + 0.12, t + 0.3, 0.02), w.at(a - wd / 2 - 0.12, t + 0.3, 0.02), C.arch, w.n);
    };
    for (const w of walls) {
        w.plain(0, w.len, low, PL, C.granite);
        w.block(0, w.len, PL - 0.06, PL, 0, 0.05, C.granite);
        if (w !== front) w.brick(0, w.len, PL, EAVE, C.dark);
    }
    let from = 0;
    for (const [p, q] of bays) {
        if (p > from) {
            front.brick(from, p, PL, UP + 0.5, C.light);
            front.plain(from, p, UP + 0.5, EAVE - 0.3, C.ochre);
            front.brick(from, p, EAVE - 0.3, EAVE, C.light);
        }
        front.brick(p, q, PL, EAVE, q === 27.0 ? C.light : C.dark);
        from = q;
    }
    const bloh = s.along(front, 293.02, -473.67);
    const doorAt = bloh > 18.4 && bloh < 27 ? bloh : 22.7;
    bays.forEach(([p, q], i) => {
        const mid = (p + q) / 2;
        if (i === 1) {
            for (const a of [mid - 1.1, mid + 1.1]) win(front, a, UP + 0.75, 1.2, 1.5);
            for (const a of [p + 1.1, q - 1.1]) if (Math.abs(a - doorAt) > 1.8) win(front, a, PL + 0.8, 0.7, 1.5);
        } else for (const a of spread(p + 0.7, q - 0.7, 2.6)) { win(front, a, PL + 0.75, 1.25, 1.85); win(front, a, UP + 0.6, 1.25, 1.85); }
        // the gable, its round window, and its roof back to the ridge
        const apex = RIDGE + (i === 1 ? -0.6 : 0.2), col = i === 1 ? C.light : C.dark;
        front.tri([p, EAVE], [q, EAVE], [mid, apex], col);
        wallFan(front, mid, EAVE + 1.75, 0.5, 0, Math.PI * 2, 0.02, C.arch, 14);
        wallFan(front, mid, EAVE + 1.75, 0.36, 0, Math.PI * 2, 0.04, C.white, 14);
        front.rect(mid - 0.3, mid + 0.3, EAVE + 1.73, EAVE + 1.77, 0.05, C.arch);
        front.rect(mid - 0.02, mid + 0.02, EAVE + 1.45, EAVE + 2.05, 0.05, C.arch);
        const [gu, gv] = front.uv(mid, 0), depth = 7.1;
        gableRoof(m, f.sub(gu, gv + depth / 2, Math.PI / 2), { u0: -depth / 2, u1: depth / 2, W: (q - p) / 2, eave: EAVE + 0.15, ridge: apex + 0.15, over: 0.3, gableOver: [0.35, 0], thick: 0.14, colour: C.tiles, under: C.barge });
    });
    // the parts between: three wide windows a floor, ochre panels between the upper ones
    for (const [p, q] of [[bays[0][1], bays[1][0]], [bays[1][1], bays[2][0]]]) {
        for (const a of spread(p + 0.5, q - 0.5, 2.9)) {
            win(front, a, PL + 0.75, 2.1, 1.85);
            glaze(front, a, UP + 0.65, 2.1, 1.75, { frame: C.white, cols: 6, rows: 4, fw: 0.1, bar: 0.035, depth: 0.1 });
        }
        for (const a of [p + 0.2, q - 0.2]) downpipe(front, a, 0, EAVE, C.pipe);
    }
    // the front door: a pair of white doors in a stone surround
    front.door(doorAt, 0.02, 1.7, 2.3, { colour: C.door, casing: C.granite, casingW: 0.25, double: true, glazed: 0.4, sash: C.white, crown: true, fanlight: 0.45 });
    steps(front, doorAt - 1.6, doorAt + 1.6, s.groundAt(front, doorAt, 1.2), 0.02, C.granite, 0.36, 0.14);
    s.signs.on(front, doorAt, 3.35, 3.4, 0.3, 0.03, { text: 'KULTURHUSET BLOHMÉ', fg: '#efe6cf', font: 'Georgia, serif' });
    for (const a of spread(0.8, back.len - 0.8, 3.1)) { win(back, a, PL + 0.75, 1.5, 1.85); win(back, a, UP + 0.6, 1.5, 1.85); }
    for (const a of spread(1, end.len - 1, 3.1)) { win(end, a, PL + 0.75, 1.3, 1.85); win(end, a, UP + 0.6, 1.3, 1.85); }
    const vF = front.uv(0)[1], vB = back.uv(0)[1], half = (uE - U_SPLIT) / 2;
    const roof: GableRoofOptions = { u0: -half, u1: half, W: (vB - vF) / 2, eave: EAVE, ridge: RIDGE, over: 0.4, gableOver: [0.1, 0.35], colour: C.tiles, under: C.barge };
    gableRoof(m, f.sub((uE + U_SPLIT) / 2, (vB + vF) / 2, 0), roof);
    end.tri([0, EAVE], [end.len, EAVE], [end.len / 2, RIDGE], C.dark);
    const inner = walls.find((w) => w.nu < -0.9 && w.len > 8);                     // above the library's roof
    inner?.tri([0, EAVE], [inner.len, EAVE], [inner.len / 2, RIDGE], C.dark);
    for (const u of [2, 16, 29]) frameBox(m, f, u - 0.45, u + 0.45, 3.4, 4.2, RIDGE - 0.5, RIDGE + 0.9, C.dark);

    // ---- the library ----
    const libWalls = s.raise(lib);
    const { w: entry, a: entryAt } = s.wallBy(301.06, -493.12, libWalls);
    for (const w of libWalls) {
        if (w.nu > 0.9 && Math.abs(w.ou - U_SPLIT) < 0.05 && w.len > 12 && w !== entry) continue;      // against the school
        w.plain(0, w.len, low, 0.15, C.cream);
        w.metal(0, w.len, 0.15, LIB, C.green);
        if (w.len < 4) continue;
        const door = w === entry ? entryAt : -99;
        for (const a of spread(0.8, w.len - 0.8, 4.2)) {
            if (Math.abs(a - door) < 3.1) continue;
            glaze(w, a, 1.05, 3.3, 2.75, { frame: C.beige, cols: 4, rows: 3, fw: 0.12, bar: 0.1, depth: 0.1 });
            const g = s.groundAt(w, a);
            if (g < -0.75) glaze(w, a, g + 0.25, 1.9, -g - 0.35, { frame: C.beige, cols: 2 });
        }
        for (let a = 0.6; a < w.len; a += 1.4) w.block(a - 0.06, a + 0.06, LIB - 0.32, LIB - 0.14, 0, 1.0, C.eaves);      // rafter ends
    }
    {
        const w = entry, a = entryAt, y = s.groundAt(w, a, 0.8) + 0.05;
        w.door(a, y, 1.8, 2.25, { colour: C.beige, casing: C.beige, double: true, glazed: 0.86, sash: C.beige, crown: false, fanlight: 0.5 });
        glaze(w, a + 2.2, y + 0.3, 2.0, 2.4, { frame: C.beige, cols: 2 });
        if (a > 2.4) glaze(w, a - 1.95, y + 0.3, 1.4, 2.4, { frame: C.beige });
        s.signs.on(w, a + 1.2, 3.55, 3.6, 0.5, 1.05, { text: 'BIBLIOTEK', fg: '#f4f2ec', bg: '#3c443f' });
    }
    flatRoof(m, f, lib, LIB - 0.14, 1.1, 0.14, C.red, C.eaves, C.eaves);
    hipRoof(m, f.sub((-7.9 - 32.1) / 2, (-21.8 + 16.9) / 2, Math.PI / 2), { u0: -19.4, u1: 19.4, W: 12.1, eave: LIB + 0.3, ridge: LIB_RIDGE, over: 1.0, colour: C.red, under: C.eaves });
    for (const v of [-11, 3]) {
        const rf = f.sub(-20, v, 0), y0 = LIB_RIDGE - 2.2, y1 = LIB_RIDGE + 0.6;
        frameBox(m, rf, -7, 7, -2, 2, y0, y1, C.green);
        gableRoof(m, rf, { u0: -7, u1: 7, W: 2, eave: y1, ridge: y1 + 0.75, over: 0.4, gableOver: [0.5, 0.5], thick: 0.12, colour: C.red, under: C.eaves });
    }

    const built = s.finish('Älmhults bibliotek');
    ctx.onUnmounted(built.dispose);
    return () => <primitive object={built.group} />;
});

function wound(r: UV[]): UV[] {
    const t = r.filter((p, i) => { const q = r[(i + 1) % r.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.05; });
    let a = 0;
    for (let i = 0; i < t.length; i++) { const p = t[i], q = t[(i + 1) % t.length]; a += p[0] * q[1] - q[0] * p[1]; }
    return a > 0 ? t.reverse() : t;
}
