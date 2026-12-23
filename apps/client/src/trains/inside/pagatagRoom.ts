// The insides of a Pågatåg, drawn: blue seats with grey sides and navy headrests, pale wood on their
// backs, orange pillars at the doors, striped glass screens, bent poles, blue light on the steps by
// the cab. Photos and guesses: cars/refs.md.
import { CarBuilder, type V3 } from '../cars/build.ts';
import { ROW } from '../cars/atlas.ts';
import { END, LEAF_WINDOW, MID, SECTION } from '../cars/pagatag.ts';
import { ARROWS, FOLDS, FROST, LAMP, SIGN, WOOD } from './textures.ts';
import { across, boxAt, cushion, gangway, room, seatFrame, shell, spans, topAt, type Shell } from './draw.ts';
import { shadeInside } from './shade.ts';
import { endInside, lowInside, midInside } from './pagatag.ts';
import { floorAt, type Box, type Inside, type Seat } from './plan.ts';

const cloth = room('#3b3db4', ARROWS), side = room('#b9bcc0'), navy = room('#2c2f5e'), back = room('#56688a'), tray = room('#e2d3b4', WOOD), bar = room('#d3d8dc'), grey = room('#7c858e'), steel = room('#b4b7b8');
const white = room('#e6e4de'), panel = room('#d4d1c9'), orange = room('#e8801f'), pale = room('#b3c8d4'), blue = room('#5a5fc6'), dark = room('#2a2c31'), lamp = room('#fff2d8', LAMP), glow = room('#8fb8ff', LAMP), screenGlass = room('#b9d3d4', FROST), folds = room('#3a3c42', FOLDS);
const wood = room('#dcc69c', WOOD), seam = room('#a08a64'), silver = room('#c3c6c9'), tv = room('#c3dcee', LAMP), lid = room('#b7bab9');

const kit = (plan: Inside): Shell => {
    const door = (x: number) => plan.doors.some((d) => Math.abs(x - d.x) < d.w / 2 + 0.22);
    return {
        plan, skin: SECTION, leaf: LEAF_WINDOW,
        wall: (x, y) => door(x) ? orange : y < 1.45 ? panel : white,
        rows: [1.45], cuts: plan.doors.flatMap((d) => [d.x - d.w / 2 - 0.22, d.x + d.w / 2 + 0.22]),
        floor: room('#8c9192'), mat: room('#4d5255'), riser: dark, podium: grey, edge: room('#d8c23a'),
        reveal: white, jamb: orange, door: blue,
        top: [{ at: [plan.half, 2.86], s: white }, { at: [1.44, 3.1], s: lamp }, { at: [1.12, 3.3], s: white }, { at: [0.72, 3.4], s: lid }],
    };
};

