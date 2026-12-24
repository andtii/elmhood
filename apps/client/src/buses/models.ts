// The buses: a town bus (12 m, low floor, two double doors on the right) and a regional bus (13 m,
// higher windows), in Kronoberg's green, and the regional bus in Skånetrafiken's yellow too
// (livery.ts), but of no make or company in particular. The destination signs are
// textured planes, one set per bus (Buses.tsx).
// Bus frame: -z forward (front at z = -len/2), x to the right, y up from the road.
import { BufferGeometry, Float32BufferAttribute } from 'three';
import type { V3 } from '@elmhood/town-kit';
import { beamGeometry } from '../sky/headlights.ts';
import { doorPoles, BEHIND, WELL, WIPERS, WIPER_LONG, leavesOf } from './seats.ts';
import { GLASS, HEAD, INSIDE, LEFT_LAMP, RIGHT_LAMP, SALOON, TAIL, PLATE, VehicleBuilder, archEdge, surface, type Surface } from '../vehicles/builder.ts';

export type BusModel = {
    /** its sizes, doors and windows (the inside is drawn from them: interior.ts) */
    spec: Spec;
    body: BufferGeometry;           // near and far (vehicles/builder.ts)
    /** its signs: in front, on the door side, at the back (the line's number) */
    signs: BufferGeometry;
    beam: BufferGeometry;           // the headlights' light on the road
    len: number; width: number; height: number;
    axles: [number, number];        // front, rear axle z
    wheelR: number;
    /** the front sign's size (its picture's shape) */
    sign: { w: number; h: number };
};

export type Spec = {
    len: number; width: number; height: number;
    floor: number;                  // bottom of the body above the road
    winLo: number; winHi: number;   // side windows
    paint: Surface; dark: Surface; roof: Surface; skirt: Surface;
    doors: [number, number][];      // right side, [front edge z, rear edge z]
    axles: [number, number];        // front, rear axle z
    wheelR: number;
    pods: [number, number][];       // what stands on the roof, from z to z
};

const WINDSCREEN = surface('#10171b', 0.06, 0, GLASS);
const PANE = surface('#10171b', 0.08, 0, SALOON);
const GLOSS = surface('#0d0f10', 0.25);
const DARK = surface('#26292c', 0.7);
const UNDER = surface('#141516', 0.95);
const HEADLAMP = surface('#e8ecec', 0.15, 0.2, HEAD);
const TAILLAMP = surface('#7d1512', 0.2, 0, TAIL);
const AMBER = [surface('#d07a26', 0.2, 0, LEFT_LAMP), surface('#d07a26', 0.2, 0, RIGHT_LAMP)] as const;
const FRAME = surface('#1d2022', 0.5);
/** The window on the entrance's far side, as it is drawn in a bus without a real inside. */
const BEYOND = surface('#171f24', 0.3, 0, INSIDE);
const WALL = surface('#5f656a', 0.8, 0, INSIDE), LINO = surface('#4a4d50', 0.8, 0, INSIDE);
const RAIL = surface('#e2b21c', 0.5, 0, INSIDE), EDGE = surface('#e2b21c', 0.8);
const WHITE_PLATE = surface('#eef0ee', 0.5, 0, PLATE);
const RUBBER = surface('#101112', 0.6), REFLECTOR = surface('#c9731a', 0.35);
const REVERSING = surface('#b9bdbd', 0.2), RED_REFLECTOR = surface('#6d100d', 0.3);
const WIPER = surface('#0a0a0b', 0.8);

