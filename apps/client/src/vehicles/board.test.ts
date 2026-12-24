// Getting on the boat, the balloon and the jump plane when somebody stands within the gate already.
import { expect, it } from 'vitest';
import * as boat from '../boat/plan.ts';
import * as balloon from '../balloon/plan.ts';
import * as plane from '../airplane/plan.ts';
import { APART, beside, room } from '../player/beside.ts';
import { clearOf } from './cabin.ts';

for (const [name, on, cabin] of [['boat', boat.ON, boat.DECK], ['balloon', balloon.ON, balloon.ROOM], ['plane', plane.ON, plane.ROOM]] as const)
    it(`the ${name}: the second stands beside the first, on its floor`, () => {
        const ok = (p: { x: number; z: number }) => { const c = clearOf(cabin, { ...p, y: 0 }); return c.x === p.x && c.z === p.z; };
        const p = beside(on, { x: 0, z: (cabin.front + cabin.rear) / 2 }, [on], ok);
        expect(room(p, [on])).toBeGreaterThanOrEqual(APART);
        expect(ok(p)).toBe(true);
    });
