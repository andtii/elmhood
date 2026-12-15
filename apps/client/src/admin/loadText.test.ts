import { expect, it } from 'vitest';
import { estimate, MOST, readSetup, type Row, type Run } from '@elmhood/load';
import { arriveOf, beside, clockOf, costText, figures, loadReport, most, PACES } from './loadText.ts';

it('how they come, how long it has been and what it costs', () => {
    expect([arriveOf(15, 10), arriveOf(1, 10), arriveOf(100, 0), arriveOf(50, 30)]).toEqual([84, 0, 5, 98]);
    expect([clockOf(0), clockOf(75.6), clockOf(1800)]).toEqual(['0:00', '1:15', '30:00']);
    expect(costText({ gigabytes: 0.01, dollars: 0.002 })).toBe('Servern skickar mindre än 0,1 GB. Det kostar mindre än en cent.');
    expect(costText({ gigabytes: 1.9, dollars: 0.058 })).toBe('Servern skickar högst ungefär 1,9 GB. Det kostar högst 6 cent (amerikanska).');
    expect(costText({ gigabytes: MOST.gigabytes, dollars: 0.8 })).toContain('stannar när det har skickat 30 GB');
    // the biggest test there is, at every pace
    for (const [pace] of PACES) {
        const s = readSetup({ name: 'Störst', players: MOST.players, minutes: MOST.minutes, arrive: arriveOf(MOST.players, pace), at: 'torget' });
        expect(typeof s === 'string' ? s : costText(estimate(s))).toMatch(/GB.*cent/);
    }
});

const row = (at: number, more: Partial<Row> = {}): Row => ({ at, here: 15, wanted: 15, lost: 0, down: 2048, up: 1600, half: 1, late: 2, own: 1, gap: 70, work: 1, workMax: 3, lates: 0, mem: -1, cpu: 0.03125, throttled: 0, real: 1, ...more });
const run = (more: Partial<Run> = {}): Run => ({
    id: 'a', setup: { name: 'Femton', players: 15, minutes: 5, arrive: 84, at: 'spread', guard: true }, commit: 'abc', started: 0, ended: 1, why: 'time', text: 'Tiden var ute.',
    rows: [row(5, { late: 1200 }), row(15), row(300, { late: 9 })], first: null, sent: 2e8, errors: 0, error: '', half: 1, late: 2, latest: 9, slow: false, left: 0, memLimit: -1, cpuLimit: 0.0625, ...more,
});

it('the most, without the first seconds, unless there is nothing else', () => {
    expect(most(run().rows, (x) => x.late)).toBe(9);
    expect(most([row(5, { late: 1200 })], (x) => x.late)).toBe(1200);
    expect(most([], (x) => x.late)).toBe(-1);
});

it('a run in figures, and two beside each other', () => {
    const f = Object.fromEntries(figures(run()));
    expect([f['Tid'], f['Alla inne efter'], f['Först ansträngd'], f['Processor, som mest'], f['Minne, som mest'], f['Skickat']]).toEqual(['5:00 av 5 min', '1:24', 'aldrig', '50 %', 'okänt', '0,2 GB']);
    const two = beside(run(), run({ why: 'strained', first: { at: 75, here: 40, text: 'Minnet är fullt' }, commit: 'def' }));
    expect(two.filter((x) => !x.same).map((x) => [x.label, x.a, x.b])).toEqual([
        ['Version', 'abc', 'def'], ['Slutade', 'tiden var ute', 'servern för ansträngd'], ['Först ansträngd', 'aldrig', '1:15, 40 inne'], ['Av vad', '', 'Minnet är fullt'],
    ]);
    expect(beside(run(), run()).some((x) => x.label === 'Av vad')).toBe(false);
});

it('runs as text to paste: the setup, why it stopped and a line every 15 s with the worst of it', () => {
    const t = loadReport([run({ rows: [row(5, { work: 2 }), row(10, { work: 4.4, lost: 1 }), row(15, { here: 14 }), row(20, { throttled: 0.5 })], first: { at: 75, here: 40, text: 'Minnet är fullt' } }), run({ id: 'b', setup: { ...run().setup, name: 'Andra' } })]);
    expect(t).toContain('Femton, 1970-01-01 01:00:00, version abc\n15 testspelare i 5 min, spridda i Älmhult, alla inne efter 1:24, stannar om servern blir för ansträngd');
    expect(t).toContain('Slutade: Tiden var ute. Kvar på servern efteråt: 0.');
    expect(t).toContain('Först ansträngd: 1:15, 40 inne: Minnet är fullt');
    const lines = t.split('\n'), head = lines.findIndex((l) => l.trim().startsWith('tid')), cells = (l: string) => l.trim().split(/\s{2,}/);
    expect(cells(lines[head + 1]!).slice(0, 6)).toEqual(['0:15', '14', '1', '1', '4.4', '3.0']);
    expect(Object.fromEntries(cells(lines[head]!).map((h, i) => [h, cells(lines[head + 2]!)[i]]))).toMatchObject({ tid: '0:20', tappade: '0', 'bromsad %': '50', MB: '-', 'sent 95': '2', 'kärnor': '0.031' });
    expect(lines[head + 3]).toBe('');
    expect(t).toContain('Andra, ');
});
