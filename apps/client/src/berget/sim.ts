// Riding the mountain: skis or a snowboard on the snow. The rider tips the edges over (that takes a
// moment: they have weight), and the edge does the turning: its curve, how hard the snow holds it, and
// what the turn costs. Off the snow one keeps the turning one took off with, and has to come down with
// the skis along the way one goes. Pure and in fixed steps: the same input gives the same ride, on any
// machine, so other riders can be sent as inputs or as this state (a few numbers) one day.
//
// Facing: yaw 0 looks down the mountain (+z); forward is (sin yaw, cos yaw), and one's right is -x.
import { turn as wrap } from '@elmhood/gamekit';
import { beyond, ground, hard, KICKERS, kickerOf, type Solid, type World } from './features.ts';
import { along, beside, steepAt, topAt } from './rails.ts';
import { START } from './terrain.ts';

export type Gear = 'ski' | 'board';
/** steer -1 (left) .. 1 (right); lean: 1 forward (tuck, front flip) .. -1 back (brake, back flip); a grab 0..4 */
export type Input = { steer: number; lean: number; jump: boolean; grab: number };
export const NO_INPUT: Input = { steer: 0, lean: 0, jump: false, grab: 0 };

export type Event =
    | { type: 'takeoff'; pop: number }
    /** was caught against something, and starts again a bit up its own track */
    | { type: 'back' }
    | { type: 'land'; hard: number; clean: number; air: number; dist: number }
    /** down on a rail */
    | { type: 'rail'; rail: number }
    | { type: 'trick'; name: string; points: number }
    /** down from one of the kickers: the first time since the top, and whether one did what is asked for there */
    | { type: 'jump'; k: number; first: boolean; wish: boolean; points: number }
    | { type: 'crash'; why: Why }
    | { type: 'up' };

export type Why = Solid['kind'] | 'landing' | 'bear' | 'slide';

/** What the two are made of. */
export type Kit = {
    /** the edge's own curve (m), lying flat; tipped over it turns tighter */
    radius: number;
    /** how quickly the edges come over (rad/s² per rad), and how that is held back */
    quick: number; damp: number;
    /** the furthest they tip (rad): to the right, and to the left (a board: toes and heels) */
    tipR: number; tipL: number;
    /** turning on the spot at low speed, by the feet (rad/s) */
    pivot: number;
    /** the hold of an edge set hard (m/s²), on hard snow */
    hold: number;
    /** gliding: friction, the air's drag standing and tucked, loose snow's drag */
    mu: number; drag: number; tuck: number; loose: number;
    /** a jump from the legs (m/s): at once, and charged */
    pop: number; popMax: number;
    /** turning in the air (rad/s): round, and over */
    spin: number; flip: number;
    /** pushing on with the poles, up to this speed (m/s) */
    push: number;
};
export const KITS: Record<Gear, Kit> = {
    // quick from edge to edge, two edges to stand on, faster straight down, poles
    ski: { radius: 15, quick: 165, damp: 20, tipR: 1.02, tipL: 1.02, pivot: 3.0, hold: 25, mu: 0.030, drag: 0.0048, tuck: 0.0025, loose: 0.075, pop: 3.0, popMax: 6.2, spin: 6.6, flip: 5.6, push: 5.5 },
    // rolls over slowly from heels to toes, then carves deep and tight; floats in loose snow; pops and spins
    board: { radius: 9.5, quick: 82, damp: 14.5, tipR: 1.12, tipL: 0.98, pivot: 2.3, hold: 27, mu: 0.034, drag: 0.0054, tuck: 0.0032, loose: 0.024, pop: 3.6, popMax: 7.6, spin: 7.8, flip: 5.2, push: 0 },
};

export type Rider = {
    gear: Gear;
    x: number; y: number; z: number;
    vx: number; vy: number; vz: number;
    /** which way the skis point */
    yaw: number;
    /** how far the edges are tipped (rad, + to the right), and how fast they are tipping */
    edge: number; edgeV: number;
    /** thrown across the way one goes, to brake: -1..1 */
    skid: number;
    /** riding tail first */
    fakie: boolean;
    air: boolean; airT: number;
    /** only carried off by a bump, not jumped: one goes on steering, and isn't thrown into a spin */
    bump: boolean;
    /** in the air: turned round and over since the take-off, and how fast */
    spin: number; spinV: number; flip: number; flipV: number;
    grab: number; grabT: number[];
    /** the legs bent for a jump, 0..1 */
    charge: number; held: boolean;
    /** what presses one down on the snow now, in g (1 standing still) */
    load: number;
    /** how far off one was when helped straight in the air (rad) */
    fix: number;
    /** sliding sideways (m/s), for the spray and the sound */
    slip: number;
    /** down: seconds left */
    down: number;
    /** on groomed snow, 0..1 */
    firm: number;
    /** where the last jump left the snow */
    fromX: number; fromY: number; fromZ: number;
    /** the kicker it left from (or -1), and those jumped since the top, a bit each */
    kicker: number; jumps: number;
    /** the rail one slides on (or -1; it counts as in the air), how far beside its middle still, and metres slid in this jump, and of them sideways on */
    rail: number; side: number; slid: number; across: number;
    /** the last place one stood well, to get up at */
    safeX: number; safeZ: number; safeT: number;
    t: number; score: number; topSpeed: number; still: number;
    /** getting nowhere against something: since when (s), and where */
    held0: number; heldX: number; heldZ: number;
    /** how many times in a row at one place, and where */
    times: number; caughtX: number; caughtZ: number;
    /** where one has come, a point every `APART` m, the newest last: to start again at (never changed in place) */
    trail: readonly (readonly [number, number])[];
};

