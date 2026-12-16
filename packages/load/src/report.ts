// Load tests in Swedish, for the admin page, `pnpm load` and the table of runs (pure, tested).
import { decimals, mb, ms, percent, rate } from '../../protocol/src/amounts.ts';
import type { Row as LoadRow, Run, RunHead, Why } from './runTypes.ts';
import { MOST, whereText } from './setup.ts';
import { neckText, stepLines } from './stepText.ts';

/** How fast the test's players come: so many a minute, 0: as good as at once. */
export const PACES: [perMinute: number, label: string][] = [[10, '10 i minuten'], [30, '30 i minuten'], [0, 'Alla på en gång']];
/** Seconds from the first to the last. */
export const arriveOf = (players: number, pace: number) => (pace ? Math.round(Math.max(0, players - 1) / pace * 60) : Math.min(5, players));

/** 75 s is "1:15". */
export const clockOf = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** What it sends and costs, before what the plan includes. */
export function costText(c: { gigabytes: number; dollars: number }): string {
    const gb = c.gigabytes < 0.1 ? 'mindre än 0,1 GB' : `högst ungefär ${decimals(c.gigabytes)} GB`;
    const d = Math.ceil(c.dollars * 100);
    return `Servern skickar ${gb}. Det kostar ${d <= 1 ? 'mindre än en cent' : `högst ${d} cent (amerikanska)`}.${c.gigabytes >= MOST.gigabytes ? ` Testet stannar när det har skickat ${MOST.gigabytes} GB.` : ''}`;
}

/** The first seconds say nothing of the server: everybody's first snapshots, and a timer just started. */
export const SETTLE = 10;
/** The largest after the first seconds, -1: unknown. */
export const most = (rows: readonly LoadRow[], pick: (x: LoadRow) => number) => Math.max(-1, ...rows.filter((x) => x.at > SETTLE || rows.at(-1)!.at <= SETTLE).map(pick));

const WHYS: Record<Why, string> = { time: 'tiden var ute', asked: 'stoppat', strained: 'servern för ansträngd', deploy: 'servern startades om', gone: 'servern svarade inte', traffic: 'skickat det mesta det får', failed: 'testet gick sönder' };
export const whyText = (r: RunHead) => (r.why ? WHYS[r.why] : 'pågår');
export const sentText = (n: number) => (n < 1e8 ? `${decimals(n / 1e6)} MB` : `${decimals(n / 1e9)} GB`);
/** "0:45, 30 inne", or that it never was. */
const strained = (r: RunHead) => (r.first ? `${clockOf(r.first.at)}, ${r.first.here} inne` : 'aldrig');
const known = (v: number, show: (v: number) => string) => (v < 0 ? 'okänt' : show(v));

/** A run in figures, to be put beside another's. */
export function figures(r: Run): [label: string, value: string][] {
    const { setup: s, rows } = r, top = (pick: (x: LoadRow) => number, show: (v: number) => string) => known(most(rows, pick), show);
    return [
        ['Testspelare', String(s.players)], ['Var', whereText(s.at)], ['Tid', `${clockOf(rows.at(-1)?.at ?? 0)} av ${s.minutes} min`],
        ['Alla inne efter', s.arrive > 5 ? clockOf(s.arrive) : 'genast'],
        ['Riktiga spelare, som mest', top((x) => x.real, String)], ['Version', r.commit || 'okänd'], ['Slutade', whyText(r)], ['Först ansträngd', strained(r)], ['Av vad', r.first?.text ?? ''],
        ['Så sent får spelarna veta: hälften', known(r.half, ms)], ['… en av tjugo', known(r.late, ms)], ['… en av hundra', known(r.latest, ms)],
        ['Tur och retur: hälften, som mest', rows.some((x) => x.trip) ? top((x) => x.trip?.round[1] ?? -1, ms) : ''],
        ['Längsta paus mellan två uppdateringar', top((x) => x.gap, ms)], ['Arbete per uppdatering, som mest', top((x) => x.work, ms)], ['Längsta arbetet i en uppdatering', top((x) => x.workMax, ms)],
        ['Processor, som mest', top((x) => (x.cpu < 0 ? -1 : r.cpuLimit > 0 ? x.cpu / r.cpuLimit : x.cpu), percent)], ['Bromsad processor, som mest', top((x) => x.throttled, percent)], ['Minne, som mest', top((x) => x.mem, mb)],
        ['Till varje testspelare, som mest', top((x) => x.down, rate)], ['Skickat', sentText(r.sent)], ['Tappade anslutningar', String(rows.reduce((a, x) => a + x.lost, 0))],
        ['Testet hann med', r.slow ? 'nej, lita inte på siffrorna' : 'ja'],
    ];
}

