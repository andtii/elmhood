// What people carry follows from where they have been: the same for everybody, and nothing in a hand that is taken.
import { describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { Bone, Group, InstancedMesh, Vector3 } from 'three';
import { prepNet } from '@elmhood/walk';
import { buildWalkNet, readTown } from '../../../../tools/scripts/walknet.ts';
import { FB } from '../kuller/figure.ts';
import { Carried, sipAt } from './carry.ts';
import { dayOf } from './clock.ts';
import { LOOKS } from './looks.ts';
import { peopleMaker, walksMaker, type Walk } from './plan.ts';

const { roads, tiles, places, opts } = readTown(resolve(process.cwd(), '../..'), '', false), net = prepNet(buildWalkNet(roads, tiles, places, opts));
const day = (s: string) => dayOf(Date.parse(`${s}T12:00:00Z`));
const kindAt = (k: string) => new Set(net.places.filter((p) => p.k === k).map((p) => p.v));
const shops = kindAt('shop'), food = kindAt('food'), schools = kindAt('school');
const walks = (d: number): Walk[][] => { const who = peopleMaker(net, LOOKS), of = walksMaker(net, d); return Array.from({ length: 3000 }, (_, i) => of(who(i)!)); };

describe('what the townsfolk carry', () => {
    const wednesday = walks(day('2026-06-10')), all = wednesday.flat();

    it('is a bag after a shop until they are home, a cup by day after a café, and a school bag on the way to school and back', () => {
        const n = { bag: 0, cup: 0, pack: 0 };
        for (const of of wednesday) {
            let shopped = false;
            for (const w of of) {
                if (w.from === w.p.home.v) shopped = false;
                shopped ||= shops.has(w.from);
                if (!w.holds) continue;
                n[w.holds]++;
                expect(w.along).toBeUndefined();
                if (w.holds === 'bag') expect(shopped && !w.bike && w.p.role !== 'child').toBe(true);
                if (w.holds === 'cup') expect(food.has(w.from) && !w.bike && w.p.role !== 'child').toBe(true);
                if (w.holds === 'pack') expect(w.p.role === 'child' && (schools.has(w.from) || schools.has(w.to))).toBe(true);
            }
        }
        expect(n.bag).toBeGreaterThan(200);
        expect(n.cup).toBeGreaterThan(40);
        expect(n.pack).toBeGreaterThan(300);
        const out = all.filter((w) => shops.has(w.from) && !w.along && !w.bike && w.p.role !== 'child');
        expect(out.filter((w) => w.holds === 'bag').length / out.length).toBeGreaterThan(0.65);
        expect(walks(day('2026-06-13')).flat().some((w) => w.holds === 'pack')).toBe(false);
    });

    it('is the same every time', () => {
        expect(walks(day('2026-06-10')).flat().map((w) => w.holds)).toEqual(all.map((w) => w.holds));
    });

    it('is drawn where the hand is, all of a kind in one draw call, and not when nobody carries any', () => {
        const root = new Group(), c = new Carried(root), bones = Array.from({ length: 13 }, () => new Bone());
        bones[FB.handL]!.position.set(-0.3, 0.8, 0); bones[FB.handR]!.position.set(0.3, 0.8, 0);
        for (let i = 0; i < 12; i++) c.push('bag', bones, 0, i, false, i === 11);
        c.hold('cup', bones, 0, 1); c.push('cup', bones, 0, 1, false);
        c.flush();
        const drawn = root.children as InstancedMesh[];
        expect(drawn.map((m) => m.count).sort((a, b) => a - b)).toEqual([1, 12]);
        const bags = drawn.find((m) => m.count === 12)!, at = (i: number) => new Vector3().fromArray(bags.instanceMatrix.array, i * 16 + 12);
        expect(at(0).x).toBeCloseTo(-0.3); expect(at(11).x).toBeCloseTo(0.3);
        c.flush();
        expect(drawn.every((m) => !m.visible)).toBe(true);
    });

    it('is drunk from now and then, up to the mouth and down again without a jump', () => {
        let up = 0, was = sipAt(0, 5);
        for (let t = 0; t < 26; t += 0.02) { const u = sipAt(t, 5); expect(Math.abs(u - was)).toBeLessThan(0.06); if (u > 0.95) up += 0.02; was = u; }
        expect(up).toBeGreaterThan(1.5);
        expect(up).toBeLessThan(6);
    });
});