export const G = 9.81;
/** Gravity in the air: a little less, so a jump is worth looking at. */
export const AIR_G = 8.6;
export const DT = 1 / 120;
const MAX = 46;

export function newRider(w: World, gear: Gear, x = START.x, z = START.z, yaw = 0): Rider {
    const g = ground(w, x, z, [0, 0, 0]);
    return {
        gear, x, y: g[0]!, z, vx: 0, vy: 0, vz: 0, yaw, edge: 0, edgeV: 0, skid: 0, fakie: false, air: false, airT: 0, bump: false,
        spin: 0, spinV: 0, flip: 0, flipV: 0, grab: 0, grabT: [0, 0, 0, 0, 0], charge: 0, held: false, load: 1, fix: 0, slip: 0, down: 0, firm: 1,
        fromX: x, fromY: g[0]!, fromZ: z, kicker: -1, jumps: 0, rail: -1, side: 0, slid: 0, across: 0, safeX: x, safeZ: z, safeT: 0, t: 0, score: 0, topSpeed: 0, still: 0, held0: 0, heldX: x, heldZ: z, times: 0, caughtX: x, caughtZ: z, trail: [[x, z]],
    };
}
export const speedOf = (r: Rider) => Math.hypot(r.vx, r.vy, r.vz);
const toward = (a: number, b: number, d: number) => (a < b ? Math.min(b, a + d) : Math.max(b, a - d));

export const GRABS: Record<Gear, string[]> = {
    ski: ['', 'Mute', 'Safety', 'Japan', 'Tail'],
    board: ['', 'Indy', 'Melon', 'Method', 'Nose'],
};
/** What a jump was called and worth. */
export function trickOf(r: Pick<Rider, 'gear' | 'spin' | 'flip' | 'grabT' | 'airT'> & { slid?: number; across?: number }): { name: string; points: number } {
    const halves = Math.round(Math.abs(r.spin) / Math.PI), flips = Math.round(Math.abs(r.flip) / (2 * Math.PI)), parts: string[] = [];
    let p = 0;
    if (flips) { parts.push(`${flips > 1 ? (flips === 2 ? 'Dubbel ' : `${flips}× `) : ''}${r.flip > 0 ? 'framåtvolt' : 'bakåtvolt'}`); p += 500 * flips * (1 + 0.4 * (flips - 1)); }
    if (halves) { parts.push(`${halves * 180}`); p += 90 * halves * (1 + 0.18 * (halves - 1)); }
    let best = 0;
    for (let g = 1; g < 5; g++) if (r.grabT[g]! > r.grabT[best]!) best = g;
    if (best && r.grabT[best]! > 0.2) { parts.push(GRABS[r.gear][best]!); p += 100 + 180 * Math.min(2, r.grabT[best]!); }
    const slid = r.slid ?? 0, across = r.across ?? 0;
    if (slid > 2) { parts.push(across > slid * 0.3 ? (r.gear === 'ski' ? 'Railslide' : 'Boardslide') : '50-50'); p += 60 + 13 * slid + 15 * across; }
    if (!parts.length) return r.airT > 0.9 ? { name: 'Luftfärd', points: Math.round((60 * r.airT) / 10) * 10 } : { name: '', points: 0 };
    p = (p + 50 * r.airT) * (1 + 0.3 * (parts.length - 1));
    const name = parts.join(' ');
    return { name: name[0]!.toUpperCase() + name.slice(1), points: Math.round(p / 10) * 10 };
}

const g3 = [0, 0, 0], g4 = [0, 0, 0];

