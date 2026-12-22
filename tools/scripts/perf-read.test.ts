import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cut, frames, heaviest, linesOf, partOf, sourceIn, systemsOf, type TraceEvent } from './perf-read.ts';

test('frames: the busiest page thread, in CPU time', () => {
    const x = (name: string, tid: number, tdur: number): TraceEvent => ({ name, ph: 'X', pid: 1, tid, ts: 0, dur: tdur * 3, tdur });
    const named = (tid: number): TraceEvent => ({ name: 'thread_name', ph: 'M', pid: 1, tid, ts: 0, args: { name: 'CrRendererMain' } });
    const f = frames([named(1), named(2), x('RunTask', 1, 60000), x('RunTask', 1, 10000), x('RunTask', 2, 1000), x('RunTask', 3, 900000),
        x('FireAnimationFrame', 1, 9000), x('FireAnimationFrame', 1, 9000), x('MinorGC', 1, 2000), x('MinorGC', 2, 7000)]);
    assert.equal(f.frames, 2);
    assert.equal(f.perFrame, 35);
    assert.deepEqual(f.long, [60]);
    assert.equal(f.gc, 2);
});

test('linesOf: which source a bundle line comes from', () => {
    // line 1 from the first source, line 2 unmapped, line 3 from the second, line 4 back to the first
    assert.deepEqual(linesOf({ sources: ['a.ts', 'b.ts'], mappings: 'AAAA;;ACAA,SAAS;ADAA' }), ['a.ts', 'a.ts', 'b.ts', 'a.ts']);
});

test('partOf: the part of the client a file belongs to', () => {
    assert.equal(partOf('../../src/townsfolk/Townsfolk.tsx'), 'townsfolk');
    assert.equal(partOf('../../src/world/Tile.tsx'), 'world/Tile');
    assert.equal(partOf('../../src/App.tsx'), null);
    assert.equal(partOf('../../src/meter/timing.ts'), null);
    assert.equal(partOf('../../../../node_modules/three/src/math/Vector3.js'), null);
});

test('systemsOf: time goes to the first part on the way down', () => {
    const n = (id: number, functionName: string, lineNumber: number, children: number[] = []) => ({ id, callFrame: { functionName, url: 'http://x/assets/index-1.js', lineNumber }, children });
    const r = systemsOf({
        nodes: [n(1, '(root)', -1, [2, 6]), n(2, 'tick', 0, [3, 4]), n(3, 'frame', 1, [5]), n(4, 'renderBufferDirect', 0), n(5, 'helper', 2), n(6, '(idle)', -1)],
        samples: [3, 5, 4, 6], timeDeltas: [1000, 2000, 4000, 9000],
    }, sourceIn(() => ['node_modules/three/x.js', '../src/wildlife/Deer.tsx', '../src/world/terrain.ts']));
    assert.deepEqual(r, [['three: draw', 4], ['wildlife', 3]]);
});

test('cut and heaviest: what took the time between two moments', () => {
    const n = (id: number, functionName: string, lineNumber: number, children: number[] = []) => ({ id, callFrame: { functionName, url: 'http://x/assets/Game-1.js', lineNumber }, children });
    const p = { startTime: 1000, nodes: [n(1, '(root)', -1, [2, 5]), n(2, 'tick', 0, [3, 4]), n(3, 'big', 1), n(4, 'small', 1), n(5, 'later', 0)], samples: [2, 3, 4, 5, 5], timeDeltas: [0, 100, 700, 100, 5000] };
    const src = sourceIn((f) => (f === 'Game-1.js' ? ['../src/a.ts', '../src/b.ts'] : null));
    // from 1050: 50 of tick, 700 of big, 100 of small; what came later is not in it
    const c = cut(p, 1050, 1900);
    assert.deepEqual([c.samples, c.timeDeltas], [[2, 3, 4], [50, 700, 100]]);
    assert.deepEqual(heaviest(c, src), ['tick a.ts:1', 'big b.ts:2']);
    assert.deepEqual(heaviest(p, src), ['later a.ts:1']);
    assert.equal(src('http://x/other.js', 0), null);
});