function seat(b: CarBuilder, s: Seat) {
    const at = seatFrame(s), aisle = !s.folds && Math.abs(s.z) < 0.9, inner = Math.sign(at(0, 0, 1)[2] - s.z) * Math.sign(s.z) < 0 ? 1 : -1;
    const deep = s.folds ? 0.04 : 0;   // (flatter against the wall)
    const upright = [
        { f: [-0.17, 0.42], b: [-0.27 + deep, 0.36], w: 0.215, s: cloth }, { f: [-0.205, 0.66], b: [-0.32 + deep, 0.64], w: 0.222 }, { f: [-0.222, 0.83], b: [-0.34 + deep, 0.83], w: 0.212 }, { f: [-0.235, 0.94], b: [-0.35 + deep, 0.94], w: 0.17 },
        { f: [-0.235, 0.95], b: [-0.345 + deep, 0.95], w: 0.14, s: navy }, { f: [-0.245, 1.1], b: [-0.35 + deep, 1.1], w: 0.132 }, { f: [-0.262, 1.17], b: [-0.35 + deep, 1.165], w: 0.11 }, { f: [-0.295, 1.21], b: [-0.343 + deep, 1.2], w: 0.07 },
    ] satisfies Parameters<typeof cushion>[2];
    cushion(b, at, upright, { back, side: back, trim: { w: 0.06, s: side } });
    if (s.folds) {
        // up against its back: the cushion's front edge on top, the wood of its underside towards the aisle
        boxAt(b, at, -0.16, -0.08, 0.3, 0.74, -0.2, 0.2, side, 'b');
        b.quad(at(-0.075, 0.34, -0.15), at(-0.075, 0.34, 0.15), at(-0.075, 0.7, 0.15), at(-0.075, 0.7, -0.15), tray, [at(1, 0, 0)[0] - s.x, 0, at(1, 0, 0)[2] - s.z]);
        b.quad(at(-0.155, 0.745, -0.15), at(-0.155, 0.745, 0.15), at(-0.085, 0.745, 0.15), at(-0.085, 0.745, -0.15), cloth, [0, 1, 0]);
        boxAt(b, at, -0.24, -0.1, 0.1, 0.3, -0.03, 0.03, dark, 't');
        return;
    }
    cushion(b, at, [{ f: [-0.2, 0.44], b: [-0.2, 0.34], w: 0.215, s: cloth }, { f: [0.06, 0.43], b: [0.04, 0.33], w: 0.22 }, { f: [0.2, 0.45], b: [0.18, 0.36], w: 0.205 }, { f: [0.25, 0.41], b: [0.235, 0.37], w: 0.18 }], { back: grey, side, trim: { w: 0.06, s: side } });
    boxAt(b, at, -0.366, -0.335, 0.46, 0.74, -0.16, 0.16, tray, 'b');
    if (!aisle) return;
    // the bent handle from the back's side over to the headrest, the armrest, the box the pair stands on
    const h: V3[] = [at(-0.33, 0.8, inner * 0.215), at(-0.34, 1.04, inner * 0.21), at(-0.345, 1.11, inner * 0.15), at(-0.35, 1.12, -inner * 0.03)];
    for (let i = 0; i < 3; i++) b.beam(h[i]!, h[i + 1]!, 0.014, bar);
    boxAt(b, at, -0.22, 0.1, 0.6, 0.64, inner * 0.222, inner * 0.246, tray);
    boxAt(b, at, -0.22, 0.06, 0, 0.35, inner * 0.14, -inner * 0.62, grey, 'tb');
}

/** A bent pole from the floor by the aisle up to the ceiling. */
function pole(b: CarBuilder, k: Shell, x: number, z: number, y: number) {
    const s = Math.sign(z), top = z + s * 0.2, p: V3[] = [[x, y, z], [x, y + 1.1, z], [x, y + 1.8, z + s * 0.06], [x, topAt(k.top, k.plan.half, top), top]];
    for (let i = 0; i < 3; i++) b.beam(p[i]!, p[i + 1]!, 0.017, steel);
}

function screen(b: CarBuilder, k: Shell, c: Box) {
    const x = (c.x0 + c.x1) / 2, s = Math.sign(c.z0 + c.z1), inn = s > 0 ? c.z0 : c.z1, wall = s * k.plan.half, y = Math.max(...k.plan.floors.filter((f) => x >= f.x0 - 1e-3 && x <= f.x1 + 1e-3 && f.z0 === undefined).map((f) => f.y));
    b.box(c.x0 - 0.01, c.x1 + 0.01, y + 0.02, y + 0.22, Math.min(inn, wall), Math.max(inn, wall), grey, 'b' + (s > 0 ? 'R' : 'L'));
    for (const o of [1, -1]) b.quad([x + o * 0.004, y + 0.22, inn], [x + o * 0.004, y + 0.22, wall], [x + o * 0.004, c.y1 - 0.03, wall], [x + o * 0.004, c.y1 - 0.03, inn], screenGlass, [o, 0, 0]);
    b.box(c.x0, c.x1, c.y1 - 0.03, c.y1, Math.min(inn, wall), Math.max(inn, wall), grey, s > 0 ? 'R' : 'L');
    b.box(c.x0 - 0.005, c.x1 + 0.005, y, c.y1, Math.min(inn, inn + s * 0.05), Math.max(inn, inn + s * 0.05), grey, 'b');
    for (const o of [-0.05, 0.05]) pole(b, k, x + o, inn, y);
}