/** One step of DT. What happened is added to `out`. */
export function step(w: World, r: Rider, inp: Input, out: Event[], dt = DT) {
    r.t += dt;
    move(w, r, inp, dt, out); track(w, r);
    if (stuck(w, r, inp, dt)) loose(w, r, out);
}
function move(w: World, r: Rider, inp: Input, dt: number, out: Event[]) {
    if (r.down > 0) tumble(w, r, dt, out);
    else if (r.rail >= 0) grind(w, r, inp, dt, out);
    else if (r.air) fly(w, r, inp, dt, out);
    else ride(w, r, inp, dt, out);
    if (r.down <= 0 && r.rail < 0) { bump(w, r, out); if (r.down <= 0) shin(w, r, out); }
    const v = speedOf(r);
    if (v > r.topSpeed) r.topSpeed = v;
}

function ride(w: World, r: Rider, inp: Input, dt: number, out: Event[]) {
    const k = KITS[r.gear];
    ground(w, r.x, r.z, g3);
    // the snow's normal, and gravity along the slope
    const nl = 1 / Math.hypot(1, g3[1]!, g3[2]!), nx = -g3[1]! * nl, ny = nl, nz = -g3[2]! * nl;
    r.firm = hard(w, r.x, r.z);
    const press = Math.max(0, r.load);
    r.vx += G * ny * nx * dt; r.vy += (-G + G * ny * ny) * dt; r.vz += G * ny * nz * dt;
    let v = speedOf(r);

    // the edges: tipped towards where one steers, with a weight of their own; deeper the faster one goes
    const brake = inp.lean < -0.25 ? Math.min(1, -inp.lean) : 0, tuck = inp.lean > 0.25 ? Math.min(1, inp.lean) : 0;
    // (a goofy or fakie board: the toes are on the other side)
    const toes = r.fakie ? -inp.steer : inp.steer, tip = toes >= 0 ? k.tipR : k.tipL;
    const deep = 0.42 + 0.58 * Math.min(1, v / 13), want = inp.steer * tip * deep * (1 - 0.35 * tuck);
    r.edgeV += ((want - r.edge) * k.quick - r.edgeV * k.damp) * dt;
    r.edge += r.edgeV * dt;

    // the way the skis point, along the snow
    let fx = Math.sin(r.yaw), fz = Math.cos(r.yaw), fy = g3[1]! * fx + g3[2]! * fz;
    let fl = 1 / Math.hypot(fx, fy, fz); fx *= fl; fy *= fl; fz *= fl;
    let along = r.vx * fx + r.vy * fy + r.vz * fz;
    if (along < -1.2) { r.yaw = wrap(r.yaw + Math.PI); r.fakie = !r.fakie; fx = -fx; fy = -fy; fz = -fz; along = -along; }

    // the edge's curve: the more it is tipped the tighter, but never tighter than the snow can hold
    const e = Math.abs(r.edge), s = Math.sign(r.edge), snow = 0.72 + 0.28 * r.firm;
    const hold = k.hold * snow * (0.22 + 0.78 * Math.min(1, e / 0.75)) * Math.min(2, 0.35 + 0.65 * press) * (1 - 0.55 * brake);
    const carve = e < 0.03 ? 0 : along / (k.radius * Math.max(0.3, Math.cos(e) * 1.25 - 0.12 * e) / Math.min(1, e / 0.35));
    const can = hold / Math.max(4, along);
    const feet = k.pivot * Math.max(0, 1 - v / 14) * Math.abs(inp.steer) * (0.35 + 0.65 * Math.min(1, v / 1.5 + 0.4));
    let turn = Math.min(carve, can) * s + feet * Math.sign(inp.steer) + brake * inp.steer * 1.1;
    // left alone, the skis find the way one slides (and so, down the hill)
    if (Math.abs(inp.steer) < 0.08 && v > 0.8) {
        const way = Math.atan2(r.vx, r.vz), d = wrap(way - r.yaw);
        turn -= d * 3.2;
    }
    r.yaw = wrap(r.yaw - turn * dt);

    // braking throws them across the way one goes
    r.skid = toward(r.skid, brake * (r.edge < -0.05 ? -1 : r.edge > 0.05 ? 1 : r.skid < 0 ? -1 : 1), dt * (brake ? 5.5 : 4));

    // what slides sideways is held by the edge: that costs speed only when it slides
    fx = Math.sin(r.yaw); fz = Math.cos(r.yaw); fy = g3[1]! * fx + g3[2]! * fz;
    fl = 1 / Math.hypot(fx, fy, fz); fx *= fl; fy *= fl; fz *= fl;
    along = r.vx * fx + r.vy * fy + r.vz * fz;
    const sx = r.vx - fx * along, sy = r.vy - fy * along, sz = r.vz - fz * along, slip = Math.hypot(sx, sy, sz);
    if (slip > 1e-4) {
        // flat skis slide freely; an edge set bites
        const bite = Math.min(slip, (2.2 + hold * 1.15) * dt), q = bite / slip, before = v;
        r.vx -= sx * q; r.vy -= sy * q; r.vz -= sz * q;
        // a clean carve gives most of it back: the ski bends and lets go
        if (!brake && slip < 3.2) {
            const now = speedOf(r), back = now > 0.5 ? 1 + ((before - now) / now) * 0.72 : 1;
            r.vx *= back; r.vy *= back; r.vz *= back;
        }
    }
    r.slip = slip + brake * v * 0.55;

    // what holds one back: friction, the air, loose snow, the brake
    v = speedOf(r);
    const drag = k.drag + (k.tuck - k.drag) * tuck, soft = 1 - r.firm;
    const dec = G * ny * (k.mu * press + brake * 0.74 * (0.35 + 0.65 * Math.abs(r.skid))) + drag * v * v + k.loose * soft * v * (0.6 + 0.4 * e);
    if (v > 0) { const q = Math.max(0, v - dec * dt) / v; r.vx *= q; r.vy *= q; r.vz *= q; v *= q; }
    // a push on with the poles, or a little hop along on a board: nobody gets stuck on the flat
    const push = k.push || 3.2;
    if (tuck && v < push) { const a = (k.push ? 4.2 : 2.6) * (1 - v / push); r.vx += fx * a * dt; r.vy += fy * a * dt; r.vz += fz * a * dt; }
    if (v > MAX) { const q = MAX / v; r.vx *= q; r.vy *= q; r.vz *= q; }

    // the jump: bend the legs, let go
    if (inp.jump) { r.charge = Math.min(1, r.charge + dt / 0.55); r.held = true; }
    else if (r.held) {
        const pop = k.pop + (k.popMax - k.pop) * r.charge;
        r.vx += nx * pop * 0.5; r.vy += pop * (0.5 * ny + 0.5); r.vz += nz * pop * 0.5;
        leave(r, inp, pop, out);
        r.held = false; r.charge = 0;
        r.x += r.vx * dt; r.y += r.vy * dt; r.z += r.vz * dt;
        return;
    }

    // on along the snow. Where it falls away faster than the legs can follow, one is in the air
    const x = r.x + r.vx * dt, z = r.z + r.vz * dt, y = r.y + r.vy * dt;
    ground(w, x, z, g4);
    const need = (g4[0]! - y) / (dt * dt);
    r.load += ((need > 0 ? Math.min(3.5, 1 + need / G) : Math.max(0, 1 + need / G)) - r.load) * Math.min(1, dt * 14);
    r.x = x; r.z = z;
    // (bent legs stretch: they press the skis down one and a half g more than gravity does)
    if (y - g4[0]! > 0.004 + 1.5 * G * dt * dt + (v > 6 ? 0 : 0.05) && v > 3) { r.y = y; leave(r, inp, 0, out); return; }
    r.y = g4[0]!;
    const ml = 1 / Math.hypot(1, g4[1]!, g4[2]!), mx = -g4[1]! * ml, my = ml, mz = -g4[2]! * ml, into = r.vx * mx + r.vy * my + r.vz * mz;
    // the snow turns the speed along itself; the legs take the blow, so little is lost
    const was = speedOf(r);
    r.vx -= mx * into; r.vy -= my * into; r.vz -= mz * into;
    const now = speedOf(r);
    if (now > 0.5 && was > now) { const q = 1 + ((was - now) / now) * 0.9; r.vx *= q; r.vy *= q; r.vz *= q; }

    r.safeT += dt;
    if (r.safeT > 0.6 && v < 24 && my > 0.8) { r.safeT = 0; r.safeX = r.x; r.safeZ = r.z; }
    r.still = v < 0.6 ? r.still + dt : 0;
}