/** Two runs' figures side by side; `same`: the two are equal. A line that says nothing of either is left out. */
export function beside(a: Run, b: Run): { label: string; a: string; b: string; same: boolean }[] {
    const other = figures(b);
    return figures(a).map(([label, v], i) => ({ label, a: v, b: other[i]![1], same: v === other[i]![1] })).filter((x) => x.a || x.b);
}

/** A line of the report for every so many seconds. */
const REPORT_EVERY = 15;
const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', dateStyle: 'short', timeStyle: 'medium' });
/** The columns of the report: the worst of the line's beats, but who are in as it was last. */
const COLUMNS: [head: string, (x: LoadRow, r: Run) => number, (v: number) => string][] = [
    ['arbete', (x) => x.work, (v) => v.toFixed(1)], ['längst', (x) => x.workMax, (v) => v.toFixed(1)], ['paus', (x) => x.gap, (v) => v.toFixed(0)], ['sena %', (x) => x.lates, (v) => (v * 100).toFixed(1)],
    ['sent 50', (x) => x.half, String], ['sent 95', (x) => x.late, String], ['bromsad %', (x) => x.throttled, (v) => (v * 100).toFixed(0)], ['kärnor', (x) => x.cpu, (v) => v.toFixed(3)],
    ['MB', (x) => x.mem, (v) => (v / 1_048_576).toFixed(0)], ['egen', (x) => x.own, String], ['ut kB/s', (x) => x.down, (v) => (v / 1024).toFixed(1)], ['in kB/s', (x) => x.up, (v) => (v / 1024).toFixed(1)],
];

function reportOne(r: Run): string {
    const { setup: s } = r, lines = new Map<number, LoadRow[]>();
    for (const x of r.rows) { const k = Math.max(1, Math.ceil(x.at / REPORT_EVERY)); lines.set(k, [...(lines.get(k) ?? []), x]); }
    const table = [['tid', 'inne', 'tappade', 'riktiga', ...COLUMNS.map(([h]) => h)], ...[...lines.values()].map((xs) => {
        const last = xs.at(-1)!;
        return [clockOf(last.at), String(last.here), String(xs.reduce((a, x) => a + x.lost, 0)), last.real < 0 ? '-' : String(last.real), ...COLUMNS.map(([, pick, show]) => { const v = Math.max(...xs.map((x) => pick(x, r))); return v < 0 ? '-' : show(v); })];
    })];
    const wide = table[0]!.map((_, i) => Math.max(...table.map((l) => l[i]!.length)));
    return [
        neckText(r),
        `${s.name}, ${day.format(r.started)}, version ${r.commit || 'okänd'}`,
        `${s.players} testspelare i ${s.minutes} min, ${whereText(s.at)}, alla inne efter ${clockOf(s.arrive)}, ${s.guard ? 'stannar om servern blir för ansträngd' : 'stannar inte av ansträngning'}`,
        `Slutade: ${r.text || whyText(r)} Kvar på servern efteråt: ${r.left < 0 ? 'okänt' : r.left}.`,
        `Först ansträngd: ${r.first ? `${strained(r)}: ${r.first.text}` : 'aldrig'}`,
        `Sena uppdateringar över hela testet: hälften ${known(r.half, ms)}, en av tjugo ${known(r.late, ms)}, en av hundra ${known(r.latest, ms)}. Testet hann ${r.slow ? 'INTE ' : ''}med.`,
        `Serverns gränser: minne ${r.memLimit > 0 ? mb(r.memLimit) : 'okänt'}, processor ${r.cpuLimit > 0 ? `${r.cpuLimit} kärnor` : 'okänd'}. Skickat ${sentText(r.sent)}.${r.errors > 0 ? ` Servern sa nej ${r.errors} gånger: ${r.error}` : ''}`,
        ...stepLines(r),
        '', ...table.map((l) => l.map((c, i) => c.padStart(wide[i]!)).join('  ')),
    ].join('\n');
}

/** Runs as plain text, to be pasted somewhere: ms where nothing else is said. */
export const loadReport = (runs: readonly Run[]) => `Elmhood belastningstest (ms där inget annat står, det värsta av var ${REPORT_EVERY}:e sekund)\n\n${runs.map(reportOne).join('\n\n')}\n`;
