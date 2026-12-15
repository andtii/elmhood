// The engine with the made-up game (tug.ts): dropping out, coming back, joining under way, nobody
// left, a restart, and pads as they may come from any page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Table, padText, readPad } from './table.ts';
import { readFrame } from './follow.ts';
import { TUG } from './tug.ts';

const table = () => { const t = new Table(TUG, [], 1); t.sit(0, 11, true); t.sit(1, 22, true); return t; };
const run = (t: Table, n: number) => { for (let i = 0; i < n; i++) t.step(); };
const x = (t: Table) => t.play.pack()[0]!;

test('who drops out is played by the computer, and has the seat back', () => {
    const t = table();
    t.sit(2, 33, true); t.sit(3, 44, true);      // nobody pulls: still
    run(t, 60);
    assert.equal(x(t), 0);
    t.sit(0, 11, false);
    run(t, 60);
    assert.ok(Math.abs(x(t) + 0.5) < 1e-9, 'the computer pulls');
    assert.equal(t.seatOf(11), 0);
    t.sit(0, 91, true);                          // back, on a new connection
    run(t, 60);
    assert.ok(Math.abs(x(t) + 0.5) < 1e-9, 'a person again');
    assert.equal(t.tick, 180);
});

test('somebody who joins takes over a seat of the computer, and sees it all in one frame', () => {
    const t = table();
    run(t, 30);
    assert.ok(t.pad(1, 1, 1, 0, 0));
    t.sit(2, 33, true);
    run(t, 30);
    const f = readFrame(t.frame())!;
    assert.equal(f.tick, 60);
    assert.deepEqual(f.state, t.play.pack());
    assert.deepEqual(f.pads.map((p) => [p.n, p.held]), [[0, 60], [1, 30], [0, 30], [0, 0]]);
});

test('with nobody here it stands still', () => {
    const t = table();
    run(t, 10);
    t.sit(0, 11, false); t.sit(1, 22, false);
    assert.equal(t.running(), false);
    run(t, 100);
    assert.equal(t.tick, 10);
    t.sit(1, 22, true);
    run(t, 10);
    assert.equal(t.tick, 20);
});

test('it goes on after a restart, at another table', () => {
    const a = table();
    a.pad(0, 1, -1, 0, 0);
    run(a, 60);
    const b = new Table(TUG, [], 2);
    assert.ok(b.play.unpack(JSON.parse(JSON.stringify(a.play.pack()))));
    b.sit(0, 5, true); b.sit(1, 6, true);
    b.pad(0, 1, -1, 0, 0);
    run(a, 60); run(b, 60);
    assert.equal(x(b), x(a));
    assert.equal(b.play.unpack([1]), false);
});

test('it ends, and tells so for half a second', () => {
    const t = table();
    t.sit(2, 33, true);
    t.pad(0, 1, -1, 0, 0); t.pad(2, 1, -1, 0, 0);
    run(t, 1000);
    assert.ok(t.play.over());
    assert.equal(readFrame(t.frame())!.told.length, 1);
    const tick = t.tick;
    run(t, 10);
    assert.equal(t.tick, tick);
});

test('a short press is held for one step; a pad that is none, or an old one, is refused', () => {
    const t = table(), seen: number[] = [];
    const step = t.play.step.bind(t.play);
    t.play.step = (pads, dt) => { seen.push(pads[0]!.b); return step(pads, dt); };
    t.pad(0, 1, 0, 0, 2); t.pad(0, 2, 0, 0, 0);
    run(t, 2);
    assert.deepEqual(seen, [2, 0]);
    for (const [i, n, mx, b] of [[0, 2, 0, 0], [0, 3, 2, 0], [0, 3, NaN, 0], [0, 2.5, 0, 0], [0, 3, 0, 64], [0, 3, 0, 0.5], [0, 1e12, 0, 0], [4, 3, 0, 0], [0.5, 3, 0, 0], [2, 3, 0, 0]] as const)
        assert.equal(t.pad(i, n, mx, 0, b), false, `${i} ${n} ${mx} ${b}`);
    assert.deepEqual(readPad(padText({ mx: -0.5, my: 1, b: 5 })), { mx: -0.5, my: 1, b: 5 });
    for (const s of ['', '1,2', '1,2,3,4', '101,0,0', '0,0,64', 'x,0,0', '0.5,0,0', '0,0,0                  '])
        assert.equal(readPad(s), null, s);
});