/** How long after the snow is gone (s) a jump let go of still counts: at a lip nobody is that exact. */
const LATE = 0.13;

/** Off the snow. */
function leave(r: Rider, inp: Input, pop: number, out: Event[]) {
    const k = KITS[r.gear];
    r.air = true; r.airT = 0; r.slid = 0; r.across = 0; r.spin = 0; r.flip = 0; r.grab = 0; r.grabT = [0, 0, 0, 0, 0];
    // wound up on the edge: a jump out of a turn starts the spin
    r.spinV = pop > 0 ? inp.steer * k.spin * (0.15 + 0.3 * r.charge) + r.edge * 0.4 : 0;
    r.flipV = pop > 0 && Math.abs(inp.lean) > 0.5 && r.charge > 0.4 ? inp.lean * k.flip * 0.35 : 0;
    r.fromX = r.x; r.fromY = r.y; r.fromZ = r.z; r.kicker = kickerOf(r.x, r.z); r.bump = pop === 0 && r.kicker < 0; r.load = 0; r.fix = 0; r.skid = 0; r.slip = 0;
    out.push({ type: 'takeoff', pop });
}

function fly(w: World, r: Rider, inp: Input, dt: number, out: Event[]) {
    const k = KITS[r.gear];
    r.airT += dt;
    r.vy -= AIR_G * dt;
    const v = speedOf(r), d = 1 - 0.0016 * v * dt;
    r.vx *= d; r.vy *= d; r.vz *= d;
    // drawn together (a grab) one turns faster, stretched out slower, as a figure skater does
    r.grab = inp.grab;
    if (inp.grab > 0) r.grabT[inp.grab]! += dt;
    const small = inp.grab ? 1.22 : 1;
    // how far to the snow below, in seconds: near it the body straightens up by itself
    ground(w, r.x + r.vx * 0.25, r.z + r.vz * 0.25, g4);
    const near = r.y + r.vy * 0.25 - g4[0]! < 0.4;
    // off a bump, steering bends the way a little; the turning round comes only once one has been up a while
    const free = r.bump ? Math.max(0.05, Math.min(1, (r.airT - 0.45) / 0.6)) : 1;
    if (r.bump) { const h = Math.hypot(r.vx, r.vz), a = -inp.steer * (1 - free) * Math.min(0.5, 5 / Math.max(6, h)) * dt, c = Math.cos(a), s = Math.sin(a), vx = r.vx * c + r.vz * s; r.vz = r.vz * c - r.vx * s; r.vx = vx; r.yaw = wrap(r.yaw + a); }
    const spinTo = inp.steer * k.spin * small * free, flipTo = inp.lean * k.flip * small;
    r.spinV += (spinTo - r.spinV) * (1 - Math.exp(-dt * (Math.abs(inp.steer) > 0.1 ? 5 : near ? 7 : 2.4)));
    r.flipV += (flipTo - r.flipV) * (1 - Math.exp(-dt * (Math.abs(inp.lean) > 0.3 ? 4.5 : near ? 7 : 2.4)));
    if (near) {
        // let go of the keys and one is helped the last bit to a whole half turn, or a flip nearly done
        // (help costs points: `fix`)
        if (Math.abs(inp.steer) < 0.1 || (r.bump && Math.abs(r.spin) < 1.3)) { const t = Math.round(r.spin / Math.PI) * Math.PI, q = t - r.spin; r.fix = Math.max(r.fix, Math.abs(q)); r.spin += q * Math.min(1, dt * 11); }
        if (Math.abs(inp.lean) < 0.3) { const t = Math.round(r.flip / (2 * Math.PI)) * 2 * Math.PI, q = t - r.flip; if (Math.abs(q) < 1.1) r.flip += q * Math.min(1, dt * 9); }
    }
    r.spin += r.spinV * dt; r.flip += r.flipV * dt;
    r.edge += -r.edge * Math.min(1, dt * 5); r.edgeV = 0;
    if (r.held && !inp.jump && r.charge > 0) {
        const pop = k.pop + (k.popMax - k.pop) * r.charge;
        r.vy += pop; r.spinV += inp.steer * k.spin * (0.15 + 0.3 * r.charge);
        r.bump = false; out.push({ type: 'takeoff', pop });
    }
    r.held = inp.jump;
    if (!inp.jump || r.airT > LATE) r.charge = 0;
    r.x += r.vx * dt; r.y += r.vy * dt; r.z += r.vz * dt;
    if (alight(w, r, inp, out)) return;
    ground(w, r.x, r.z, g3);
    if (r.y > g3[0]!) return;
    land(r, out);
}

