import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RUN_SPEED, BIKE_CRUISE } from '../../protocol/src/limits.ts';
import type { ClientMessage } from '../../protocol/src/messages.ts';
import { Router, type NetJson } from '../../walk/src/net.ts';
import { ALONE, Group, MIX, MOST, Spread, TICK_EVERY, TestPlayer, estimate, joinParts, readSetup, readTownFile, type Opened, type Ways } from './index.ts';

// a town of streets in a grid, 60 m apart, on a slope: y = 140 + x / 100
const N = 12, STEP = 60;
function grid(): NetJson {
    const v: number[] = [], e: number[] = [], y: [number, number][] = [], lift: number[] = [];
    let px = 0, pz = 0, last = 0;
    for (let i = 0; i < N * N; i++) {
        const x = (i % N) * STEP * 100, z = Math.floor(i / N) * STEP * 100;
        v.push(x - px, z - pz); px = x; pz = z;
        lift.push(0); y.push([i, 14000 + x / 100]);
        for (const b of [i % N < N - 1 ? i + 1 : -1, i + N < N * N ? i + N : -1]) if (b >= 0) { e.push(i - last, b - i, 0); last = i; }
    }
    return { v, lift, y, e, kinds: [[0, 1, 1]], places: [] } as unknown as NetJson;
}
const town = readTownFile({ walk: grid(), ride: grid(), bikes: [[7, 1, 140, 1, 0], [8, 61, 140.6, 1, 1]] });
const ways: Ways = { town, walk: new Router(town.walk), ride: new Router(town.ride) };

test('a setup is read, or said what is wrong with it', () => {
    const ok = { name: ' Torget  50 ', players: 50, minutes: 5, arrive: 60, at: 'torget' };
    assert.deepEqual(readSetup(ok), { name: 'Torget 50', players: 50, minutes: 5, arrive: 60, at: 'torget', guard: true });
    assert.deepEqual(readSetup({ ...ok, guard: false, at: 'player', pid: 'p_abcdefghij' }), { name: 'Torget 50', players: 50, minutes: 5, arrive: 60, at: 'player', pid: 'p_abcdefghij', guard: false });
    for (const bad of [null, {}, { ...ok, name: '' }, { ...ok, name: 'x'.repeat(41) }, { ...ok, players: 0 }, { ...ok, players: MOST.players + 1 }, { ...ok, players: 2.5 },
        { ...ok, minutes: MOST.minutes + 1 }, { ...ok, arrive: 301 }, { ...ok, at: 'moon' }, { ...ok, at: 'player' }]) assert.equal(typeof readSetup(bad), 'string');
});

test('a bigger or more crowded test costs more, and never more than the most', () => {
    const s = { players: 50, minutes: 5, arrive: 60, at: 'torget' } as const;
    const a = estimate(s), b = estimate({ ...s, players: 100 }), c = estimate({ ...s, at: 'spread' }), d = estimate({ players: 100, minutes: 30, arrive: 0, at: 'torget' });
    assert.ok(b.gigabytes > 3 * a.gigabytes && c.gigabytes < a.gigabytes && a.dollars > 0 && d.dollars < 5);
    assert.ok(d.gigabytes <= MOST.gigabytes);
});

test('the same seed is the same player, another seed another', () => {
    const run = (seed: string) => { const p = new TestPlayer(seed, ways, null), out: unknown[] = []; for (let i = 0; i < 600; i++) out.push(p.step(1 / 15)); return JSON.stringify(out); };
    assert.equal(run('a 1'), run('a 1'));
    assert.notEqual(run('a 1'), run('a 2'));
});

test('they walk, run, stop, hop, wave, ride, jump about and leave, on the ground and at a player\'s speed', () => {
    const seen = new Map<string, number>();
    const count = (k: string) => seen.set(k, (seen.get(k) ?? 0) + 1);
    let riders = 0;
    for (let n = 0; n < 100; n++) {
        const p = new TestPlayer(`mix ${n}`, ways, null, n);
        let was: { x: number; y: number; z: number } | null = null, rides = false, messages = 0;
        for (let i = 0; i < 15 * 180; i++) {
            const s = p.step(1 / 15);
            if (s.away !== undefined) { count('away'); assert.ok(s.away >= 10 && s.away <= 20 && !s.send.length); p.again(); was = null; rides = false; continue; }
            for (const m of s.send) {
                messages++;
                count(m.type);
                if (m.type === 'bike') { if (!rides) riders++; rides = true; continue; }
                if (m.type !== 'state' && m.type !== 'teleport') continue;
                const { x, y, z } = m.state;
                if (m.type === 'state') {
                    count(m.state.anim);
                    const up = y - (140 + x / 100);
                    assert.ok(up > -0.03 && up < 1, `${up} m over the ground`);
                    if (up > 0.2) count('hop');
                    if (was) assert.ok(Math.hypot(x - was.x, z - was.z) * 15 < Math.max(RUN_SPEED, BIKE_CRUISE) + 0.3);
                }
                was = { x, y, z };
            }
        }
        assert.ok(messages > 15 * 178 && messages < 15 * 181, 'a message a tick');
    }
    for (const k of ['idle', 'walk', 'run', 'wave', 'hop', 'teleport', 'away', 'bike']) assert.ok((seen.get(k) ?? 0) > 0, `nobody: ${k}`);
    assert.ok(riders > 100 * MIX.riders / 3);
});