export const TOWN: Spec = {
    len: 12.0, width: 2.55, height: 3.0, floor: 0.3, winLo: 1.05, winHi: 2.42,
    paint: surface('#86bd3f', 0.35), dark: surface('#3f7a3a', 0.35), roof: surface('#eef0ec', 0.45), skirt: surface('#4f7d35', 0.45),
    doors: [[-5.5, -4.3], [-0.6, 0.65]], axles: [-3.35, 2.55], wheelR: 0.48,
    pods: [[-4.2, -0.8], [1.2, 3.4]],
};
export const REGIONAL: Spec = {
    len: 13.0, width: 2.55, height: 3.35, floor: 0.36, winLo: 1.42, winHi: 2.75,
    paint: surface('#2c7a4c', 0.35), dark: surface('#1d4f38', 0.35), roof: surface('#eef0ec', 0.45), skirt: surface('#2a3531', 0.5),
    doors: [[-6.0, -5.0], [0.1, 1.2]], axles: [-3.55, 2.8], wheelR: 0.5,
    pods: [[-1.6, 1.6]],
};
/** The regional bus in Skånetrafiken's yellow (no names or marks). */
export const SKANE: Spec = {
    ...REGIONAL,
    paint: surface('#f6c800', 0.35), dark: surface('#c99a00', 0.35), skirt: surface('#2f3133', 0.5),
};