/** Down on a rail, if one is under the skis and one goes its way: the jump isn't over, it goes on along it. */
function alight(w: World, r: Rider, inp: Input, out: Event[]): boolean {
    for (let i = 0; i < w.rails.length; i++) {
        const q = w.rails[i]!; if (Math.abs(r.x - q.x) > 30 || Math.abs(r.z - q.z) > 30) continue;
        const s = along(q, r.x, r.z), u = beside(q, r.x, r.z); if (s < 0 || s > q.len - 0.5 || Math.abs(u) > 0.9) continue;
        const top = topAt(q, s), v = r.vx * Math.sin(q.yaw) + r.vz * Math.cos(q.yaw);
        if (r.y > top + 0.02 || r.y < top - 0.3 || r.vy - v * steepAt(q, s) > 0.6 || v < 2 || v < 0.75 * Math.hypot(r.vx, r.vz) || Math.abs(wrap(r.flip)) > 0.95) continue;
        r.rail = i; r.side = u; r.bump = false; r.flip = Math.round(r.flip / (2 * Math.PI)) * 2 * Math.PI; r.flipV = 0; r.grab = 0; r.charge = 0; r.held = inp.jump; r.fix = 0;
        out.push({ type: 'rail', rail: i }); return true;
    }
    return false;
}

/** Along a rail. Steering turns one round on it; let go and one stands along it or square across, whichever is
 *  nearer, and before its end one is helped straight. */
