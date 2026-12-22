import { describe, expect, it } from 'vitest';
import { Matrix4, Vector3, type BufferGeometry } from 'three';
import { DEFAULT_LOOK, encodeLook, type GameInfo } from '@elmhood/protocol';
import { newParts, petModel, posePet, type Doing, type Pet } from './models.ts';
import { petOf, playersIn, waits } from './owners.ts';
import { legSwing } from '../wildlife/gait.ts';

const KINDS: Pet[] = ['dog', 'cat', 'moose'];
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
            for (const l of out.legs) expect(Math.abs(low(m.leg, l)), `${k} sit ${sit}`).toBeLessThan(0.06);
            expect(low(m.body, out.body), `${k} sit ${sit}`).toBeGreaterThan(-0.06);
        }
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
        for (const a of ['train', 'fly', 'chute', 'wings', 'sled', 'sb', 'sb-air', 'tramp', 'tramp-front']) expect(waits(a, 0), a).toBe(true);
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
    it('go in diagonal pairs, and in fore and hind pairs in a bound', () => {
        expect(legSwing(0, 1, 1, false)).toBeCloseTo(-legSwing(1, 1, 1, false));
        expect(legSwing(2, 1, 1, false)).toBeCloseTo(-legSwing(3, 1, 1, false));
        expect(legSwing(0, 1, 1, true)).toBeCloseTo(-legSwing(2, 1, 1, true));
    });
});
