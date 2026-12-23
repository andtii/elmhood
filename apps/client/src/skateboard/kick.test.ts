import { describe, expect, it, vi } from 'vitest';
import { Quaternion, Vector3 } from 'three';
import { DEFAULT_LOOK } from '../kuller/look.ts';
import { makeKullerAvatar } from '../kuller/avatar.ts';
import { FB } from '../kuller/figure.ts';
import { underPivot } from '../kuller/limbs.ts';
import { tooClose } from '../rideview/orbit.ts';
import { kickAt } from './kick.ts';
import { BOARD_KINDS, type BoardKind } from './kinds.ts';
import { DECK } from './model.ts';
import { PLACES } from './parks.ts';
import { cruiseOf, gripOf, newRoll, ROLLS, stepRoll } from './ride.ts';

vi.mock('./deck.ts', async (own) => {
    const { MeshBasicMaterial } = await import('three');
    return { ...(await own<typeof import('./deck.ts')>()), deckMaterial: () => new MeshBasicMaterial() };   // (its prints need a canvas)
});
const { Rig } = await import('./rig.ts');


describe('pushing a board on', () => {
    it('comes in whole kicks at full speed, with a good roll between them', () => {
        for (const kind of BOARD_KINDS) for (const fast of [false, true]) {
            const grip = gripOf(kind, 'asphalt');
            const r = newRoll(0), i = { ahead: 1, fast, aim: 0, slope: 0, grip, draft: false, block: Infinity }, cruise = cruiseOf(kind, fast, grip, false);
            let changes = 0, was = false, shortest = Infinity, since = 0, sum = 0;
            for (let n = 0; n < 60 * 60; n++) {
                stepRoll(kind, r, i, 1 / 60);
                since += 1 / 60;
                if (n < 600) { was = r.pushing; since = 0; continue; }
                sum += r.v;
                if (r.pushing !== was) { changes++; if (changes > 1) shortest = Math.min(shortest, since); since = 0; was = r.pushing; }
            }
            // (it was some 40 changes a second)
            expect(changes).toBeLessThan(80);
            expect(shortest).toBeGreaterThan(0.25);
            expect(sum / 3000).toBeGreaterThan(cruise - ROLLS);
        }
    });
    it('goes on however little the stick is pushed', () => {
        const grip = gripOf('skate', 'asphalt'), r = newRoll(0), cruise = cruiseOf('skate', false, grip, false);
        let least = Infinity;
        for (let n = 0; n < 3600; n++) { stepRoll('skate', r, { ahead: 0.06, fast: false, aim: 0, slope: 0, grip, draft: false, block: Infinity }, 1 / 60); if (n > 600) least = Math.min(least, r.v); }
        expect(least).toBeGreaterThan(0.06 * cruise * 0.8);
    });
    it('sweeps the foot back along the ground and lifts it forward', () => {
        const k = { back: 0, lift: 0 };
        for (let a = 0; a <= Math.PI; a += 0.1) expect(kickAt(a, k).lift).toBe(0);
        expect(kickAt(0, k).back).toBe(0);
        expect(kickAt(Math.PI, k).back).toBeCloseTo(1);
        expect(kickAt(1.5 * Math.PI, k).lift).toBeGreaterThan(0.05);
        expect(kickAt(2 * Math.PI + 1, { back: 0, lift: 0 }).back).toBeCloseTo(kickAt(1, k).back);
    });
});

