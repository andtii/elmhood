import { expect, test } from 'vitest';
import { rocketsFor } from './cheer.ts';
import { GOAL, makeWorld, TRAIN } from './features.ts';
import { COURSES, runRace, type Race, type RaceEvent } from './race.ts';
import { DT, newRider, NO_INPUT, speedOf, step, type Event } from './sim.ts';
import { runSlide, SLIDE_TO, type Slide, type SlideEvent } from './slide.ts';
import { forestX, makeField, pisteX, START } from './terrain.ts';
import { PARK_TO, runPark, type Park, type ParkEvent } from './tricks.ts';

const w = makeWorld(makeField());
/** From the top through the arch in the village along a line, with all there is to set off on the way. */
function down(line: (z: number) => number) {
    const r = newRider(w, 'ski', START.x, START.z, 0), races: RaceEvent[] = [], parks: ParkEvent[] = [], slides: SlideEvent[] = [], ev: Event[] = []; r.vz = 5;
    let race: Race | null = null, park: Park | null = null, slide: Slide | null = null, home = false;
    for (let t = 0; t < 400 && !home; t += DT) {
        const v = speedOf(r), a = r.z + 6 + v * 0.7; let d = r.yaw - Math.atan2(line(a) - r.x, a - r.z); d -= Math.round(d / 6.2832) * 6.2832;
        const x0 = r.x, z0 = r.z; step(w, r, r.air ? NO_INPUT : { steer: Math.max(-1, Math.min(1, d * 2.6)), lean: v < 7 ? 1 : v > 15 ? -1 : 0, jump: false, grab: 0 }, ev);
        race = runRace(race, x0, z0, r.x, r.z, DT, races); park = runPark(park, x0, z0, r.x, r.z, parks); slide = runSlide(slide, x0, z0, r.x, r.z, DT, slides);
        home = z0 < GOAL.z && r.z >= GOAL.z && Math.abs(r.x - GOAL.x) < GOAL.w / 2;
    }
    return { home, z: r.z, x: r.x, all: [...races, ...parks, ...slides] };
}
/** Beside the arches a race or a contest begins in, past the train's end and in under the village's arch. */
const beside = (run: (z: number) => number, side: number) => (z: number) => { const mix = (a: number, b: number, z0: number, z1: number) => { const k = Math.min(1, Math.max(0, (z - z0) / (z1 - z0))); return a * (1 - k) + b * k; }; return mix(mix(run(z) + side, TRAIN.x0 - 6, 1780, 1980), GOAL.x, 2062, 2090); };

test('an ordinary ride down, in under the village\'s arch, sets off no fireworks', () => {
    for (const [name, line] of [['the piste', beside(pisteX, 13)], ['its other side', beside(pisteX, -10)], ['the forest', beside(forestX, 13)]] as const) {
        const q = down(line); expect(q.home, `${name}: ended at ${q.x.toFixed(0)}, ${q.z.toFixed(0)}`).toBe(true);
        expect(q.all.flatMap((e) => rocketsFor(e) ?? []), name).toEqual([]);
    }
}, 60000);
test('a race, the park and the avalanche end with them, more for a better medal; giving up does not', () => {
    const c = COURSES[0]!.gates.at(-1)!;
    expect(rocketsFor({ type: 'finish', course: 0, time: 50, missed: 0, medal: 3 })).toEqual({ n: 15, at: c }); expect(rocketsFor({ type: 'finish', course: 0, time: 500, missed: 0, medal: 0 })).toEqual({ n: 6, at: c });
    expect(rocketsFor({ type: 'finish', points: 0, medal: 1 })).toEqual({ n: 9, at: PARK_TO }); expect(rocketsFor({ type: 'finish', lead: 0 })).toEqual({ n: 6, at: SLIDE_TO });
    for (const e of [{ type: 'off', course: 0 }, { type: 'off' }, { type: 'aside' }, { type: 'caught' }] as const) expect(rocketsFor(e)).toBeNull();
});
