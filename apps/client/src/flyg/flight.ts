// The flight's rules: the ship Kantarellen, the jets at the legs, the parachute, and what one may bump into. Pure.
// Angles as the town has them: yaw 0 looks north (−z), growing to the left; pitch up is positive.
import { inKommun } from '@elmhood/protocol';
import type { Ground } from './land.ts';
import { LAND } from './landFile.ts';

export const DT = 1 / 60;
/** Seconds in the ship and with the jets: enough, flown straight, to reach the kommun's farthest corner (flight.test.ts). */
export const SHIP_TIME = 45, JET_TIME = 45;
export type Mode = 'ship' | 'jet' | 'chute' | 'down';
export type Input = { x: number; y: number; fast: boolean; slow: boolean };
export const STILL: Input = { x: 0, y: 0, fast: false, slow: false };
export type Flyer = { mode: Mode; x: number; y: number; z: number; yaw: number; pitch: number; roll: number; v: number; vy: number; left: number; age: number; out: boolean; wet: boolean; /** seconds left of a ring's push */ boost: number };

type Kind = { slow: number; cruise: number; fast: number; gain: number; turn: number; climb: number; clear: number; top: number };
/** `clear`: how high over trees and roofs it is held by itself, `top`: over the ground, where it levels out. */
export const KIND: Record<'ship' | 'jet', Kind> = {
    ship: { slow: 70, cruise: 170, fast: 600, gain: 1.1, turn: 0.85, climb: 0.75, clear: 28, top: 1500 },
    jet: { slow: 28, cruise: 75, fast: 205, gain: 1.6, turn: 1.35, climb: 1.05, clear: 6, top: 900 },
};
const CHUTE = { fwd: 15, sink: 5.2, turn: 1.0 };
const near = (a: number, b: number, k: number) => a + (b - a) * (1 - Math.exp(-k * DT));

/** What stands on the land: roofs by their houses, and the forest's height. */
export class Obstacles {
    private cells = new Map<number, number[]>(); private a: Float64Array; readonly g: Ground;
    constructor(g: Ground) {
        this.g = g;
        const h = g.land.things.houses; this.a = new Float64Array(h.length * 6);
        h.forEach((q, i) => { const [cx, cz, an, len, wid] = q.o; this.a.set([cx, cz, an, len / 2, wid / 2, (q.b + q.h + (q.r === 'flat' ? 0 : q.rh)) / 100], i * 6); const r = Math.hypot(len, wid) / 2; for (let j = Math.floor((cz - r) / 50); j <= (cz + r) / 50; j++) for (let k = Math.floor((cx - r) / 50); k <= (cx + r) / 50; k++) { const key = j * 4001 + k, l = this.cells.get(key); if (l) l.push(i); else this.cells.set(key, [i]); } });
    }
    /** the roof over (x, z), `pad` m out from its walls too; -Infinity where none */
    roof(x: number, z: number, pad = 0): number {
        let y = -Infinity; const l = this.cells.get(Math.floor(z / 50) * 4001 + Math.floor(x / 50)); if (!l) return y;
        for (const i of l) { const o = i * 6, a = this.a, dx = x - a[o]!, dz = z - a[o + 1]!, c = Math.cos(a[o + 2]!), s = Math.sin(a[o + 2]!); if ((Math.abs(dx * c + dz * s) <= a[o + 3]! + pad && Math.abs(-dx * s + dz * c) <= a[o + 4]! + pad)) y = Math.max(y, a[o + 5]!); }
        return y;
    }
    /** what one flies over at (x, z): the ground, the wood on it or a roof */
    top(x: number, z: number, pad = 4) { const y = this.g.height(x, z); return Math.max(this.g.kind(x, z) === LAND.forest ? y + 13 : y, this.roof(x, z, pad)); }
}

export const newFlyer = (x: number, y: number, z: number, yaw: number): Flyer => ({ mode: 'ship', x, y, z, yaw, pitch: 0, roll: 0, v: 40, vy: 0, left: SHIP_TIME, age: 0, out: false, wet: false, boost: 0 });

/** Out through the back of the ship, with the ship's way kept for a moment. */
export function jump(f: Flyer) { if (f.mode !== 'ship') return; f.mode = 'jet'; f.left = JET_TIME; f.age = 0; f.y -= 6; f.v = Math.min(f.v, KIND.jet.fast * 1.25); f.pitch = -0.25; }
export function openChute(f: Flyer) { if (f.mode !== 'jet') return; f.mode = 'chute'; f.left = 0; f.age = 0; f.vy = f.v * Math.sin(f.pitch); f.v *= Math.cos(f.pitch); f.pitch = 0; }