function build(s: Spec): BusModel {
    const b = new VehicleBuilder();
    const L = s.len, hx = s.width / 2, f = -L / 2, r = L / 2, H = s.height;
    /** half the width at z: the front is rounded, the back a little */
    const half = (z: number) => hx * (1 - 0.17 * Math.max(0, 1 - (z - f) / 0.45) ** 2.2 - 0.05 * Math.max(0, 1 - (r - z) / 0.25) ** 2);
    const belt = Math.min(s.winLo - 0.12, s.wheelR * 2 + 0.2);
    /** up the side and over the roof: [share of the half width, height] */
    const corners: [number, number][] = [[0.985, s.floor], [1, s.floor + 0.12], [1, belt], [1, s.winLo], [0.985, s.winHi], [0.965, H - 0.26], [0.9, H - 0.09], [0.72, H - 0.01], [0, H + 0.015]];
    const SKIRT = 1, BELT = 2, WINDOWS = 3;
    const ring = (z: number, low: number): V3[] => corners.map(([x, y], k) => [half(z) * x, Math.max(k === 0 ? low : low + 0.02 * k, y), z]);
    const both = (g: (sx: 1 | -1, m: (p: V3) => V3) => void) => { g(1, (p) => p); g(-1, ([x, y, z]) => [-x, y, z]); };

    // the windows: panes about 1.5 m wide with thin dark joints, from behind the front door's pillar to the back
    const w0 = f + 0.5, w1 = r - 0.55, panes = Math.round((w1 - w0) / 1.5), pane = (w1 - w0) / panes, joint = 0.035;
    const joints = Array.from({ length: panes + 1 }, (_, i) => w0 + i * pane);
    const inDoor = (z: number, sx: number) => sx > 0 && s.doors.some(([p, q]) => z > p && z < q);
    const slant = r - 3.1;   // the darker stern
    const surfaceAt = (k: number, z: number, sx: number, far: boolean): Surface => {
        if (k === WINDOWS) {
            if (z < w0 || z > w1) return z < w0 ? WINDSCREEN : s.dark;
            return !far && joints.some((j) => Math.abs(z - j) < joint) ? GLOSS : PANE;
        }
        if (k > 5) return s.roof;
        if (k <= SKIRT && (z < f + 0.3 || z > r - 0.3) && k === 0) return DARK;
        if (k === 0) return s.skirt;
        if (k === BELT && z < f + 0.16) return s.paint;
        return z > slant ? s.dark : s.paint;
    };
    /** Panes one sees the driver through. */
    const cab = (draw: () => void) => b.glazed(f + 1.05, s.winLo + 0.72, 0.62, draw);
    const skin = (cut: [number, number][], rows: number[], far: boolean) => {
        const rings = cut.map(([z, y]) => ring(z, y));
        for (let i = 0; i + 1 < cut.length; i++) {
            const z0 = cut[i]![0], z1 = cut[i + 1]![0], zm = (z0 + z1) / 2;
            if (z1 - z0 < 1e-4) continue;
            both((sx, m) => {
                for (let c = 0; c + 1 < rows.length; c++) {
                    const k = rows[c]!, n = rows[c + 1]!;
                    if (!far && k <= WINDOWS && inDoor(zm, sx)) continue;
                    const up = k > 5 ? 1 : 0;
                    const surf = far && k <= WINDOWS && inDoor(zm, sx) ? WINDSCREEN : surfaceAt(k, zm, sx, far);
                    const draw = () => b.quad(m(rings[i]![k]!), m(rings[i + 1]![k]!), m(rings[i + 1]![n]!), m(rings[i]![n]!), surf, [sx * (1 - up), up + 0.02, 0]);
                    // (the windscreen goes on round the corners: the same driver behind it)
                    if (surf === WINDSCREEN && zm < w0) cab(draw); else draw();
                }
            });
            if (far) { const p = rings[i]![0]!, q = rings[i + 1]![0]!; b.quad([-p[0], p[1], p[2]], p, q, [-q[0], q[1], q[2]], UNDER, [0, -1, 0]); }
        }
        // the front and the back: rows across, bowed
        for (const back of [false, true]) {
            const q = rings[back ? rings.length - 1 : 0]!, out: V3 = [0, 0, back ? 1 : -1], bow = back ? 0.03 : -0.09;
            for (let c = 0; c + 1 < rows.length; c++) {
                const k = rows[c]!, n = rows[c + 1]!;
                // (the lowest row is behind the bumpers)
                const ts = far ? [-1, 1] : k === 0 ? [-1, 0, 1] : [-1, -BEHIND, 0, BEHIND, 1];
                const at = (p: V3, t: number): V3 => [p[0] * t, p[1], p[2] + bow * (1 - t * t)];
                for (let i = 0; i + 1 < ts.length; i++) {
                    const edge = Math.abs(ts[i]! + ts[i + 1]!) > 1;
                    const surf = k === 0 ? DARK
                        : back ? (k === WINDOWS && !edge ? WINDSCREEN : k > 5 ? s.roof : s.dark)
                        : k === SKIRT ? (edge ? s.paint : s.paint) : k === BELT ? s.paint : k === WINDOWS ? WINDSCREEN : k < 6 ? GLOSS : s.roof;
                    const draw = () => b.quad(at(q[k]!, ts[i]!), at(q[k]!, ts[i + 1]!), at(q[n]!, ts[i + 1]!), at(q[n]!, ts[i]!), surf, out);
                    if (surf === WINDSCREEN && !back) cab(draw); // (nobody behind it; a bus with a real inside has a pane of its own there)
                    else if (surf === WINDSCREEN) b.glazed(0, -1, 0, draw);
                    else draw();
                }
            }
        }
    };
    const wheelArch = s.wheelR + 0.085;
    const arches = archEdge(s.floor, f, r, s.axles, s.wheelR, wheelArch, 8).slice(1, -1);
    const clear = (z: number) => s.axles.every((a) => Math.abs(z - a) > wheelArch + 0.02);
    const cut: [number, number][] = [f, f + 0.1, f + 0.28, f + 0.5, r - 0.28, r, slant, ...joints.flatMap((j) => [j - joint, j + joint]), ...s.doors.flat()].filter((z) => z >= f && z <= r && clear(z)).map((z): [number, number] => [z, s.floor]);
    // (joints over the wheels too: on the arch)
    const over = joints.flatMap((j) => [j - joint, j + joint]).filter((z) => !clear(z)).map((z): [number, number] => {
        const a = Math.abs(z - s.axles[0]) < Math.abs(z - s.axles[1]) ? s.axles[0] : s.axles[1], d = Math.min(wheelArch, Math.abs(z - a));
        return [z, Math.abs(z - a) > wheelArch ? s.floor : s.wheelR + Math.sqrt(wheelArch * wheelArch - d * d)];
    });
    const edge = [...cut, ...over, ...arches].sort((p, q) => p[0] - q[0]).filter(([z], i, l) => i === 0 || z - l[i - 1]![0] > 1e-4);
    b.into = 'near';
    b.paned([s.winLo, s.winHi, s.winLo + 0.3], () => skin(edge, corners.map((_, k) => k), false));
    b.into = 'far';
    b.paned([s.winLo, s.winHi, s.winLo + 0.3], () => skin([f, f + 0.45, s.doors[0]![0], s.doors[0]![1], s.doors[1]![0], s.doors[1]![1], slant, w1, r].map((z): [number, number] => [z, s.floor]), [0, 1, WINDOWS, 4, 6, 8], true));

    // underneath, and the wells over the wheels
    b.into = 'near';
    const deep = WELL(s);
    b.quad([-deep, s.floor, f + 0.05], [deep, s.floor, f + 0.05], [deep, s.floor, r - 0.05], [-deep, s.floor, r - 0.05], UNDER, [0, -1, 0]);
    both((sx, m) => {
        for (let i = 0; i + 1 < edge.length; i++) {
            const [z0, y0] = edge[i]!, [z1, y1] = edge[i + 1]!, zm = (z0 + z1) / 2, x0 = half(z0) * 0.98, x1 = half(z1) * 0.98;
            const a = Math.abs(zm - s.axles[0]) < Math.abs(zm - s.axles[1]) ? s.axles[0] : s.axles[1], arch = Math.abs(zm - a) < wheelArch;
            b.quad(m([x0, y0, z0]), m([x1, y1, z1]), m([deep, y1, z1]), m([deep, y0, z0]), UNDER, arch ? [0, s.wheelR - (y0 + y1) / 2, a - zm] : [0, -1, 0]);
            if (arch) b.lip(sx * (hx + 0.006), [z0, y0], [z1, y1], [a, s.wheelR], 0.07, RUBBER);
            if (arch) b.quad(m([deep, s.floor, z0]), m([deep, s.floor, z1]), m([deep, y1, z1]), m([deep, y0, z0]), UNDER, [sx, 0, 0]);
        }
    });

    // the doors: two leaves that swing out and slide apart (Buses.tsx), and the entrance behind them
    const sill = s.floor + 0.1, lintel = s.winHi;
    for (const [z0, z1] of s.doors) {
        const x = hx - 0.03, inner = -hx + 0.25;
        b.quad([x + 0.02, sill, z0], [x + 0.02, sill, z1], [inner, sill, z1], [inner, sill, z0], LINO, [0, 1, 0]);
        b.quad([x + 0.02, sill + 0.004, z0], [x + 0.02, sill + 0.004, z1], [x - 0.06, sill + 0.004, z1], [x - 0.06, sill + 0.004, z0], EDGE, [0, 1, 0]);
        b.quad([x, s.floor, z0], [x, s.floor, z1], [x, sill, z1], [x, sill, z0], DARK, [1, 0, 0]);
        b.quad([x, lintel, z0], [x, lintel, z1], [inner, lintel, z1], [inner, lintel, z0], WALL, [0, -1, 0]);
        b.quad([x, sill, z0], [inner, sill, z0], [inner, lintel, z0], [x, lintel, z0], WALL, [0, 0, 1]);
        b.quad([x, sill, z1], [inner, sill, z1], [inner, lintel, z1], [x, lintel, z1], WALL, [0, 0, -1]);
        b.quad([inner, sill, z0], [inner, sill, z1], [inner, lintel, z1], [inner, lintel, z0], WALL, [1, 0, 0]);
        b.quad([inner + 0.01, s.winLo, z0], [inner + 0.01, s.winLo, z1], [inner + 0.01, s.winHi - 0.1, z1], [inner + 0.01, s.winHi - 0.1, z0], BEYOND, [1, 0, 0]);
        // poles to hold on to (in a bus with an inside they are that one's, in its light)
        for (const [px, pz] of doorPoles(s, z0, z1))
            for (const [dx, dz] of [[0.017, 0], [-0.017, 0], [0, 0.017], [0, -0.017]] as const)
                b.quad([px + dx - dz, sill, pz + dz + dx], [px + dx + dz, sill, pz + dz - dx], [px + dx + dz, lintel, pz + dz - dx], [px + dx - dz, lintel, pz + dz + dx], RAIL, [dx, 0, dz]);
        for (const { far, a, e, y0, y1, pane: [p, q, lo, hi] } of leavesOf(s, z0, z1)) {
            // (it leans in a little towards its top)
            const at = (back: number, y: number, z: number): V3 => [hx + 0.004 - back - (0.02 * (y - y0)) / (y1 - y0), y, z];
            const sheet = (back: number, l0: number, l1: number, h0: number, h1: number, c: Surface, out: number) => b.quad(at(back, h0, l0), at(back, h0, l1), at(back, h1, l1), at(back, h1, l0), c, [out, 0, 0]);
            b.slides(far, () => {
                // a frame round its glass, in front and at the back
                for (const [back, out] of [[0, 1], [0.02, -1]] as const) for (const [l0, l1, h0, h1] of [[a, e, y0, lo], [a, e, hi, y1], [a, p, lo, hi], [q, e, lo, hi]] as const) sheet(back, l0, l1, h0, h1, FRAME, out);
                for (const g of [a, e]) b.quad(at(0, y0, g), at(0.02, y0, g), at(0.02, y1, g), at(0, y1, g), FRAME, [0, 0, g === e ? 1 : -1]);
            });
            b.slides(far, () => sheet(0.004, p, q, lo, hi, WINDSCREEN, 1), true);
        }
    }

    // lamps in front: a pair a side, round the corners; the indicators; at the back, on the sides of the window
    const nose = (x: number) => f - 0.09 * (1 - (x / half(f)) ** 2) - 0.012;
    const lampY = s.floor + 0.34, amber = (sx: number) => AMBER[sx < 0 ? 0 : 1];
    /** a patch on the front, from x0 to x1 and y0 to y1, as bowed as it is */
    const ahead = (x0: number, x1: number, y0: number, y1: number, surf: Surface, off = 0, n = 1) => {
        for (let i = 0; i < n; i++) {
            const a = x0 + (x1 - x0) * i / n, e = x0 + (x1 - x0) * (i + 1) / n, za = nose(a) - off, ze = nose(e) - off;
            b.quad([a, y0, za], [e, y0, ze], [e, y1, ze], [a, y1, za], surf, [0, 0, -1]);
        }
    };
    b.into = 'far';
    both((sx) => { ahead(sx * 0.58, sx * 1.0, lampY, lampY + 0.17, HEADLAMP); ahead(sx * 0.79, sx * 1.0, lampY - 0.06, lampY - 0.02, amber(sx)); });
    b.into = 'near';
    both((sx, m) => {
        const x0 = 0.5, x1 = 1.03, y1 = lampY + 0.19, za = nose(x0) - 0.008, ze = nose(x1) - 0.008;
        b.lens([m([x0, lampY, za]), m([x1, lampY, ze]), m([x1, y1, ze]), m([x0, y1, za])], [0, 1], HEADLAMP, [0, 0, -1]);
        ahead(sx * 0.74, sx * x1, lampY - 0.055, lampY - 0.015, amber(sx), 0.008);
    });
    // at the back, a side: in one dark housing up the corner the indicator, the red lamp and under it the reversing lamp, and a reflector lower down
    both((sx, m) => {
        const x0 = 0.92, x1 = 1.13, y0 = s.floor + 0.4, y1 = Math.max(belt + 0.12, y0 + 0.62), z = r + 0.02, h = y1 - y0, gap = 0.014;
        const plate = (a: number, e: number, lo: number, hi: number, out: number): [V3, V3, V3, V3] => [m([a, lo, z + out]), m([e, lo, z + out]), m([e, hi, z + out]), m([a, hi, z + out])];
        b.into = 'both';
        b.quad(...plate(x0 - gap, x1 + gap, y0 - gap, y1 + gap, -0.004), GLOSS, [0, 0, 1]);
        for (const [lo, hi, surf] of [[0, 0.2, REVERSING], [0.2, 0.7, TAILLAMP], [0.7, 1, amber(sx)]] as const) {
            const q = plate(x0, x1, y0 + h * lo + gap / 2, y0 + h * hi - gap / 2, 0);
            // (near by they have what is behind their glass)
            b.into = 'near'; if (surf === REVERSING) b.quad(...q, surf, [0, 0, 1]); else b.lens(q, [0.3, 1], surf, [0, 0, 1]);
            b.into = 'far'; b.quad(...q, surf, [0, 0, 1]);
        }
        b.into = 'near';
        b.quad(...plate(x0 + 0.02, x1 - 0.02, y0 - 0.1, y0 - 0.04, 0), RED_REFLECTOR, [0, 0, 1]);
    });
    b.into = 'near';
    // the front: a dark bumper, an air intake between the lamps, the black band under the windscreen, the hatch over it all
    const hatch = s.winLo - 0.15, low = lampY + 0.24;
    ahead(-1.05, 1.05, s.floor + 0.12, lampY - 0.075, RUBBER, 0.004, 6);
    ahead(-0.42, 0.42, lampY + 0.01, lampY + 0.17, GLOSS, 0, 2);
    for (const y of [lampY + 0.05, lampY + 0.1]) ahead(-0.42, 0.42, y, y + 0.018, FRAME, 0.006, 2);
    ahead(-1.05, 1.05, hatch, s.winLo + 0.01, GLOSS, 0, 6);
    for (let i = 0; i < 4; i++) { const a = -0.86 + 0.43 * i; b.seam([a, low, nose(a)], [a + 0.43, low, nose(a + 0.43)], 0.012, [0, 0, -1]); }
    for (const x of [-0.86, 0.86]) b.seam([x, low, nose(x)], [x, hatch, nose(x)], 0.012, [0, 0, -1]);
    // the sides: the panels' joints, a latch on each lower one, reflectors, the rubber under the windows
    const across = s.floor + 0.46, bend = Math.sqrt(Math.max(0, (wheelArch * 1.07) ** 2 - (across - s.wheelR) ** 2)) + 0.01;
    both((sx) => {
        const x = (z: number) => sx * (half(z) + 0.005), out: V3 = [sx, 0, 0];
        const gaps: [number, number][] = [...s.axles.map((a): [number, number] => [a - bend, a + bend]), ...(sx > 0 ? s.doors : [])].sort((p, q) => p[0] - q[0]);
        let from = f + 0.5;
        for (const [g0, g1] of [...gaps, [r - 0.28, r] as const]) { if (g0 > from + 0.05) b.seam([x(from), across, from], [x(g0), across, g0], 0.01, out); from = Math.max(from, g1); }
        for (const [z0, z1] of sx > 0 ? [[w0, s.doors[0]![0]], [s.doors[0]![1], s.doors[1]![0]], [s.doors[1]![1], w1]] as const : [[w0, w1]] as const)
            if (z1 > z0 + 0.05) b.quad([x(z0), s.winLo - 0.035, z0], [x(z1), s.winLo - 0.035, z1], [x(z1), s.winLo + 0.005, z1], [x(z0), s.winLo + 0.005, z0], RUBBER, out);
        joints.forEach((z, i) => {
            if (inDoor(z, sx) || inDoor(z - 0.06, sx) || inDoor(z + 0.06, sx) || s.axles.some((a) => Math.abs(z - a) < wheelArch * 1.07 + 0.04)) return;
            b.seam([x(z), s.floor + 0.12, z], [x(z), s.winLo - 0.035, z], 0.01, out);
            const l = z + 0.12;
            if (i % 2 || inDoor(l, sx) || s.axles.some((a) => Math.abs(l - a) < wheelArch + 0.15)) return;
            b.quad([x(l), across - 0.09, l], [x(l), across - 0.09, l + 0.05], [x(l), across - 0.04, l + 0.05], [x(l), across - 0.04, l], RUBBER, out);
            b.quad([x(l), s.floor + 0.16, l], [x(l), s.floor + 0.16, l + 0.1], [x(l), s.floor + 0.2, l + 0.1], [x(l), s.floor + 0.2, l], REFLECTOR, out);
        });
    });
    // what stands on the roof
    for (const [z0, z1] of s.pods) {
        const x = hx - 0.45, y0 = H - 0.02, y1 = H + 0.24, i = 0.12;
        const base: V3[] = [[-x, y0, z0], [x, y0, z0], [x, y0, z1], [-x, y0, z1]], lid: V3[] = [[-x + i, y1, z0 + i * 2], [x - i, y1, z0 + i * 2], [x - i, y1, z1 - i * 2], [-x + i, y1, z1 - i * 2]];
        b.quad(lid[0]!, lid[1]!, lid[2]!, lid[3]!, s.roof, [0, 1, 0]);
        for (let k = 0; k < 4; k++) { const n = (k + 1) % 4, o: V3 = k === 0 ? [0, 0, -1] : k === 1 ? [1, 0, 0] : k === 2 ? [0, 0, 1] : [-1, 0, 0]; b.quad(base[k]!, base[n]!, lid[n]!, lid[k]!, s.roof, o); }
    }
    b.into = 'near';
    // the engine's grille and the plate at the back; plate in front, wipers
    const zr = r + 0.045;
    // (as far apart as there is room for under the hatch's upper seam)
    const slat = Math.min(0.09, (s.winLo - 0.03 - 0.1 - (s.floor + 0.47)) / 3);
    for (let k = 0; k < 4; k++) { const y = s.floor + 0.42 + k * slat; b.quad([-0.55, y, zr], [0.55, y, zr], [0.55, y + slat * 0.55, zr], [-0.55, y + slat * 0.55, zr], GLOSS, [0, 0, 1]); }
    b.quad([-1.2, s.floor + 0.12, zr - 0.006], [1.2, s.floor + 0.12, zr - 0.006], [1.2, s.floor + 0.34, zr - 0.006], [-1.2, s.floor + 0.34, zr - 0.006], RUBBER, [0, 0, 1]);
    b.seam([-0.72, s.winLo - 0.03, zr], [0.72, s.winLo - 0.03, zr], 0.012, [0, 0, 1]);
    for (const x of [-0.72, 0.72]) b.seam([x, s.floor + 0.34, zr - 0.01], [x, s.winLo - 0.03, zr - 0.01], 0.012, [0, 0, 1]);
    b.sheet([[-0.26, s.floor + 0.2, zr], [0.26, s.floor + 0.2, zr], [0.26, s.floor + 0.31, zr], [-0.26, s.floor + 0.31, zr]], WHITE_PLATE, [0, 0, 1]);
    b.sheet([[0.26, s.floor + 0.14, f - 0.115], [-0.26, s.floor + 0.14, f - 0.115], [-0.26, s.floor + 0.25, f - 0.115], [0.26, s.floor + 0.25, f - 0.115]], WHITE_PLATE, [0, 0, -1]);
    for (const x of WIPERS) {
        const y = s.winLo + 0.05, z = f - 0.115;
        b.wiper([x, y, z], () => b.quad([x, y, z], [x + WIPER_LONG, y, z], [x + WIPER_LONG, y + 0.025, z], [x, y + 0.025, z], WIPER, [0, 0, -1]));
    }
    // mirrors, hung from the roof's corners
    both((sx, m) => {
        const x = hx + 0.06, y = H - 0.42, z = f - 0.32;
        const arm = (p: V3, q: V3, t: number) => {
            b.quad(m(p), m(q), m([q[0], q[1] + t, q[2]]), m([p[0], p[1] + t, p[2]]), DARK, [sx, 0, -0.5]);
            b.quad(m(p), m(q), m([q[0], q[1] + t, q[2] + 0.01]), m([p[0], p[1] + t, p[2] + 0.01]), DARK, [-sx, 0, 0.5]);
            b.quad(m([p[0], p[1] + t, p[2]]), m([q[0], q[1] + t, q[2]]), m([q[0] - t, q[1] + t, q[2] + t]), m([p[0] - t, p[1] + t, p[2] + t]), DARK, [0, 1, 0]);
        };
        arm([hx - 0.14, H - 0.3, f + 0.16], [x - 0.06, H - 0.24, f - 0.12], 0.07);
        arm([x - 0.06, H - 0.24, f - 0.12], [x - 0.05, y, z], 0.07);
        const q: [V3, V3, V3, V3] = [[x - 0.12, y - 0.42, z + 0.04], [x + 0.1, y - 0.42, z + 0.04], [x + 0.1, y + 0.06, z + 0.04], [x - 0.12, y + 0.06, z + 0.04]];
        const n: [V3, V3, V3, V3] = [[x - 0.09, y - 0.38, z - 0.07], [x + 0.07, y - 0.38, z - 0.07], [x + 0.07, y + 0.03, z - 0.07], [x - 0.09, y + 0.03, z - 0.07]];
        b.quad(m(n[0]), m(n[1]), m(n[2]), m(n[3]), DARK, [0, 0, -1]);
        for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, o: V3 = i === 0 ? [0, -1, 0] : i === 1 ? [sx, 0, 0] : i === 2 ? [0, 1, 0] : [-sx, 0, 0]; b.quad(m(q[i]!), m(q[j]!), m(n[j]!), m(n[i]!), DARK, o); }
        b.quad(m([x - 0.1, y - 0.4, z + 0.042]), m([x + 0.08, y - 0.4, z + 0.042]), m([x + 0.08, y + 0.04, z + 0.042]), m([x - 0.1, y + 0.04, z + 0.042]), WINDSCREEN, [0, 0, 1]);
    });
    // wheels, the rear ones twins
    for (const sx of [-1, 1]) {
        b.wheel(sx * (hx - 0.035 - 0.15), s.axles[0], { r: s.wheelR, w: 0.3, rim: s.wheelR * 0.6, spokes: 0, lorry: 'out' }, true);
        b.wheel(sx * (hx - 0.035 - 0.3), s.axles[1], { r: s.wheelR, w: 0.6, rim: s.wheelR * 0.6, spokes: 0, lorry: 'in' }, false);
    }
    const sign = { w: 1.75, h: 0.27 };
    return {
        spec: s, body: b.geometry(), signs: signGeometry(s, sign), sign,
        axles: s.axles, wheelR: s.wheelR, beam: beamGeometry(L / 2), len: L, width: s.width, height: H,
    };
}