test('gathered, they keep near the place', () => {
    for (let n = 0; n < 20; n++) {
        const p = new TestPlayer(`g ${n}`, ways, { x: 300, z: 300, r: 130 }, n);
        for (let i = 0; i < 15 * 60; i++) for (const m of p.step(1 / 15).send) if (m.type === 'state') assert.ok(Math.hypot(m.state.x - 300, m.state.z - 300) < 400);
    }
});

test('times are counted in steps, and added together', () => {
    const a = new Spread(), b = new Spread();
    for (let i = 0; i < 95; i++) a.add(10);
    for (let i = 0; i < 5; i++) b.add(300);
    assert.equal(new Spread().at(0.5), -1);
    a.join(b.n);
    assert.equal(a.count, 100);
    assert.ok(a.at(0.5) >= 10 && a.at(0.5) < 13 && a.at(0.95) < 13 && a.at(0.99) >= 300 && a.at(0.99) < 361);
});

/** A game that takes everybody in, on a clock of its own. */
function game() {
    const g = { now: 1000, open: new Map<number, Opened>(), came: 0, heard: [] as ClientMessage[], refuse: false };
    const io = {
        now: () => g.now,
        token: async (i: number) => `token ${i}`,
        open: async (to: Opened) => {
            if (g.refuse) throw new Error('no');
            const id = ++g.came;
            g.open.set(id, to);
            return {
                send: (t: string) => { const m = JSON.parse(t) as ClientMessage; g.heard.push(m); if (m.type === 'hello') to.text('{"type":"welcome","id":1}'); },
                close: () => { g.open.delete(id); },
            };
        },
    };
    const run = async (group: Group, sec: number, each?: () => void) => {
        for (let i = 0; i < sec * 75; i++) { g.now += TICK_EVERY; group.tick(); each?.(); await null; await null; await null; await null; }
    };
    return { g, io, run };
}
const of = (count: number) => ({ seed: 's', first: 0, count, all: count, arrive: 10 });

test('a group arrives over its time, says hello with its tokens and tells its states as a page does', async () => {
    const { g, io, run } = game(), group = new Group(io, ways, null, of(10));
    await run(group, 5);
    assert.ok(g.open.size >= 4 && g.open.size <= 6, `${g.open.size} half way`);
    await run(group, 6);
    assert.equal(g.open.size, 10);
    assert.equal(g.heard.filter((m) => m.type === 'hello').length, 10);
    const part = group.beat();
    assert.equal(part.here, 10); assert.equal(part.wanted, 10); assert.equal(part.lost, 0);
    g.heard.length = 0;
    await run(group, 4);
    // (five a second for who walks or rides, hardly any for who stands: protocol stateSend.ts)
    assert.ok(g.heard.length >= 40 && g.heard.length <= 300, `${g.heard.length} in 4 s`);
    group.stop();
    assert.equal(g.open.size, 0);
});

test('snapshots that come late are told of, less what the clocks differ', async () => {
    const { g, io, run } = game(), group = new Group(io, ways, null, { ...of(1), arrive: 0 });
    await run(group, 1);
    group.beat();
    for (const late of [0, 0, 0, 0, 0, 0, 0, 0, 0, 400]) [...g.open.values()][0]!.text(`{"type":"snapshot","t":${g.now - 5000 - late},"entities":[]}`);
    const part = group.beat(), s = new Spread(part.late);
    assert.equal(part.snapshots, 10);
    assert.equal(s.at(0.5), 1);
    assert.ok(s.at(0.99) >= 400 && s.at(0.99) < 481);
    group.stop();
});

test('two clocks that go apart make snapshots look later and later, and there and back as long as ever', async () => {
    const beat = async (drift: number, longer: number) => {
        const { g, io, run } = game(), group = new Group(io, ways, null, { ...of(1), arrive: 0 });
        await run(group, 1);
        group.beat();
        const parts = [];
        for (let b = 0; b < 2; b++) {
            for (let i = 0; i < 40; i++) {
                await run(group, 1 / 15);
                // the server's clock began long after ours; our news took 10 ms there, and its answer, handed over 20 ms later, 10 ms or more back
                const theirs = (ours: number) => ours - 1e6 - b * drift, came = g.now - 10 - b * longer, made = theirs(came) - 2;
                [...g.open.values()][0]!.text(`{"type":"snapshot","t":${made},"entities":[],"echo":[${came - 30},${theirs(came - 20)}],"steps":[1,0,0,0,2,${made},0]}`);
            }
            parts.push(group.beat());
        }
        group.stop();
        return parts;
    };
    const apart = await beat(60, 0), slower = await beat(0, 60);
    assert.deepEqual(apart.map((p) => [p.quickest, p.out, p.in]), [[20, [0], [0]], [20, [60], [-60]]]);
    assert.deepEqual(slower.map((p) => [p.quickest, p.out, p.in]), [[20, [0], [0]], [80, [60], [0]]]);
    assert.ok(new Spread(apart[1]!.round).at(0.95) < 24);
});

