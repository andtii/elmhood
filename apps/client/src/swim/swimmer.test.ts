// The local player in a lake in a real Rapier world, in the game's order: the world steps, then the player moves.
import { beforeAll, describe, expect, it } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { PlayerBody } from '../physics/playerBody.ts';
import { DECK_UP, along, onJetty, over, upOn, type Jetty } from './jetty.ts';
import { COLD_S, FLOAT, REACH, SWIM, SWIM_FAST } from './rules.ts';
import { Swimmer, type Lake } from './swimmer.ts';

const DT = 1 / 60;
beforeAll(async () => { await RAPIER.init(); });

/** Land for x < 0; a lake at 0 whose bottom slopes to 3 m over the first 30 m and lies flat beyond; a jetty out from x = 8. */
const bottom = (x: number) => (x < 0 ? 0.2 : -Math.min(3, x * 0.1));
const JETTY: Jetty = { x: 8, z: 0, yaw: -Math.PI / 2, len: 14, wid: 2 };

function lakeside(cold = false, at = -3, y = 0.2, z = at < 0 ? 20 : 0) {
    const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }), xs = [-200, -0.5, 0, 30, 300], v: number[] = [], idx: number[] = [];
    xs.forEach((x, i) => { v.push(x, bottom(x), -100, x, bottom(x), 100); if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k, k - 1, k + 1); } });
    world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(v), new Uint32Array(idx)));
    world.createCollider(RAPIER.ColliderDesc.cuboid(JETTY.len / 2, 0.05, JETTY.wid / 2).setTranslation(JETTY.x + JETTY.len / 2, DECK_UP - 0.05, 0));
    const lake: Lake = {
        level: (x) => (x > 0 ? 0 : null), ground: bottom, shore: (x, z) => (x > 9 ? [9, z] : [x, z]), cold: () => cold,
        over: (x, z) => (over(JETTY, x, z) ? DECK_UP : null),
        deck: (x, z, dx, dz) => { const to = upOn(JETTY, x, z, dx, dz); return to && { x: to[0], y: DECK_UP, z: to[1] }; },
    };
    const b = new PlayerBody(RAPIER, world), s = new Swimmer(), seen = new Set<string>();
    b.place(at, y, z);
    let low = 9, seconds = 0;
    const run = (secs: number, vx = 0, vz = 0, press = false) => {
        low = 9;
        for (let t = 0; t < secs; t += DT) {
            world.step(); seconds += DT;
            if (s.on) s.tick(b, { vx: Math.sign(vx) * Math.min(Math.abs(vx), SWIM), vz, seconds, dive: press }, lake, DT);
            else { b.step(DT, { x: vx, z: vz, jump: press }); s.walked(b, lake); }
            press = false;
            seen.add(s.anim); low = Math.min(low, b.curr.y);
        }
    };
    return { b, lake, s, run, seen, low: () => low };
}

