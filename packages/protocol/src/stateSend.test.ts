import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { playerAt } from './playerState.ts';
import { MOVING_EVERY, STILL_EVERY, StateSends } from './stateSend.ts';

const TICK = 1000 / 15;
const at = (x: number, vx = 0, o: { yaw?: number; anim?: string; y?: number; vz?: number } = {}) => playerAt(x, o.y ?? 140, 0, o.yaw ?? 0, vx, 0, o.vz ?? 0, o.anim ?? (vx ? 'walk' : 'idle'));
const fresh = (s = at(0)) => { const q = new StateSends(); q.sent(s, 0); return q; };

describe('when a page tells its state', () => {
    it('at once on a new connection, and then only now and then', () => {
        const q = new StateSends();
        assert.ok(q.due(at(0), 0));
        q.sent(at(0), 0);
        assert.ok(!q.due(at(0), TICK));
        assert.ok(!q.due(at(0), STILL_EVERY - 1));
        assert.ok(q.due(at(0), STILL_EVERY));
        q.clear();
        assert.ok(q.due(at(0), TICK));
    });
    it('a straight walk five times a second', () => {
        const q = fresh(at(0, 1.5));
        let n = 0;
        for (let k = 1; k <= 150; k++) { const s = at(1.5 * k * TICK / 1000, 1.5); if (q.due(s, k * TICK)) { q.sent(s, k * TICK); n++; } }
        assert.equal(n, 50);
        assert.ok(MOVING_EVERY < 3 * TICK);
    });
    it('whatever the last one does not say any more, at once', () => {
        const walk = at(0, 1.5), on = (x: number, o = {}, v = 1.5) => at(x + 0.1, v, o); // after a tick the last one has them at 0.1
        assert.ok(!fresh(walk).due(on(0), TICK));
        assert.ok(!fresh(walk).due(on(0.04), TICK));
        assert.ok(fresh(walk).due(on(0.06), TICK), 'beside the line');
        assert.ok(fresh(walk).due(on(0, { y: 140.06 }), TICK), 'up a step');
        assert.ok(fresh(walk).due(on(0, {}, 2.1), TICK), 'faster');
        assert.ok(!fresh(walk).due(on(0, { yaw: 0.09 }), TICK));
        assert.ok(fresh(walk).due(on(0, { yaw: 0.11 }), TICK), 'turned');
        assert.ok(fresh(at(0, 1.5, { yaw: 3.13 })).due(on(0, { yaw: -2.9 }), TICK) && !fresh(at(0, 1.5, { yaw: 3.13 })).due(on(0, { yaw: -3.12 }), TICK), 'the short way round');
        assert.ok(fresh(walk).due(at(0), TICK), 'stopped');
        assert.ok(fresh().due(at(0.01, 0.1, { anim: 'idle' }), TICK), 'set out');
        assert.ok(fresh().due(at(0, 0, { anim: 'wave' }), TICK));
        for (const more of [{ talk: true }, { seat: 'room/h/1' }, { costume: 'hjalte' }, { adv: 3 }, { torch: true }, { aboard: { t: 'T1', c: 0, x: 0, y: 1, z: 0, yaw: 0 } }]) assert.ok(fresh().due({ ...at(0), ...more }, TICK), JSON.stringify(more));
        // a step in a train
        const inTrain = (x: number) => ({ ...at(0), aboard: { t: 'T1', c: 0, x, y: 1, z: 0, yaw: 0 } });
        assert.ok(!fresh(inTrain(1)).due(inTrain(1), TICK) && fresh(inTrain(1)).due(inTrain(1.1), TICK));
    });
    it('before what goes by where they are', () => {
        assert.ok(!new StateSends().behind(at(1)), 'nothing before the first');
        assert.ok(!fresh().behind(at(0)));
        assert.ok(fresh().behind(at(0.01)));
    });
});