function grind(w: World, r: Rider, inp: Input, dt: number, out: Event[]) {
    const k = KITS[r.gear], q = w.rails[r.rail]!, sx = Math.sin(q.yaw), cz = Math.cos(q.yaw);
    let s = along(q, r.x, r.z), v = r.vx * sx + r.vz * cz, m = steepAt(q, s);
    // (never slower than a walk: nobody is left standing on one)
    v = Math.max(2.5, v - ((G * m) / (1 + m * m) + 0.5 + 0.004 * v * v) * dt);
    s += v * dt; m = steepAt(q, Math.min(s, q.len)); r.side *= Math.exp(-12 * dt);
    r.x = q.x + s * sx + r.side * cz; r.z = q.z + s * cz - r.side * sx; r.y = topAt(q, s); r.vx = v * sx; r.vz = v * cz; r.vy = v * m;
    const steers = Math.abs(inp.steer) > 0.1, off = () => { r.rail = -1; r.airT = Math.max(r.airT, LATE); r.fromX = r.x; r.fromY = r.y; r.fromZ = r.z; };
    r.spinV += ((steers ? inp.steer * 4.4 : 0) - r.spinV) * (1 - Math.exp(-dt * 9)); r.spin += r.spinV * dt;
    if (!steers) { const part = q.len - s < v * 0.38 ? Math.PI : Math.PI / 2, a = r.yaw - r.spin - q.yaw; r.spin += (a - Math.round(a / part) * part) * Math.min(1, dt * 9); }
    r.slid += v * dt; if (Math.abs(Math.sin(r.yaw - r.spin - q.yaw)) > 0.7) r.across += v * dt;
    r.edge -= r.edge * Math.min(1, dt * 8); r.edgeV = 0; r.load = 1;
    if (inp.jump) { r.charge = Math.min(1, r.charge + dt / 0.55); r.held = true; }
    else if (r.held) {
        const pop = (k.pop + (k.popMax - k.pop) * r.charge) * 0.85;
        off(); r.vy += pop; r.spinV += inp.steer * k.spin * (0.15 + 0.3 * r.charge); r.held = false; r.charge = 0; out.push({ type: 'takeoff', pop }); return;
    }
    if (s >= q.len) off();
}

/** Into a rail from the side: it turns one along itself, and straight at it fast is a fall. */
function shin(w: World, r: Rider, out: Event[]) {
    for (const q of w.rails) {
        if (Math.abs(r.x - q.x) > 30 || Math.abs(r.z - q.z) > 30) continue;
        const s = along(q, r.x, r.z), u = beside(q, r.x, r.z), reach = q.kind === 'bar' ? 0.3 : 0.45;
        if (s < 0 || s > q.len || Math.abs(u) > reach || r.y > topAt(q, s) - 0.3) continue;
        const sx = Math.sin(q.yaw), cz = Math.cos(q.yaw), to = u < 0 ? -1 : 1, into = -(r.vx * cz - r.vz * sx) * to, d = to * reach - u;
        r.x += d * cz; r.z -= d * sx; if (!r.air) { ground(w, r.x, r.z, g4); r.y = g4[0]!; }
        if (into <= 0) continue;
        r.vx += cz * to * into; r.vz -= sx * to * into; const less = 1 - 0.03 * Math.min(6, into); r.vx *= less; r.vz *= less;
        if (!r.air && Math.hypot(r.vx, r.vz) > 1) r.yaw = wrap(r.yaw + wrap(Math.atan2(r.vx, r.vz) - r.yaw) * 0.5);
        if (into > 9) { crash(r, 'post', out); return; }
    }
}