test('a lost connection is counted and stays lost; one the test itself ends comes back', async () => {
    const { g, io, run } = game(), group = new Group(io, ways, null, { ...of(5), arrive: 0 });
    await run(group, 1);
    const [id, to] = [...g.open][0]!;
    g.open.delete(id);
    to.over();
    await run(group, 5);
    const part = group.beat();
    assert.equal(part.here, 4); assert.equal(part.wanted, 5); assert.equal(part.lost, 1);
    assert.equal(g.came, 5);
    assert.equal(group.beat().wanted, 5);
    group.stop();
    const { g: h, io: io2, run: run2 } = game(), many = new Group(io2, ways, null, { ...of(60), arrive: 0 });
    for (let i = 0; i < 24; i++) { await run2(many, 10); many.beat(); }
    assert.ok(h.came > 60, 'some left and came back');
    assert.equal(many.beat().lost, 0);
    many.stop();
    assert.equal(h.open.size, 0);
});

test('a game that can\'t be reached: each tries once', async () => {
    const { g, io, run } = game(), group = new Group(io, ways, null, { ...of(5), arrive: 0 });
    g.refuse = true;
    await run(group, 5);
    g.refuse = false;
    await run(group, 5);
    const part = group.beat();
    assert.equal(g.came, 0); assert.equal(part.lost, 5); assert.equal(part.here, 0);
});

test('without a word from the one who leads it, everybody leaves', async () => {
    const { g, io, run } = game(), group = new Group(io, ways, null, { ...of(8), arrive: 0 });
    await run(group, ALONE / 1000 - 2);
    assert.equal(g.open.size, 8);
    group.beat();
    await run(group, ALONE / 1000 - 2);
    assert.equal(g.open.size, 8);
    await run(group, 4);
    assert.equal(g.open.size, 0);
    assert.ok(group.over);
});

test('stopped while somebody is on their way in: no connection is left', async () => {
    const { g, io } = game();
    let let_in!: () => void;
    const slow = { ...io, open: async (to: Opened) => { await new Promise<void>((r) => { let_in = r; }); return io.open(to); } };
    const group = new Group(slow, ways, null, { ...of(1), arrive: 0 });
    for (let i = 0; i < 10; i++) { g.now += TICK_EVERY; group.tick(); }
    group.stop();
    let_in();
    await new Promise((r) => setTimeout(r, 5));
    assert.equal(g.came, 1);
    assert.equal(g.open.size, 0);
});

test('the parts of several groups are one', () => {
    const p = { here: 2, wanted: 3, lost: 1, inSize: 10, outSize: 5, snapshots: 4, late: [0, 4], own: [1], steps: [], round: [0, 1], quickest: 8, out: [1], in: [-1], errors: 0, error: '' };
    assert.deepEqual(joinParts([p, { ...p, late: [1, 0, 2], quickest: -1, error: 'x' }]), { here: 4, wanted: 6, lost: 2, inSize: 20, outSize: 10, snapshots: 8, late: [1, 4, 2], own: [2], steps: [], round: [0, 2], quickest: 8, out: [1, 1], in: [-1, -1], errors: 0, error: 'x' });
    assert.equal(joinParts([p, { ...p, quickest: 12 }]).quickest, 8);
});

test('one in eight drives a taxi while there is one in the rank, and says so', () => {
    const cabs = readTownFile({ walk: grid(), ride: grid(), bikes: [], taxis: [[9, 1, 140, 1, 0]] });
    const w: Ways = { town: cabs, walk: new Router(cabs.walk), ride: new Router(cabs.ride) };
    let drivers = 0;
    for (let n = 0; n < 24; n++) {
        const p = new TestPlayer(`cab ${n}`, w, null, n);
        let took = 0, far = 0, drove = false;
        for (let i = 0; i < 15 * 60; i++) for (const m of p.step(1 / 15).send) {
            if (m.type === 'bike') took = m.bike;
            if (m.type === 'state' && m.state.anim === 'drive') { drove = true; far = Math.max(far, Math.hypot(m.state.vx, m.state.vz)); }
        }
        if (!drove) continue;
        drivers++;
        assert.equal(took, 9);
        assert.ok(far > 10 && far < 13.9, `${far} m/s`);
    }
    assert.equal(drivers, 1);
});
