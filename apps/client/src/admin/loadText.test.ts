import { expect, it } from 'vitest';
import { estimate, MOST, readSetup, type Beat, type Row, type Run } from '@elmhood/load';
import { neckText } from './loadSteps.ts';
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

const beat = (more: Partial<Beat> = {}): Beat => ({ n: 75, late: [60, 190, 250], work: [48, 190, 300], cpu: [4, 5, 9.5], waited: [0, 0, 0], writing: [20, 90, 100], news: [-1, -1, -1], parts: [['bilarna', 30, 3, 200]], readsSec: 1500, readCpuSec: 5, processSec: 62, stealSec: -1, costSec: 0.2, threads: [['velt-worker', 5, 52, 800]], workers: 1, cores: 2, unsent: 2048, unread: -1, ...more });

it('the report begins with the bottleneck, and has every step behind it', () => {
    const steps = [5, 100, 90, 0, 60, 45], rows = [row(5), row(100, { throttled: -1, beat: beat() }), row(105, { throttled: -1, beat: beat({ work: [40, 100, 420] }) })];
    const t = loadReport([run({ rows, latestSteps: steps })]);
    expect(t).toContain('\n\nFlaskhals: processorn räcker inte. Servern räknar till 62 ms processor i sekunden av de 63 den får. 255 ms av 300 ms syns inne i servern, resten på vägen, men då kommer allt sent\nFemton, ');
    expect(neckText(run({ rows, latestSteps: steps, cpuLimit: -1 }))).toBe('Flaskhals: servern stod still, den fick ingen processor, 250 ms av 300 ms. Servern räknar till 62 ms processor i sekunden (hur mycket den får är okänt)');
    expect(neckText(run({ rows, latestSteps: [3, 54, 2, 119, 115, 708], cpuLimit: 0.25 }))).toMatch(/^Flaskhals: går inte att säga\. 708 ms av 1001 ms ser ut att vara vägen/);
    expect(t).toContain('i snitt 300 ms: arbete 5, stod still mitt i 100, började sent 90, väntade på en mottagare 0, på väg ut ur servern 60, vägen 45');
    expect(t).toContain('klockan mot processortiden');
    expect(t).toMatch(/på klockan +44 \/ 190 \/ 420\n/);
    expect(t).toMatch(/bilarna +30.00 +3.00 +200\n/);
    expect(t).toMatch(/trådar velt-worker, 5 st +52 +800\n/);
    expect(t).toContain('Maskinen visar 2 processorer, och Velt räknar med 1 arbetstrådar. Tid som togs från den: okänt ms per sekund. Låg i nätverkets köer, som mest: 2 kB ut, okänt in.');
    expect(neckText(run())).toBe('Flaskhals: går inte att säga, servern berättar inte om stegen');
    expect(neckText(run({ latestSteps: [1, 0, 2, 0, 1, 3] }))).toBe('Flaskhals: ingen, den senaste tjugondelen kom i snitt 7 ms sent');
    expect(neckText(run({ latestSteps: [100, 0, 0, 0, 0, 100] }))).toContain('inget steg har över hälften av 200 ms');
});