function land(r: Rider, out: Event[]) {
    r.y = g3[0]!; r.air = false;
    const nl = 1 / Math.hypot(1, g3[1]!, g3[2]!), nx = -g3[1]! * nl, ny = nl, nz = -g3[2]! * nl;
    const into = -(r.vx * nx + r.vy * ny + r.vz * nz);
    r.vx += nx * into; r.vy += ny * into; r.vz += nz * into;
    const heading = r.yaw - r.spin, flat = Math.hypot(r.vx, r.vz);
    // how far off the way one goes the skis point (either end first), and how far from upright
    let off = 0, tail = false;
    if (flat > 2.5) { off = Math.abs(wrap(heading - Math.atan2(r.vx, r.vz))); if (off > Math.PI / 2) { off = Math.PI - off; tail = true; } }
    const over = Math.abs(wrap(r.flip));
    const dist = Math.hypot(r.x - r.fromX, r.z - r.fromZ);
    const slow = flat < 7 ? 0.45 : 0;
    if (over > 0.95 || off > 1.0 + slow || into > 17) { crash(r, 'landing', out); return; }
    const clean = 1 - Math.min(1, Math.max(off / 0.9, over / 0.9, r.fix / 2.2, (into - 8) / 9));
    // sideways on, the edges take speed; hard down, so do the legs
    const q = 1 - 0.35 * Math.min(1, off) - 0.02 * Math.max(0, into - 5);
    r.vx *= q; r.vy *= q; r.vz *= q;
    r.yaw = wrap(heading);
    if (tail) { r.yaw = wrap(r.yaw + Math.PI); r.fakie = !r.fakie; }
    if (flat > 2.5) r.yaw = wrap(r.yaw + wrap(Math.atan2(r.vx, r.vz) - r.yaw) * 0.6);
    const t = trickOf(r);
    out.push({ type: 'land', hard: into, clean, air: r.airT, dist });
    if (t.points > 0) { const p = Math.round((t.points * (0.6 + 0.4 * clean)) / 10) * 10; r.score += p; out.push({ type: 'trick', name: t.name, points: p }); }
    if (r.kicker >= 0 && dist > 6 && beyond(KICKERS[r.kicker]!, r.x, r.z)) {
        const k = KICKERS[r.kicker]!, bit = 1 << r.kicker, first = !(r.jumps & bit);
        const wish = k.wish === 'flip' ? Math.abs(r.flip) > 5 : k.wish === 'spin' ? Math.abs(r.spin) > 5.5 : k.wish === 'grab' ? Math.max(...r.grabT) > 0.3 : false;
        const p = first ? Math.round(30 * k.size) * 10 + (wish ? 500 : 0) : 0;
        r.jumps |= bit; r.score += p; out.push({ type: 'jump', k: r.kicker, first, wish, points: p });
    }
    r.kicker = -1; r.slid = 0; r.across = 0;
    r.spin = 0; r.spinV = 0; r.flip = 0; r.flipV = 0; r.grab = 0; r.load = Math.min(3.5, 1 + into * 0.3); r.charge = 0;
}

/** Down one goes. */
export function crash(r: Rider, why: Why, out: Event[]) {
    r.down = 1.9; r.kicker = -1; r.rail = -1; r.slid = 0; r.across = 0; r.air = false; r.charge = 0; r.held = false; r.grab = 0; r.edge = 0; r.edgeV = 0; r.skid = 0;
    r.vx *= 0.7; r.vy *= 0.7; r.vz *= 0.7;
    r.yaw = wrap(r.yaw - r.spin); r.spin = 0; r.spinV = 0;
    out.push({ type: 'crash', why });
}

function tumble(w: World, r: Rider, dt: number, out: Event[]) {
    r.down -= dt;
    ground(w, r.x, r.z, g3);
    const above = r.y - g3[0]!;
    if (above > 0.05) r.vy -= AIR_G * dt;
    else {
        const v = speedOf(r), q = Math.max(0, v - (5.5 + 0.35 * v) * dt) / (v || 1);
        r.vx *= q; r.vz *= q; r.vy = g3[1]! * r.vx + g3[2]! * r.vz; r.slip = v;
    }
    r.x += r.vx * dt; r.y += r.vy * dt; r.z += r.vz * dt;
    r.flip += Math.min(9, speedOf(r)) * 0.55 * dt;
    ground(w, r.x, r.z, g3);
    if (r.y < g3[0]!) r.y = g3[0]!;
    if (r.down > 0) return;
    // up again, facing across towards down the hill
    r.down = 0; r.flip = 0; r.flipV = 0; r.air = false; r.y = g3[0]!; r.fakie = false; r.load = 1;
    const down = Math.atan2(-g3[1]!, -g3[2]!);
    r.yaw = down; r.vx = Math.sin(down) * 1.5; r.vz = Math.cos(down) * 1.5; r.vy = g3[1]! * r.vx + g3[2]! * r.vz;
    out.push({ type: 'up' });
}

/** Trees, rocks and posts: a glancing touch turns one aside, a straight one is a fall. */
function bump(w: World, r: Rider, out: Event[]) {
    const l: readonly Solid[] = w.near(r.x, r.z);
    for (let i = 0; i < l.length; i++) {
        const s = l[i]!, dx = r.x - s.x, dz = r.z - s.z, reach = s.r + 0.28, d2 = dx * dx + dz * dz;
        if (d2 > reach * reach) continue;
        // over it
        ground(w, s.x, s.z, g4);
        if (r.y > g4[0]! + s.top) continue;
        const d = Math.sqrt(d2) || 1, nx = dx / d, nz = dz / d, into = -(r.vx * nx + r.vz * nz);
        r.x = s.x + nx * reach; r.z = s.z + nz * reach;
        if (into <= 0) continue;
        r.vx += nx * into; r.vz += nz * into;
        if (into > 5.5) { r.vx += nx * into * 0.25; r.vz += nz * into * 0.25; crash(r, s.kind, out); return; }
        r.vx *= 0.92; r.vz *= 0.92;
        if (!r.air) { ground(w, r.x, r.z, g4); r.y = g4[0]!; }
    }
}