describe('in a lake', () => {
    it('one walks out, swims by oneself, floats, and walks up again', () => {
        const { b, s, run, seen } = lakeside();
        run(2, 3);
        expect(s.on).toBe(false);
        run(6, 3);
        expect(s.on).toBe(true);
        expect(b.curr.x).toBeGreaterThan(12);
        expect(b.curr.y).toBeCloseTo(-FLOAT, 1);
        const x = b.curr.x;
        run(6);
        expect(s.anim).toBe('swim-float');
        expect(b.curr.x - x).toBeLessThan(2);
        run(16, -3);
        expect(s.on).toBe(false);
        expect(b.curr.x).toBeLessThan(0);
        expect(b.curr.y).toBeCloseTo(0.2, 1);
        expect(seen.has('swim')).toBe(true);
    });

    it('a dive goes down and comes up by itself', () => {
        const { b, s, run, seen, low } = lakeside(false, 28, 0.3);
        run(3);
        expect(s.on).toBe(true);
        run(2, 0, 0, true);
        expect(seen.has('swim-under')).toBe(true);
        expect(low()).toBeLessThan(-1.8);
        expect(s.dive.down).toBe(true);
        run(3, 0, 0, true);
        expect(b.curr.y).toBeCloseTo(-FLOAT, 1);
    });

    it('from the jetty one jumps in, head first with speed and curled up without, and climbs up on it again', () => {
        for (const [v, how] of [[5, 'swim-dive'], [0.8, 'swim-bomb']] as const) {
            const { b, s, run, seen } = lakeside(false, 21.2, DECK_UP);
            run(0.3);
            expect(s.on, how).toBe(false);
            run(0.1, v);
            run(2.5, v, 0, true);
            expect(seen.has(how), how).toBe(true);
            expect(s.on, how).toBe(true);
            expect(s.splash).toBeGreaterThan(2);
            for (let i = 0; i < 90 && s.on; i++) run(0.1, -3);
            expect(s.on, how).toBe(false);
            run(0.3);
            expect(b.curr.y, how).toBeCloseTo(DECK_UP, 1);
            expect(over(JETTY, b.curr.x, b.curr.z), how).toBe(true);
        }
    });

    it('caught in the deck, one is lifted up on it', () => {
        const { b, s, run } = lakeside(false, 18, 0.03);
        run(1.5);
        expect(s.on).toBe(false);
        expect(b.curr.y).toBeCloseTo(DECK_UP, 1);
    });

    it('goes no farther out than one may, and back at once', () => {
        const { b, s, run } = lakeside(false, 40, 0.3);
        run(45, 3);
        expect(b.curr.x).toBeLessThan(9 + REACH + 2);
        expect(s.far).toBe(true);
        run(3, -3);
        expect(s.far).toBe(false);
    });

    it('in cold water one swims ashore whatever one asks', () => {
        const { b, s, run } = lakeside(true, 25, 0.3, 20);
        run(COLD_S - 1, 3);
        expect(s.home).toBe(false);
        run(2, 3);
        expect(s.home).toBe(true);
        run(40 / SWIM_FAST);
        expect(s.on).toBe(false);
        expect(b.curr.x).toBeLessThan(12);
    });
});

it('a jetty has its own frame', () => {
    const [x, z] = onJetty(JETTY, 5, 0.5);
    expect(x).toBeCloseTo(13);
    const at = along(JETTY, x, z);
    expect(at.a).toBeCloseTo(5); expect(at.b).toBeCloseTo(0.5);
    expect(upOn(JETTY, 12, 1.5, 0, -1)).not.toBeNull();
    expect(upOn(JETTY, 12, 1.5, 0, 1)).toBeNull();
    expect(upOn(JETTY, 12, 4, 0, -1)).toBeNull();
});

it('a winter suit keeps a swimmer warm through a full breath, then they rise unaided', () => {
    const { s, b, run } = lakeside(true, 35, 0, 18);
    s.suit = true;
    run(3);
    run(26, 0, 0, true);
    expect(s.anim).toBe('swim-under');
    expect(s.home).toBe(false);
    run(6);
    expect(s.anim).toBe('swim-float');
    expect(b.curr.y).toBeCloseTo(-FLOAT, 1);
});

it('a cold swimmer surfaces to head home even with breath left', () => {
    const { s, run } = lakeside(true, 35, 0, 18);
    run(3);
    run(11, 0, 0, true);
    expect(s.home).toBe(true);
    expect(s.dive.down).toBe(false);
});

it('follows a passing crest, glides and turns across the previous stroke', () => {
    const { lake, b, run } = lakeside(false, 32, 0, 20);
    run(3);
    const rest = b.curr.y;
    lake.wave = () => 0.18;
    run(0.45);
    expect(b.curr.y).toBeGreaterThan(rest + 0.1);
    run(2, SWIM);
    const x = b.curr.x;
    run(0.2);
    expect(b.curr.x).toBeGreaterThan(x + 0.12);
    run(DT, 0, SWIM);
    expect(b.motor.vx).toBeGreaterThan(0);
    expect(b.motor.vz).toBeGreaterThan(0);
    run(1, 0, SWIM);
    expect(b.motor.vz).toBeGreaterThan(1.2);
});
