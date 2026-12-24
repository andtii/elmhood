import { expect, it } from 'vitest';
import { CAR_TYPES } from '../models.ts';
import { carModel } from './all.ts';
import { FITTING, PANE } from './build.ts';

it('what is on a car\'s sides stands clear of its doors and windows', () => {
    let cars = 0;
    for (const type of CAR_TYPES) {
        const { geo, doors } = carModel(type), kind = geo.attributes.aKind!, p = geo.attributes.position!, d = geo.attributes.aData!, ix = geo.index!.array, end = geo.userData.near[1] as number;
        const panes: number[][] = [], bad: string[] = [];
        for (let i = 0; i < end; i += 3) {
            const v = ix[i]!;
            if (kind.getX(v) === PANE && kind.getY(v) === 0) panes.push([p.getX(v) - d.getX(v), p.getY(v) - d.getY(v), Math.abs(d.getZ(v)), d.getW(v), Math.sign(p.getZ(v))]);
        }
        let n = 0;
        for (let i = 0; i < end; i++) {
            const v = ix[i]!, x = p.getX(v), y = p.getY(v), z = p.getZ(v);
            if (kind.getX(v) !== FITTING) continue;
            n++;
            if (doors.some((q) => Math.abs(x - q.x) < q.w / 2 && y > q.sill && y < q.head)) bad.push(`${x},${y} in a doorway`);
            // (a joint goes from the floor to the roof, so between the windows)
            const joint = Math.abs(d.getW(v) - 4) < 0.1;
            if (panes.some(([px, py, hw, hh, s]) => s === Math.sign(z) && Math.abs(x - px!) < hw! && (joint || Math.abs(y - py!) < hh!))) bad.push(`${x},${y} on a window`);
        }
        if (n) cars++;
        expect(bad, type).toEqual([]);
    }
    expect(cars).toBe(13);   // (the three local trains, five kinds of wagon)
});
