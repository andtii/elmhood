import { expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { applyLooks, refineBuildings, type GenTile, type HouseLooks } from '@elmhood/town-kit';
import { isMadeUp, lampsAside, setAside } from './lampsAside.ts';
import { planGardens } from '../gardens/plan.ts';
import { distToLine } from '../nature/clearings.ts';
import { siteOf } from '../site.ts';

const LOOKS = import.meta.glob<{ looks: HouseLooks }>('../../../../../town/tiles/*/looks.ts', { eager: true });
const TILES = resolve(process.cwd(), '../../town/tiles');

it('no lamp stands in a drive or a path, on any tile: a made-up one takes a few steps along its street, and one set by hand stays where it is right', () => {
    const bad: string[] = [];
    let moved = 0;
    for (const id of readdirSync(TILES)) {
        const gen = JSON.parse(readFileSync(`${TILES}/${id}/tile.gen.json`, 'utf8')) as GenTile;
        if (!gen.props.some((p) => p.kind === 'lamp')) continue;
        const t = { ...gen, buildings: refineBuildings(applyLooks(gen.buildings, LOOKS[`../../../../../town/tiles/${id}/looks.ts`]?.looks, gen.terrain[0])) };
        const site = siteOf(t), gardens = planGardens(t, undefined, site), aside = lampsAside(t, gardens, site), now = setAside(t, aside), strips = gardens.flatMap((g) => g.strips);
        moved += aside.length;
        if (!aside.length) expect(now).toBe(t);
        now.props.forEach((p, i) => {
            const old = t.props[i]!, step = Math.hypot(p.p[0] - old.p[0], p.p[1] - old.p[1]);
            if (step && !isMadeUp(old)) bad.push(`${id} ${old.id} moved`);
            if (step > 9.1) bad.push(`${id} ${old.id} went ${step.toFixed(1)} m`);
            if ((isMadeUp(old) || old.id.startsWith('fix:lamp-')) && strips.some((s) => distToLine(p.p, [s.a, s.b]) < s.w / 2)) bad.push(`${id} ${old.id} in a way`);
        });
    }
    expect(bad).toEqual([]);
    expect(moved).toBeGreaterThan(5);
    expect(moved).toBeLessThan(60);
}, 60_000);
