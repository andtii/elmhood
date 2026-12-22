import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { closingsOf } from '../../packages/protocol/src/crossings.ts';
import { sampleOthers, sampleTrains } from '../../packages/protocol/src/trainSample.ts';
import { EARLY, FREE, goNow, LEAD, trainNow, waitAt } from './crossing-moment.ts';

const s = (warn: number, up: number) => ({ warn: warn * 1000, up: up * 1000 });

test('which train: our own when there is room for it, else one that is due and can still be seen', () => {
    assert.equal(trainNow([]), 'our own');
    assert.equal(trainNow([s(76, 130)]), 'our own');
    assert.equal(trainNow([s(74, 130)]), 'one that was due');
    assert.equal(trainNow([s(5, 60)]), 'one that was due');
    assert.equal(trainNow([s(3, 60)]), null);
});

test('the wait for a light', () => {
    assert.equal(waitAt([], 0), LEAD);
    assert.equal(waitAt([s(200, 256)], 0), LEAD);
    assert.equal(waitAt([s(30, 86)], 0), 30000);
    // closed: until it has opened (8 s after `up`), then our own, or the next one that is due
    assert.equal(waitAt([s(-10, 46)], 0), 54000 + LEAD);
    assert.equal(waitAt([s(-10, 46), s(84, 140)], 0), 84000);
    assert.equal(waitAt([s(200, 256)], 210000), 54000 + LEAD);
});

test('it goes when the end is worse by more than going early costs, and no later moment is better', () => {
    const shut = [s(100, 156)];   // closed 100..164 s from now
    assert.equal(goNow(shut, [], 110000), true);
    assert.equal(goNow(shut, [], 200000), false);
    assert.equal(goNow([s(-10, 46), s(100, 156)], [70000], 110000), false);
    assert.equal(goNow([], [20000], 60000), false);
});

test("over a day of the sample's trains it waits less than at the end", () => {
    const file = JSON.parse(readFileSync(resolve(import.meta.dirname, '../../town/crossings.json'), 'utf8'));
    const slots = [0, 8000, 22000, 27000, 54000], end = 82000, last: number[] = [], chosen: number[] = [];
    for (let t = Date.UTC(2026, 11, 22); t < Date.UTC(2026, 11, 23); t += 97000) {
        const trains = sampleTrains(t), all = closingsOf(file, trains, sampleOthers(trains), [], t).filter((c) => c.id === 'virdavagen');
        const at = (d: number) => all.filter((c) => c.up > t + d).map((c) => ({ warn: c.warn - t - d, up: c.up - t - d }));
        last.push(waitAt(at(0), end));
        const i = slots.findIndex((d, k) => goNow(at(d), slots.slice(k + 1).map((x) => x - d), end - d));
        chosen.push(i < 0 ? waitAt(at(0), end) : waitAt(at(slots[i]!), 0) + EARLY);
    }
    const share = (l: number[], ms: number) => l.filter((x) => x > ms).length / l.length;
    if (process.env.SHOW) console.log(['end', 'chosen'].map((n, k) => { const l = [last, chosen][k]!.toSorted((a, b) => a - b); return `${n}: mean ${(l.reduce((a, b) => a + b, 0) / l.length / 1000).toFixed(1)} s, 90 % ${l[Math.floor(l.length * 0.9)]! / 1000}, most ${l.at(-1)! / 1000}, over 30 s ${(share(l, 30000) * 100).toFixed(0)} %`; }).join('\n'));
    assert.ok(share(last, 30000) > 0.05);
    assert.ok(share(chosen, 30000) < share(last, 30000) / 4);
    assert.ok(chosen.every((x, i) => x <= last[i]!));
});
