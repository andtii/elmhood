// The local player on a trampoline: the hop up onto it, the bouncing (bounce.ts), the hop down again to where they
// came from. While it lasts it moves the body itself, a tick at a time. Run by player/Player.tsx.
import { btn, type By } from '../input/playing.ts';
import { FOOT, type PlayerBody } from '../physics/playerBody.ts';
import { Bounce, TOP, hopAt, type Hit, type Input } from './bounce.ts';
import { FRAME_R, MAT_R, SOLID_HALF, matNear, type Mat } from './mats.ts';
import { giveWay, roomOn } from './room.ts';
import type { Other } from '../player/beside.ts';
import { downSound, matSound, trickSound, upSound } from './sound.ts';
import { TRICKS, animOf } from './tricks.ts';

/** The way to face (yaw) on it: `yaw`, or the first way round where `free` (how far the camera gets behind, m) has room enough for it. */
export function roomBehind(yaw: number, free: (yaw: number) => number, enough: number): number {
    let best = yaw, most = -1;
    for (const a of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.2, -2.2, 2.7, -2.7, Math.PI]) {
        const d = free(yaw + a);
        if (d >= enough) return yaw + a;
        if (d > most + 0.3) { most = d; best = yaw + a; }
    }
    return best;
}

type P = { x: number; y: number; z: number };
/** How near its frame one may step up (m), the time of the hop on or off (s), and how far beside it one lands (m). */
const REACH = 0.95, HOP = 0.45, BESIDE = SOLID_HALF * Math.SQRT2 + 0.35;
/** A jump this near its frame, and at most so far under the mat, is up on it (m). */
const EDGE = 0.35, UP = 0.25;
/** What one is told first, for so many hops. */
const TAUGHT = 4;

type On = { mat: Mat; spot: P; /** where they came from: there is a way out from there */ from: P | null; hop: { a: P; b: P; t: number; up: boolean } | null; b: Bounce; hops: number };

export class Jumper {
    on: On | null = null;
    /** `others`: who else is on a trampoline now (others.ts) */
    constructor(private readonly others: (m: Mat) => readonly Other[] = () => []) {}
    /** What is said on the screen, and for how much longer (s). */
    line = ''; private said = 0; private combo: string[] = [];
    /** Where they last stood beside the trampoline they are at. */
    private beside: P | null = null;

    /** The trampoline one could step up on from the ground here. */
    near(p: P): Mat | null {
        const m = matNear(p.x, p.y, p.z, FRAME_R + REACH);
        return m && p.y < m.y - 0.3 ? m : null;
    }

    /** Up onto the trampoline here (X). */
    step(b: PlayerBody): boolean {
        const m = this.near(b.curr);
        if (m) this.begin(b, m, { x: b.curr.x, y: b.curr.y, z: b.curr.z });
        return !!m;
    }

    /** Each tick on foot: a jump at its edge takes them up on one, and so does coming down on its mat. */
    walked(b: PlayerBody) {
        const p = b.curr, m = matNear(p.x, p.y, p.z, 4);
        if (!m) { this.beside = null; return; }
        const d = Math.hypot(p.x - m.x, p.z - m.z);
        if (!b.motor.grounded) { if (d < FRAME_R + EDGE && p.y > m.y - UP && b.motor.vy < 2 && (d < MAT_R || p.y < m.y + 0.4)) this.begin(b, m, this.beside); }
        else if (p.y < m.y - 0.3) { if (d > SOLID_HALF + 0.15) this.beside = { x: p.x, y: p.y, z: p.z }; }
        else if (d < MAT_R + 0.3 && p.y < m.y + 0.25) this.begin(b, m, this.beside);
    }

    private begin(b: PlayerBody, mat: Mat, from: P | null) {
        const { x, y, z } = b.curr, d = Math.hypot(x - mat.x, z - mat.z), at = roomOn(x - mat.x, z - mat.z, this.others(mat));
        const spot = { x: mat.x + at.x, y: mat.y, z: mat.z + at.z };
        // falling onto the mat one goes on as one came; from its edge it is a hop up
        const over = d < MAT_R && y > mat.y - 0.05;
        this.on = { mat, spot, from, hop: over ? null : { a: { x, y, z }, b: spot, t: 0, up: true }, b: new Bounce(Math.max(0, y - mat.y), Math.max(-7, Math.min(-1, b.motor.vy))), hops: 0 };
        this.combo = []; this.line = ''; this.said = 0;
    }