describe('the rider', () => {
    /** Rides through what `anim` says at each frame; what the back leg did. */
    function ridden(kind: BoardKind, child: boolean, anim: (n: number) => string, frames = 240) {
        const a = makeKullerAvatar(DEFAULT_LOOK, undefined, 0.3, child), rig = new Rig([...PLACES.values()].find((p) => p.kind === kind)!.id, kind);
        rig.seat(a);
        const leg = a.bones[FB.legR]!, k = child ? 0.8 : 1, at = new Vector3(), last = new Vector3(NaN), sole = new Vector3(), knee = new Vector3();
        const out = { jump: 0, lowest: Infinity, sideways: 0 };
        for (let n = 0; n < frames; n++) {
            a.update(1 / 60, 0, 'still', 0);
            rig.update(1 / 60, 0, 0, 0, 0, { anim: anim(n), tip: 0, v: 5, balance: 0 });
            a.group.updateMatrixWorld(true);
            leg.localToWorld(sole.set(0, -0.36 * k, 0)); leg.localToWorld(knee.set(0, 0, 0));
            if (n > 30) {
                out.jump = Math.max(out.jump, last.distanceTo(at.copy(sole)));
                out.lowest = Math.min(out.lowest, sole.y);
                // (the board goes towards -z: its sides are x)
                out.sideways = Math.max(out.sideways, knee.x - sole.x);
            }
            last.copy(sole);
        }
        rig.dispose(); a.dispose();
        return out;
    }
    it('never throws a leg from one place to another, however the poses take turns', () => {
        for (const kind of ['skate', 'long', 'kick'] as const) {
            expect(ridden(kind, false, (n) => (n % 2 ? 'sb' : 'sb-push')).jump, kind).toBeLessThan(0.06);
            expect(ridden(kind, false, (n) => (n % 90 < 50 ? 'sb-push' : 'sb')).jump, kind).toBeLessThan(0.12);
        }
    });
    it('pushes with a foot that reaches the ground, the knee over it and not out to the side', () => {
        for (const child of [false, true]) {
            const r = ridden('skate', child, () => 'sb-push');
            expect(r.lowest).toBeGreaterThan(-0.05);
            expect(r.lowest).toBeLessThan(0.06);
            expect(r.sideways).toBeLessThan(0.12);
        }
    });
    it('has its shoes on the deck, not through it, in a hard landing and on the way there', () => {
        for (const child of [false, true]) {
            const a = makeKullerAvatar(DEFAULT_LOOK, undefined, 0.3, child), rig = new Rig([...PLACES.values()].find((p) => p.kind === 'skate')!.id, 'skate'), k = child ? 0.8 : 1;
            rig.seat(a);
            let most = 0, before = NaN;
            for (let n = 0; n < 200; n++) {
                a.update(1 / 60, 0, 'still', 0);
                rig.update(1 / 60, 0, 0, 0, 0, { anim: n < 60 ? 'sb' : n < 100 ? 'sb-air' : 'sb', tip: 0, v: 5, balance: 0 });
                a.group.updateMatrixWorld(true);
                if (n > 115) for (const i of [FB.legR, FB.legL]) {
                    const leg = a.bones[i]!, q = leg.getWorldQuaternion(new Quaternion());
                    expect(leg.getWorldPosition(new Vector3()).y - underPivot(q, k)).toBeGreaterThan(DECK.skate - 0.012);
                }
                // (the head doesn't drop in one frame)
                const head = a.bones[FB.body]!.localToWorld(new Vector3(0, 1.4 * k, 0)).y;
                if (n > 60) most = Math.max(most, Math.abs(head - before));
                before = head;
            }
            expect(most).toBeLessThan(0.1);   // (it was 0.4)
            rig.dispose(); a.dispose();
        }
    });
    it('stands on the deck when it only rolls', () => {
        const r = ridden('skate', false, () => 'sb');
        expect(Math.abs(r.lowest - DECK.skate)).toBeLessThan(0.05);
    });
});

describe('the camera by a wall', () => {
    it('has one\'s own figure stay away until it is a good bit out again', () => {
        let hid = false, changes = 0;
        for (let n = 0; n < 200; n++) { const is = tooClose(1.2 + 0.25 * Math.sin(n / 3), hid); if (is !== hid) changes++; hid = is; }
        expect(changes).toBe(1);
        expect(tooClose(1.8, true)).toBe(false);
        expect(tooClose(1.3, false)).toBe(false);
    });
});