/** So long one may get nowhere against a rock or a trunk (s), and within so many metres. */
const HELD = 2, NOWHERE = 1.2;
/** Whether one is caught: wants on (or the hill pulls), and something solid is in the way. Who brakes stands there by choice. */
function stuck(w: World, r: Rider, inp: Input, dt: number): boolean {
    if (r.down > 0 || r.rail >= 0 || inp.lean < -0.25 || Math.hypot(r.x - r.heldX, r.z - r.heldZ) > NOWHERE) { r.held0 = 0; r.heldX = r.x; r.heldZ = r.z; return false; }
    r.held0 += dt;
    if (r.held0 < HELD) return false;
    ground(w, r.x, r.z, g4);
    if ((inp.lean > 0.25 || Math.hypot(g4[1]!, g4[2]!) > 0.12) && !room(w, r.x, r.z, 0.35)) return true;
    r.held0 = 0; return false;
}
/** Whether nothing solid is within `d` m of somebody standing here. */
const room = (w: World, x: number, z: number, d: number) => !w.near(x, z).some((s) => Math.hypot(s.x - x, s.z - z) < s.r + 0.28 + d);

/** The track kept: a point every so many metres (m), so many of them, and how far back one starts again at least (m). */
const APART = 7, KEPT = 24, BACK = 12;
function track(w: World, r: Rider) {
    const [x, z] = r.trail[r.trail.length - 1]!;
    if (!r.air && r.down <= 0 && Math.hypot(r.x - x, r.z - z) > APART && room(w, r.x, r.z, 1)) r.trail = [...r.trail.slice(1 - KEPT), [r.x, r.z]];
}

/** Standing still at a place, facing down the hill, with what was won so far. */
function stand(w: World, r: Rider, x: number, z: number): Rider {
    const n = newRider(w, r.gear, x, z), g = ground(w, x, z, [0, 0, 0]);
    n.yaw = Math.hypot(g[1]!, g[2]!) > 0.08 ? Math.atan2(-g[1]!, -g[2]!) : r.yaw;
    n.score = r.score; n.jumps = r.jumps; n.topSpeed = r.topSpeed; n.t = r.t;
    return n;
}
/** Caught: from a standstill again, up one's own track, at the nearest point from where a trial ride gets past. Only
 *  when none does, or the third time in a row at one place, on the nearest free snow round about. It costs the time and the speed, and a race's clock runs on. */
function loose(w: World, r: Rider, out: Event[]) {
    const cx = r.x, cz = r.z, times = Math.hypot(cx - r.caughtX, cz - r.caughtZ) < 8 ? r.times + 1 : 1;
    const to = (n: Rider, trail: Rider['trail']) => { n.trail = trail; n.times = times; n.caughtX = cx; n.caughtZ = cz; Object.assign(r, n); out.push({ type: 'back' }); };
    if (times < 3) for (let i = r.trail.length - 1; i >= 0; i--) {
        const [x, z] = r.trail[i]!; if (Math.hypot(x - r.x, z - r.z) < BACK) continue;
        const n = stand(w, r, x, z); if (getsAway(w, n, 25)) return to(n, r.trail.slice(0, i + 1));
    }
    const g = ground(w, r.x, r.z, [0, 0, 0]), down = Math.atan2(-g[1]!, -g[2]!);
    // (below it first, then on every side)
    for (const [i0, i1] of [[0, 5], [5, 12]] as const) for (let d = 2; d <= 24; d += 2) for (let i = i0; i < i1; i++) {
        const a = down + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 6), x = r.x + Math.sin(a) * d, z = r.z + Math.cos(a) * d;
        if (!room(w, x, z, 0.5)) continue;
        const n = stand(w, r, x, z); if (getsAway(w, n, 8)) return to(n, [[x, z]]);
    }
    r.held0 = 0;
}
/** Whether somebody starting there and only pushing on comes `d` metres, on their feet. */
function getsAway(w: World, from: Rider, d: number): boolean {
    const r = { ...from, grabT: [...from.grabT] }, none: Event[] = [];
    for (let t = 0; t < 9; t += DT) { move(w, r, { ...NO_INPUT, lean: 1 }, DT, none); if (r.down > 0 || (t > 2 && r.still > 0.5)) return false; if (Math.hypot(r.x - from.x, r.z - from.z) > d) return true; }
    return false;
}

/** Back on one's feet where one last stood well. */
export function again(w: World, r: Rider) {
    const n = newRider(w, r.gear, r.safeX, r.safeZ);
    const g = ground(w, n.x, n.z, [0, 0, 0]);
    n.yaw = Math.hypot(g[1]!, g[2]!) > 0.08 ? Math.atan2(-g[1]!, -g[2]!) : 0;
    n.score = r.score; n.jumps = r.jumps; n.topSpeed = r.topSpeed; n.t = r.t;
    Object.assign(r, n);
}