/** Through a ring: thrown forward for a while, faster than one can fly by oneself. */
export const BOOST = 1.6, PUSHED = 1.25;
export function push(f: Flyer) { if (f.mode !== 'ship' && f.mode !== 'jet') return; f.boost = BOOST; f.v = Math.max(f.v, KIND[f.mode].fast * 0.8); }

/** One step of 1/60 s. True: it went over to the next way of flying by itself. */
export function step(f: Flyer, inp: Input, w: Obstacles): boolean {
    if (f.mode === 'down') return false;
    f.age += DT; const s = Math.sin(f.yaw), c = Math.cos(f.yaw), border = w.g.land.things.border;
    if (f.mode === 'chute') {
        const pull = inp.slow || inp.y > 0.3 ? Math.max(inp.slow ? 1 : 0, inp.y) : 0, dive = inp.fast ? 1 : Math.max(0, -inp.y);
        f.v = near(f.v, CHUTE.fwd * (1 - 0.5 * pull + 0.75 * dive), 1.3); f.vy = near(f.vy, -CHUTE.sink * (1 - 0.32 * pull + 1.7 * dive), f.age < 1.2 ? 2.6 : 1.6);
        f.yaw -= inp.x * CHUTE.turn * DT; f.roll = near(f.roll, inp.x * 0.45, 3); f.x -= s * f.v * DT; f.z -= c * f.v * DT; f.y += f.vy * DT;
        const g = w.g.height(f.x, f.z), roof = w.roof(f.x, f.z), floor = Math.max(g, roof); if (f.y <= floor) {
            // (into a wall: down along it; from over a roof: on it)
            if (roof > g && f.y < roof - 2.5) { f.x += s * f.v * DT * 2; f.z += c * f.v * DT * 2; f.v = 0; if (f.y > g) return false; }
            f.y = Math.max(g, f.y); f.mode = 'down'; f.v = f.vy = 0; f.roll = 0; f.wet = w.g.kind(f.x, f.z) === LAND.water; return true;
        }
    } else {
        const k = KIND[f.mode], want = f.boost > 0 ? k.fast * PUSHED : inp.fast ? k.fast : inp.slow ? k.slow : k.cruise; f.v = near(f.v, want, k.gain);
        const top = Math.max(w.top(f.x, f.z), w.top(f.x - s * f.v * 0.35, f.z - c * f.v * 0.35), w.top(f.x - s * f.v * 0.8, f.z - c * f.v * 0.8)), over = f.y - top, fine = 1 / (1 + f.v / 700);
        f.yaw -= inp.x * k.turn * fine * DT; f.roll = near(f.roll, inp.x * (f.mode === 'ship' ? 0.75 : 0.6), 4);
        let aim = inp.y * k.climb; const high = f.y - w.g.height(f.x, f.z); if (high > k.top - 250) aim = Math.min(aim, Math.max(-0.2, (k.top - high) / 250 * k.climb));
        // near the trees and the roofs it is lifted over them, softly: one can't crash
        const room = k.clear + f.v * 0.16; if (over < room) aim = Math.max(aim, Math.min(0.9, (1 - over / room) * 1.1));
        f.pitch = near(f.pitch, aim, 2.6); f.vy = f.v * Math.sin(f.pitch); const h = f.v * Math.cos(f.pitch); f.x -= s * h * DT; f.z -= c * h * DT; f.y += f.vy * DT; f.y = Math.max(f.y, w.top(f.x, f.z) + k.clear * 0.4);
        f.left -= DT; f.boost = Math.max(0, f.boost - DT);
    }
    // out over the border: turned round towards the middle again
    f.out = !inKommun({ rings: border }, f.x, f.z); if (f.out) { let d = Math.atan2(f.x, f.z) - f.yaw; d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2; f.yaw += Math.sign(d) * Math.min(Math.abs(d), 1.5 * DT); f.v = Math.min(f.v, 260); }
    if (f.left <= 0 && f.mode === 'ship') { jump(f); return true; }
    if (f.left <= 0 && f.mode === 'jet') { openChute(f); return true; }
    return false;
}
