import { describe, expect, it } from 'vitest';
import type { TrainCall } from '@elmhood/protocol';
import { sittersGeometry } from '../../vehicles/sitters.ts';
import type { Phase, Plan } from '../plan.ts';
import { onItsWay, sitterOn } from './people.ts';
import { yawOf } from './plan.ts';
import { INSIDES } from './rooms.ts';

const stand = (at: string, from: number, to: number): Phase => ({ line: null!, from, to, head: () => 0, v: () => 0, stand: true, at });
const plan = (call: Partial<TrainCall>, phases: Phase[]): Plan => ({ call: call as TrainCall, cars: [], length: 0, phases, set: '', t0: 0, t1: 1e9, calls: ['Alvesta', 'Diö', 'Älmhult'] });

describe('where a train is on its way, for who sits in it', () => {
    it('counts its stations by name, whether its stop there has a place in the plan or not', () => {
        const both = plan({ arr: 1, dep: 2 }, [stand('Diö', 100_000, 160_000), stand('Älmhult', 700_000, 790_000)]), one = plan({ arr: 1, dep: 2 }, [stand('Älmhult', 700_000, 790_000)]);
        expect(onItsWay(both, 0)).toMatchObject({ leg: 1, stay: -1 });
        expect(onItsWay(both, 101_000)).toMatchObject({ leg: 1, stay: -1 });       // the doors are shut yet
        expect(onItsWay(both, 105_000)).toMatchObject({ leg: 1, stay: 0 });
        expect(onItsWay(both, 153_000)).toMatchObject({ leg: 1, stay: 1 });        // …and shut again: all are on
        for (const p of [both, one]) for (const [t, leg] of [[600_000, 2], [702_000, 2], [800_000, 3]] as const) expect(onItsWay(p, t)).toMatchObject({ leg, stay: -1 });
    });
    it('empties where it ends, and stays empty', () => {
        const p = plan({ arr: 1 }, [stand('Älmhult', 100_000, 160_000)]);
        expect(onItsWay(p, 50_000)).toMatchObject({ leg: 2, stay: -1 });
        expect(onItsWay(p, 110_000)).toMatchObject({ leg: 2, ends: true });
        expect(onItsWay(p, 200_000)).toMatchObject({ leg: 0, stay: -1, starts: true });
    });
});

it('they look the way their seats do', () => {
    for (const { plan: p } of Object.values(INSIDES)) for (const [i, s] of p.seats.entries()) {
        const g = sittersGeometry([{ ...sitterOn(p, i, 3), x: 0, y: 0, z: 0 }]);
        g.computeBoundingBox();
        // the feet reach farther out ahead than the back does behind
        const b = g.boundingBox!, x = b.max.x + b.min.x, z = b.max.z + b.min.z, yaw = yawOf(s.face);
        expect(x * Math.cos(yaw) + z * Math.sin(yaw)).toBeGreaterThan(0.1);
        expect(Math.abs(-x * Math.sin(yaw) + z * Math.cos(yaw))).toBeLessThan(0.05);
    }
});