/** The part of the signs' picture the line's number has to itself: all that is on the sign at the back. */
export const LINE_SHARE = 0.27;

/** The signs' planes: the whole picture in front and on the side, its left end (the line) at the back. */
function signGeometry(s: Spec, sign: { w: number; h: number }): BufferGeometry {
    const f = -s.len / 2, r = s.len / 2, hx = s.width / 2, pos: number[] = [], uv: number[] = [], index: number[] = [];
    const plane = (a: V3, right: V3, w: number, h: number, u: number) => {
        const k = pos.length / 3;
        for (const [x, y] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] as const) {
            pos.push(a[0] + right[0] * w * x, a[1] + h * y, a[2] + right[2] * w * x);
            uv.push((x + 0.5) * u, y + 0.5);
        }
        index.push(k, k + 1, k + 2, k, k + 2, k + 3);
    };
    plane([0, (s.winHi + s.height - 0.2) / 2 + 0.04, f - 0.105], [-1, 0, 0], sign.w, sign.h, 1);
    plane([hx + 0.004, s.winHi - 0.16, s.doors[0]![1] + 0.95], [0, 0, -1], 1.3, 0.2, 1);
    plane([0.75, s.winHi - 0.16, r + 0.045], [1, 0, 0], 0.42, 0.24, LINE_SHARE);
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    return g;
}

let models: { town: BusModel; regional: BusModel; skane: BusModel } | null = null;

export function busModels() {
    if (!models) models = { town: build(TOWN), regional: build(REGIONAL), skane: build(SKANE) };
    return models;
}
