// Every hole made anew, held to docs/design/minigolf.md: both ways play, a plain putt doesn't, one sees where to go,
// and what is drawn is what the ball meets. The example (example.ts) is looked at too, but nobody plays it through.
//   npx vitest run src/minigolf/holes -t "hole 3"
import { Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { bench } from '../bench.ts';
import type { Hole } from '../course.ts';
import { HOLES } from '../holes.ts';
import { lookOf, type Look } from '../look.ts';
import { behind } from '../camera.ts';
import { cupHeight, lieHeight } from '../sim.ts';
import example from './example.ts';
import exampleLook from './example.look.ts';
import { anyhow, edges, ghosts, invisible, left, nearly, replay, setsOff, stage, straight, through, unseen, type Stage } from './check.ts';

const anew = [...HOLES.filter((h) => h.decks), example];

for (const h of anew) describe(`hole ${h.n}, ${h.name}`, () => {
    let made: Stage | null = null;
    const drawn = async () => (made ??= stage(h, (h === example ? exampleLook : await lookOf(h.n)) as Look));

    it('keeps to its place on the table, and its floors open into each other', () => {
        for (const d of h.decks!) for (const [x, y] of d.ring) { expect(Math.abs(x), `${d.id} at ${x}, ${y}`).toBeLessThanOrEqual(2.3); expect(y, d.id).toBeGreaterThanOrEqual(0); expect(y, d.id).toBeLessThanOrEqual(7.6); }
        expect(edges(h)).toEqual([]);
    });
    it('any putt ends in the cup, on a floor or lost, and no ride is long', () => {
        const r = anyhow(h, 400);
        expect(r.wrong).toEqual([]);
        expect(r.ride, 'the longest ride (s): the others wait for it').toBeLessThanOrEqual(6);
        expect(r.lost, 'the share of wild putts that are lost').toBeLessThan(0.35);
    });
    it('is drawn within its cost', async () => {
        const s = await drawn();
        expect(s.calls, 'draw calls').toBeLessThanOrEqual(36);
        expect(s.triangles).toBeLessThanOrEqual(42000);
    });
    it('what is drawn in the ball\'s way is solid', async () => expect(ghosts(h, await drawn())).toEqual([]), 60000);
    it('what is solid is drawn', async () => expect(invisible(h, await drawn())).toEqual([]), 60000);
    it('has a cup one sees down in: the table under it is open where a hollow goes deep', () => {
        const [x, y] = h.cup, down = new Raycaster(new Vector3(x, 1, -y), new Vector3(0, -1, 0)), at = down.intersectObject(bench(h, false))[0];
        expect(at!.point.y).toBeLessThan(cupHeight(h) - 0.02);
    });
    it('shows every way in, every way out and the cup before one putts', async () => {
        const [x, y] = h.tee;
        expect(unseen(h, await drawn(), behind(x, y, lieHeight(h, x, y)))).toEqual([]);
    });
    if (h === example) return;
    it('a plain putt straight ahead or at the flag doesn\'t go in', () => expect(straight(h)).toBeLessThanOrEqual(h.easy ? 1 / 8 : 0.015));
    plays(h, drawn);
});

function plays(h: Hole, drawn: () => Promise<Stage>) {
    it('says how it is played, with a big moment', async () => {
        expect(h.tip?.length ?? 0).toBeGreaterThan(5);
        expect(h.ways, 'ways').toBeTruthy();
        expect((await lookOf(h.n))?.cuts?.length ?? 0, 'the camera goes along in the big moment').toBeGreaterThan(0);
    });
    it('the safe way is in within par, and nearly right is good enough', async () => {
        const { safe } = h.ways!, r = replay(h, safe);
        expect(r.holed).toBe(true);
        expect(r.shots.length + r.lost).toBeLessThanOrEqual(h.par);
        expect(through(h, await drawn(), safe)).toEqual([]);
        safe.forEach((_, i) => {
            const good = r.shots[i]!.shot, near = nearly(safe[i]!).map((p) => replay(h, [...safe.slice(0, i), p]).shots[i]!.shot);
            expect(near.filter((s) => s.water).length, `putt ${i + 1} nearly right is lost`).toBe(0);
            expect(near.filter((s) => left(h, s) < left(h, good) + 1).length, `putt ${i + 1} nearly right leaves the ball about as well`).toBeGreaterThanOrEqual(6);
        });
    });
    it('the daring way is a stroke better, sets off the big moment, and fails kindly', async () => {
        const { daring, moment, safe } = h.ways!, r = replay(h, daring);
        expect(r.holed).toBe(true);
        expect(r.lost).toBe(0);
        expect(r.shots.length).toBeLessThan(replay(h, safe).shots.length);
        const at = r.shots.findIndex(({ shot }) => setsOff(shot, moment));
        expect(at, `"${moment}" is set off`).toBeGreaterThanOrEqual(0);
        expect(through(h, await drawn(), daring)).toEqual([]);
        const near = nearly(daring[at]!).map((p) => replay(h, [...daring.slice(0, at), p]).shots[at]!.shot);
        expect(near.filter((s) => s.water).length, 'nearly right is lost').toBeLessThanOrEqual(1);
        expect(near.filter((s) => setsOff(s, moment)).length, 'nearly right sets it off too').toBeGreaterThanOrEqual(5);
    });
}