/** Over the aisle at x: a lintel with the next stop in amber on it, facing `dir`. */
function display(b: CarBuilder, x: number, y: number, dir: 1 | -1) {
    const w = 0.36, h = 0.09, l = -dir * w;
    b.box(Math.min(x, x + dir * 0.05), Math.max(x, x + dir * 0.05), y - 0.025, y + h + 0.025, -w - 0.03, w + 0.03, dark, dir > 0 ? 'r' : 'f');
    b.sheet([[x + dir * 0.053, y, -l], [x + dir * 0.053, y, l], [x + dir * 0.053, y + h, l], [x + dir * 0.053, y + h, -l]], [ROW.sign[0], 0, ROW.sign[1], 1], room('#ffa01e', SIGN), [dir, 0, 0]);
}

function build(plan: Inside, len: number) {
    const b = new CarBuilder(), k = kit(plan), half = plan.half, FLOOR = plan.doors[0]!.sill;
    b.into = 'near';
    shell(b, k);
    for (const s of plan.seats) seat(b, s);
    for (const c of plan.boxes) {
        if (c.what === 'screen') screen(b, k, c);
        else if (c.what === 'wall') {
            // an orange pillar beside a door, with a pale panel towards the aisle
            const z = c.z0 > 0 ? c.z0 : c.z1, o = c.z0 > 0 ? -1 : 1;
            across(b, k, c.x0, c.x1, c.z0, c.z1, FLOOR, orange, { rim: orange });
            b.quad([c.x0 + 0.03, FLOOR + 0.5, z + o * 0.004], [c.x1 - 0.03, FLOOR + 0.5, z + o * 0.004], [c.x1 - 0.03, FLOOR + 2.0, z + o * 0.004], [c.x0 + 0.03, FLOOR + 2.0, z + o * 0.004], pale, [0, 0, o]);
        } else {
            // the toilet: a bright wall round two corners, its door towards the aisle
            const r = 0.28, ring: [number, number][] = [[c.x0, c.z0]];
            for (let i = 0; i <= 4; i++) { const a = (i / 4) * Math.PI / 2; ring.push([c.x0 + r - r * Math.cos(a), c.z1 - r + r * Math.sin(a)]); }
            for (let i = 0; i <= 4; i++) { const a = (i / 4) * Math.PI / 2; ring.push([c.x1 - r + r * Math.sin(a), c.z1 - r + r * Math.cos(a)]); }
            ring.push([c.x1, c.z0]);
            for (let i = 0; i + 1 < ring.length; i++) { const [x, z] = ring[i]!, [u, v] = ring[i + 1]!; b.quad([x, FLOOR, z], [u, FLOOR, v], [u, topAt(k.top, half, v), v], [x, topAt(k.top, half, z), z], silver, [(x + u) / 2 - (c.x0 + c.x1) / 2, 0, ((z + v) / 2 - (c.z0 + c.z1) / 2) * 2]); }
            const m = (c.x0 + c.x1) / 2, z = c.z1 + 0.006;
            for (const x of [m - 0.5, m + 0.5]) b.quad([x - 0.008, FLOOR, z], [x + 0.008, FLOOR, z], [x + 0.008, 2.85, z], [x - 0.008, 2.85, z], dark, [0, 0, 1]);
            b.quad([m - 0.12, 2.1, z], [m + 0.12, 2.1, z], [m + 0.12, 2.34, z], [m - 0.12, 2.34, z], blue, [0, 0, 1]);
            b.box(m + 0.34, m + 0.38, 1.7, 1.95, z, z + 0.05, steel, 'L');
        }
    }
    // the racks: a round edge, glass to lie on
    for (const s of [1, -1] as const) for (const [x0, x1] of spans(plan, s, [...plan.boxes.filter((c) => c.what === 'room' && (c.z0 + c.z1) * s > 0), ...plan.floors.filter((f) => (f.z0 ?? 0) * s > 0 || (f.z1 ?? 0) * s < 0).map((f) => ({ ...f, z0: f.z0!, z1: f.z1!, what: 'room' as const, y0: 0, y1: 9 }))])) {
        // (none over the podiums: no room for a head)
        const z = s * half, e = s * (half - 0.4), y = 2.74;
        b.box(x0, x1, y, y + 0.02, Math.min(z, e), Math.max(z, e), pale, s > 0 ? 'R' : 'L');
        b.beam([x0, y + 0.03, e], [x1, y + 0.03, e], 0.03, bar);
        for (let x = x0 + 0.1; x < x1; x += (x1 - x0 - 0.2) / Math.max(1, Math.round((x1 - x0) / 1.65))) b.box(x - 0.012, x + 0.012, y - 0.05, y, Math.min(z, e), Math.max(z, e), steel, s > 0 ? 'R' : 'L');
    }
    // a lintel over the aisle beside each entrance, with the display; a screen on the first
    for (const d of plan.doors) for (const dir of [1, -1] as const) {
        const x = d.x + dir * (d.w / 2 + 0.25);
        if (x + 0.2 > plan.x1 || x - 0.2 < plan.x0) continue;
        across(b, k, x - 0.03, x + 0.03, -1.3, 1.3, 3.1, white, {});
        display(b, x + dir * 0.03, 3.13, dir);
    }
    // screens, clear of the displays
    for (let x = plan.x0 + 2.4; x < plan.x1 - 2; x += 5.5) {
        if (plan.doors.some((d) => Math.abs(x - d.x) < d.w / 2 + 1.9) || floorAt(plan, x, 0) > FLOOR + 0.1) continue;
        b.beam([x, 3.4, 0], [x, 3.25, 0], 0.015, steel);
        b.box(x - 0.025, x + 0.025, 3.0, 3.26, -0.21, 0.21, dark);
        for (const o of [1, -1]) b.quad([x + o * 0.028, 3.02, -0.19], [x + o * 0.028, 3.02, 0.19], [x + o * 0.028, 3.24, 0.19], [x + o * 0.028, 3.24, -0.19], tv, [o, 0, 0]);
    }
    for (let x = plan.x0 + 0.8; x < plan.x1 - 0.4; x += 1.65) for (const z of [-0.62, 0.62]) b.quad([x - 0.08, 3.395, z - 0.035], [x + 0.08, 3.395, z - 0.035], [x + 0.08, 3.395, z + 0.035], [x - 0.08, 3.395, z + 0.035], lamp, [0, -1, 0]);
    // the ends: the cab's wall of pale wood, or the way into the next car
    for (const [x, dir, open] of [[plan.x0, -1, plan.ends.rear], [plan.x1, 1, plan.ends.front]] as const) {
        if (open) { gangway(b, k, x, dir * len / 2, 2.95, white, folds); continue; }
        const y = Math.max(...plan.floors.map((f) => f.y)), q = x - dir * 0.006;
        across(b, k, x, x, -half, half, y, wood, { faces: dir > 0 ? 'rear' : 'front' });
        for (let v = y + 0.36; v < 3.3; v += 0.36) b.quad([q, v, -0.4], [q, v, 0.4], [q, v + 0.012, 0.4], [q, v + 0.012, -0.4], seam, [-dir, 0, 0]);
        for (const z of [-0.41, 0.41]) b.box(q - 0.012, q + 0.012, y, 3.36, z - 0.02, z + 0.02, steel, 'tb');
    }
    // blue light along the steps' edges
    const flat = plan.floors.filter((f) => f.z0 === undefined);
    for (let i = 1; i < flat.length; i++) { const f = flat[i]!, x = f.x0 - 0.004; b.quad([x, f.y - 0.025, -0.48], [x, f.y - 0.025, 0.48], [x, f.y - 0.008, 0.48], [x, f.y - 0.008, -0.48], glow, [-1, 0, 0]); }
    return shadeInside(b.geometry(), plan);
}

export const pagatagRoom = { end: () => build(endInside, END), mid: () => build(midInside, MID), low: () => build(lowInside, MID) };
