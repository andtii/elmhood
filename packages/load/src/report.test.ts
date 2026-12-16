import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arriveOf, beside, clockOf, costText, figures, loadReport, most, PACES } from './report.ts';
import type { Row, Run } from './runTypes.ts';
import { estimate, MOST, readSetup } from './setup.ts';
import type { Beat } from './steps.ts';
import { neckText } from './stepText.ts';

test('how they come, how long it has been and what it costs', () => {
    assert.deepEqual([arriveOf(15, 10), arriveOf(1, 10), arriveOf(100, 0), arriveOf(50, 30)], [84, 0, 5, 98]);
    assert.deepEqual([clockOf(0), clockOf(75.6), clockOf(1800)], ['0:00', '1:15', '30:00']);
    assert.equal(costText({ gigabytes: 0.01, dollars: 0.002 }), 'Servern skickar mindre än 0,1 GB. Det kostar mindre än en cent.');
    assert.equal(costText({ gigabytes: 1.9, dollars: 0.058 }), 'Servern skickar högst ungefär 1,9 GB. Det kostar högst 6 cent (amerikanska).');
    assert.ok(costText({ gigabytes: MOST.gigabytes, dollars: 0.8 }).includes('stannar när det har skickat 30 GB'));
    // the biggest test there is, at every pace
    for (const [pace] of PACES) {
        const s = readSetup({ name: 'Störst', players: MOST.players, minutes: MOST.minutes, arrive: arriveOf(MOST.players, pace), at: 'torget' });
        assert.match(typeof s === 'string' ? s : costText(estimate(s)), /GB.*cent/);
    }
});

const row = (at: number, more: Partial<Row> = {}): Row => ({ at, here: 15, wanted: 15, lost: 0, down: 2048, up: 1600, half: 1, late: 2, own: 1, gap: 70, work: 1, workMax: 3, lates: 0, mem: -1, cpu: 0.03125, throttled: 0, real: 1, ...more });
const run = (more: Partial<Run> = {}): Run => ({
    id: 'a', setup: { name: 'Femton', players: 15, minutes: 5, arrive: 84, at: 'spread', guard: true }, commit: 'abc', started: 0, ended: 1, why: 'time', text: 'Tiden var ute.',
    rows: [row(5, { late: 1200 }), row(15), row(300, { late: 9 })], first: null, sent: 2e8, errors: 0, error: '', half: 1, late: 2, latest: 9, slow: false, left: 0, memLimit: -1, cpuLimit: 0.0625, ...more,
});

test('the most, without the first seconds, unless there is nothing else', () => {
    assert.equal(most(run().rows, (x) => x.late), 9);
    assert.equal(most([row(5, { late: 1200 })], (x) => x.late), 1200);
    assert.equal(most([], (x) => x.late), -1);
});

test('a run in figures, and two beside each other', () => {
    const f = Object.fromEntries(figures(run()));
    assert.deepEqual([f['Tid'], f['Alla inne efter'], f['Först ansträngd'], f['Processor, som mest'], f['Minne, som mest'], f['Skickat']], ['5:00 av 5 min', '1:24', 'aldrig', '50 %', 'okänt', '0,2 GB']);
    const two = beside(run(), run({ why: 'strained', first: { at: 75, here: 40, text: 'Minnet är fullt' }, commit: 'def' }));
    assert.deepEqual(two.filter((x) => !x.same).map((x) => [x.label, x.a, x.b]), [
        ['Version', 'abc', 'def'], ['Slutade', 'tiden var ute', 'servern för ansträngd'], ['Först ansträngd', 'aldrig', '1:15, 40 inne'], ['Av vad', '', 'Minnet är fullt'],
    ]);
    assert.equal(beside(run(), run()).some((x) => x.label === 'Av vad'), false);
});

test('runs as text to paste: the setup, why it stopped and a line every 15 s with the worst of it', () => {
    const t = loadReport([run({ rows: [row(5, { work: 2 }), row(10, { work: 4.4, lost: 1 }), row(15, { here: 14 }), row(20, { throttled: 0.5 })], first: { at: 75, here: 40, text: 'Minnet är fullt' } }), run({ id: 'b', setup: { ...run().setup, name: 'Andra' } })]);
    assert.ok(t.includes('Femton, 1970-01-01 01:00:00, version abc\n15 testspelare i 5 min, spridda i Älmhult, alla inne efter 1:24, stannar om servern blir för ansträngd'));
    assert.ok(t.includes('Slutade: Tiden var ute. Kvar på servern efteråt: 0.'));
    assert.ok(t.includes('Först ansträngd: 1:15, 40 inne: Minnet är fullt'));
    const lines = t.split('\n'), head = lines.findIndex((l) => l.trim().startsWith('tid')), cells = (l: string) => l.trim().split(/\s{2,}/);
    assert.deepEqual(cells(lines[head + 1]!).slice(0, 6), ['0:15', '14', '1', '1', '4.4', '3.0']);
    const second = Object.fromEntries(cells(lines[head]!).map((h, i) => [h, cells(lines[head + 2]!)[i]])), want = { tid: '0:20', tappade: '0', 'bromsad %': '50', MB: '-', 'sent 95': '2', 'kärnor': '0.031' };
    for (const [h, v] of Object.entries(want)) assert.equal(second[h], v, h);
    assert.equal(lines[head + 3], '');
    assert.ok(t.includes('Andra, '));
});

