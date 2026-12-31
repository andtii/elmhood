import { describe, expect, it } from 'vitest';
import { Matrix4, Vector3, type BufferGeometry } from 'three';
import { DEFAULT_LOOK, encodeLook, type GameInfo } from '@elmhood/protocol';
import { newParts, petModel, posePet, type Doing, type Pet } from './models.ts';
import { petOf, playersIn, waits } from './owners.ts';
import { leap, stepAt, type Gait } from '../wildlife/gait.ts';

const KINDS: Pet[] = ['dog', 'cat', 'moose', 'squirrel'];
const still: Doing = { v: 0, gait: 0, sit: 0, glad: -1, no: false, look: 0 };
const v = new Vector3();
function low(g: BufferGeometry, m: Matrix4) {
    let y = Infinity;
    const p = g.attributes.position!;
    for (let i = 0; i < p.count; i++) y = Math.min(y, v.fromBufferAttribute(p, i).applyMatrix4(m).y);
    return y;
}

describe('the animals', () => {
    it('stand and sit on the ground, whatever kind', () => {
        for (const k of KINDS) for (const sit of [0, 1]) {
            const m = petModel(k), out = newParts();
            posePet(m, { ...still, sit }, new Matrix4().makeScale(m.size, m.size, m.size), 0, out);
            // (one that sits up has its fore paws at its chest)
            for (const l of m.begs && sit ? out.legs.slice(2) : out.legs) expect(Math.abs(low(m.leg, l)), `${k} sit ${sit}`).toBeLessThan(0.06);
            expect(low(m.body, out.body), `${k} sit ${sit}`).toBeGreaterThan(-0.06);
        }
    });

    it('a cat that washes has its paw by its mouth', () => {
        const m = petModel('cat'), out = newParts(), paw = new Vector3(), mouth = new Vector3();
        posePet(m, { ...still, sit: 1, paw: 1, low: 0.32 }, new Matrix4(), 0, out);
        paw.set(0, -0.174, -0.008).applyMatrix4(out.legs[0]);
        mouth.set(0, 0.337 - m.neck[1], -0.29 - m.neck[2]).applyMatrix4(out.head);
        expect(paw.distanceTo(mouth), `${paw.toArray()} ${mouth.toArray()}`).toBeLessThan(0.1);
    });

    it('are cheap', () => {
        for (const k of KINDS) {
            const m = petModel(k), n = [m.body, m.head, ...(m.tail ? [m.tail] : []), m.leg, m.leg, m.leg, m.leg].reduce((s, g) => s + g.attributes.position!.count / 3, 0);
            expect(n, k).toBeLessThan(1800);
        }
    });

    it('come with the look code', () => {
        expect(petOf(encodeLook(DEFAULT_LOOK))).toBeNull();
        expect(petOf('')).toBeNull();
        for (const pet of KINDS) expect(petOf(encodeLook({ ...DEFAULT_LOOK, pet }))?.kind).toBe(pet);
    });

    it('wait for who rides or flies, and run along with who walks, skis or skates', () => {
        for (const a of ['train', 'fly', 'chute', 'wings', 'fall', 'sled', 'sb', 'sb-air', 'tramp', 'tramp-front']) expect(waits(a, 0), a).toBe(true);
        for (const a of ['idle', 'walk', 'run', 'jog', 'ski', 'skate', 'wave']) expect(waits(a, 3), a).toBe(false);
        expect(waits('sit', 0)).toBe(false);
        expect(waits('sit', 4)).toBe(true);   // on the chairlift
    });

    it('wait for who plays, and give nobody away in kurragömma', () => {
        const g = (x: object) => ({ players: [1, 2], board: '', phase: 'playing', ...x }) as unknown as GameInfo;
        const playing = new Set<number>(), hiding = new Set<number>();
        playersIn([g({ board: 'dg9' }), g({ phase: 'seeking', players: [3] }), g({ board: 'x', phase: 'lobby', players: [4] })], playing, hiding);
        expect([...playing]).toEqual([1, 2]);
        expect([...hiding]).toEqual([3]);
    });
});

describe('four legs', () => {
    const hooves = (gait: Gait, phase: number, stride: number, len = 0.6) => [0, 1, 2, 3].map((i) => {
        const l = stepAt(gait, i, phase, len, stride, 1, { turn: 0, up: 0 });
        return { high: l.up + len * (1 - Math.cos(l.turn)), x: len * Math.sin(l.turn) };
    });
    it('leave a hoof that is down where it was put, and none goes into the ground', () => {
        for (const [gait, stride] of [['walk', 1.0], ['trot', 1.6], ['bound', 2.4], ['walk', 1.6]] as const) {
            const n = 500;
            let before = hooves(gait, 0, stride), planted = 0;
            for (let s = 1; s <= n; s++) {
                const now = hooves(gait, s / n, stride);
                now.forEach((h, i) => {
                    expect(h.high).toBeGreaterThan(-1e-9);
                    if (h.high < 1e-9 && before[i]!.high < 1e-9) { planted++; expect(h.x - before[i]!.x).toBeCloseTo(-stride / n, 9); }
                });
                before = now;
            }
            expect(planted).toBeGreaterThan(n * 0.8);
        }
    });
    it('walking are put down one by one, with two or three on the ground', () => {
        for (let p = 0; p < 1; p += 0.01) { const n = hooves('walk', p, 1).filter((h) => h.high < 1e-9).length; expect(n).toBeGreaterThan(1); expect(n).toBeLessThan(4); }
    });
    it('trotting go in diagonal pairs, and in a bound the body leaps while none is down', () => {
        const t = hooves('trot', 0.2, 1.4);
        expect(t[0]!.x).toBeCloseTo(t[3]!.x); expect(t[1]!.x).toBeCloseTo(t[2]!.x);
        for (let p = 0; p < 1; p += 0.01) if (leap(p) > 0.5) expect(hooves('bound', p, 2.4).every((h) => h.high > 0)).toBe(true);
    });
});