    /** Down from it (X). */
    off(b: PlayerBody, ground: (x: number, z: number) => number | null) {
        const o = this.on;
        if (!o || (o.hop && !o.hop.up)) return;
        const { x, y, z } = b.curr;
        o.hop = { a: { x, y, z }, b: this.way(b, o, ground), t: 0, up: false };
    }

    /** Where to get down: where they came from, which has a way out; when they were put on it, the first clear place round it. */
    private way(b: PlayerBody, o: On, ground: (x: number, z: number) => number | null): P {
        if (o.from) return o.from;
        for (let i = 0; i < 16; i++) {
            const a = i * (Math.PI / 8), x = o.mat.x + Math.cos(a) * BESIDE, z = o.mat.z + Math.sin(a) * BESIDE, y = ground(x, z);
            if (y != null && b.clearAt(x, y, z)) return { x, y, z };
        }
        return { x: o.mat.x + BESIDE, y: ground(o.mat.x + BESIDE, o.mat.z) ?? o.mat.y - 0.75, z: o.mat.z };
    }

    /** Off it at once, whatever comes instead (a jump on the map, a game). */
    stop() { this.on = null; this.line = ''; this.beside = null; }

    tick(b: PlayerBody, i: Input, dt: number) {
        const o = this.on;
        if (!o) return;
        this.said = Math.max(0, this.said - dt);
        const p = b.curr;
        b.reset();
        if (o.hop) {
            const h = o.hop;
            h.t += dt;
            // over the frame's edge, however deep in the mat it starts
            const at = hopAt(h.a, h.b, h.t, HOP, 0.3 + Math.max(0, o.mat.y - Math.max(h.a.y, h.b.y)));
            b.moveTo(at.x, at.y + FOOT + (h.up ? 0 : 0.04 * Math.min(1, h.t / HOP)), at.z, dt);
            if (h.t < HOP) return;
            if (h.up) { o.hop = null; o.b = new Bounce(0, -3.2); } else { downSound(); b.reset(); this.stop(); }
            return;
        }
        const s = o.b.tick(dt, i), high = Math.min(1, o.b.height / TOP);
        if (s.land) {
            // (somebody hopped up in the same moment, to the same place: the later one gives way)
            const to = giveWay({ x: o.spot.x - o.mat.x, z: o.spot.z - o.mat.z }, this.others(o.mat));
            if (to) { o.spot.x = o.mat.x + to.x; o.spot.z = o.mat.z + to.z; }
        }
        // towards the place one bounces at, softly
        const k = Math.min(1, dt * 4);
        b.moveTo(p.x + (o.spot.x - p.x) * k, o.mat.y + o.b.y + FOOT, p.z + (o.spot.z - p.z) * k, dt);
        if (s.land) { matSound(high); this.combo = []; }
        if (s.up) { o.hops++; upSound(s.up, high); this.say(s.up); }
        if (s.trick) { trickSound(); this.combo.push(TRICKS[s.trick].name); this.say(''); }
    }

    private say(up: Hit | 'plain' | '') {
        const [a] = this.combo, n = this.combo.length;
        if (n) { this.line = n === 1 ? `${a}!` : this.combo.every((c) => c === a) ? `${n === 2 ? 'Dubbel' : 'Trippel'}${a!.toLowerCase()}!` : `${this.combo.join(' + ')}!`; this.said = 1.6; }
        else if (up === 'perfect') { this.line = 'Perfekt!'; this.said = 0.9; }
        else if (this.said === 0) this.line = '';
    }

    /** The two lines for the screen: a trick or how high, and at first what to do. */
    lines(by: By): [string, string] {
        const o = this.on;
        if (!o || (o.hop && !o.hop.up)) return ['', ''];
        const high = `${o.b.height.toFixed(1).replace('.', ',')} m`, best = `Högst ${o.b.best.toFixed(1).replace('.', ',')} m`;
        if (o.hops < TAUGHT) return [{ touch: 'Tryck Hoppa när du landar', keys: 'Tryck mellanslag när du landar', pad: `Tryck ${btn('A')} när du landar` }[by], by === 'keys' ? 'W, S i luften: volt · A, D: snurr' : 'Spaken i luften: volt och snurr'];
        return [this.said > 0 && this.line ? this.line : high, best];
    }

    /** What the others are told. */
    get anim() { return this.on ? animOf(this.on.hop ? null : this.on.b.told) : ''; }
}