const beat = (more: Partial<Beat> = {}): Beat => ({ n: 75, late: [60, 190, 250], work: [48, 190, 300], cpu: [4, 5, 9.5], waited: [0, 0, 0], writing: [20, 90, 100], news: [-1, -1, -1], parts: [['bilarna', 30, 3, 200]], readsSec: 1500, readCpuSec: 5, processSec: 62, stealSec: -1, costSec: 0.2, threads: [['velt-worker', 5, 52, 800]], workers: 1, cores: 2, unsent: 2048, unread: -1, ...more });

test('the report begins with the bottleneck, and has every step behind it', () => {
    const steps = [5, 100, 90, 0, 60, 45], rows = [row(5), row(100, { throttled: -1, beat: beat() }), row(105, { throttled: -1, beat: beat({ work: [40, 100, 420] }) })];
    const t = loadReport([run({ rows, latestSteps: steps })]);
    assert.ok(t.includes('\n\nFlaskhals: processorn räcker inte. Servern räknar till 62 ms processor i sekunden av de 63 den får, och hur ofta den hölls tillbaka syns inte inifrån. 255 ms av 300 ms syns inne i servern, resten på vägen, men då kommer allt sent\nFemton, '));
    assert.equal(neckText(run({ rows, latestSteps: steps, cpuLimit: -1 })), 'Flaskhals: servern stod still, den fick ingen processor, 250 ms av 300 ms. Servern räknar till 62 ms processor i sekunden (hur mycket den får är okänt), och hur ofta den hölls tillbaka syns inte inifrån');
    assert.match(neckText(run({ rows, latestSteps: [3, 54, 2, 119, 115, 708], cpuLimit: 0.25 })), /^Flaskhals: går inte att säga\. 708 ms av 1001 ms ser ut att vara vägen/);
    assert.ok(t.includes('i snitt 300 ms: arbete 5, stod still mitt i 100, började sent 90, väntade på en mottagare 0, på väg ut ur servern 60, vägen 45'));
    assert.ok(t.includes('klockan mot processortiden'));
    assert.match(t, /på klockan +44 \/ 190 \/ 420\n/);
    assert.match(t, /bilarna +30.00 +3.00 +200\n/);
    assert.match(t, /trådar velt-worker, 5 st +52 +800\n/);
    assert.ok(t.includes('Maskinen visar 2 processorer, och Velt räknar med 1 arbetstrådar. Tid som togs från den: okänt ms per sekund. Låg i nätverkets köer, som mest: 2 kB ut, okänt in.'));
    assert.equal(neckText(run()), 'Flaskhals: går inte att säga, servern berättar inte om stegen');
    assert.equal(neckText(run({ latestSteps: [1, 0, 2, 0, 1, 3] })), 'Flaskhals: ingen, den senaste tjugondelen kom i snitt 7 ms sent');
    assert.ok(neckText(run({ latestSteps: [100, 0, 0, 0, 0, 100] })).includes('inget steg har över hälften av 200 ms'));
});

test('there and back beat by beat, and which figures rest on two clocks', () => {
    const steps = [5, 100, 90, 0, 60, 45], trip = (out: number, into: number | null) => ({ round: [12.4, 20, 35] as [number, number, number], out, in: into });
    const t = loadReport([run({ held: true, latestSteps: steps, rows: [row(95, { beat: beat(), trip: trip(0, null) }), row(100, { beat: beat({ real: [31, 40, 55.5] }), trip: trip(68.2, -67) }), row(105, { beat: beat({ real: [-1, -1, -1] }) })] })]);
    assert.match(t, /\n  snabbast +12 12\n  hälften +20 20\n  95 % +35 35\n/);
    assert.match(t, /\n  ut till spelaren +0 68\n  in till servern +- -67\n/);
    assert.ok(t.includes('(en klocka: serverns): 31 / 40 / 56\n'));
    assert.ok(t.includes('som aldrig räknas längre än tur och retur blev') && !t.includes('för höga'));
    assert.equal(Object.fromEntries(figures(run({ rows: [row(100, { trip: trip(0, 0) })] })))['Tur och retur: hälften, som mest'], '20 ms');
    // a test from before it was measured
    const old = loadReport([run({ latestSteps: steps, rows: [row(100, { beat: beat() })] })]);
    assert.ok(!old.includes('Tur och retur') && old.includes('\nTvå klockor, serverns mot testets: hur sent') && old.includes('för höga i det här testet'));
});
