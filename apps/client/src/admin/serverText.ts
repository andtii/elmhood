// The server's numbers in Swedish, and joining the minutes the page has with those it gets (pure, tested).
import type { Sample, Start } from '@elmhood/protocol';

export const decimals = (v: number): string => (v >= 100 || Number.isInteger(v) ? String(Math.round(v)) : v.toFixed(v < 10 ? 1 : 0).replace('.', ','));
export const mb = (bytes: number) => `${decimals(bytes / 1_048_576)} MB`;
export const ms = (v: number) => `${decimals(v)} ms`;
export const percent = (v: number) => `${decimals(v * 100)} %`;
/** Characters a second, as good as bytes. */
export const rate = (v: number) => (v < 1_048_576 ? `${decimals(v / 1024)} kB/s` : `${decimals(v / 1_048_576)} MB/s`);
/** 0.0625 is "1/16 kärna". */
export const cores = (v: number) => (v >= 1 ? `${decimals(v)} kärnor` : Number.isInteger(1 / v) ? `1/${1 / v} kärna` : `${decimals(v * 100)} % av en kärna`);

/** How long ago, or with `bare` how long: "nyss", "3 min sedan", "2 h 5 min". */
export function ago(t: number, bare = false): string {
    const min = Math.floor(t / 60_000), h = Math.floor(min / 60), d = Math.floor(h / 24);
    if (min < 1) return bare ? 'under en minut' : 'nyss';
    const s = d ? `${d} d ${h % 24} h` : h ? `${h} h ${min % 60} min` : `${min} min`;
    return bare ? s : `${s} sedan`;
}

/** When load tests ran, by the minutes that had test players: spans of time (ms). */
export function testSpans(rows: readonly Sample[]): [from: number, to: number][] {
    const out: [number, number][] = [];
    for (const s of rows) {
        if (s.tests <= 0) continue;
        const last = out.at(-1);
        if (last && s.at - s.span <= last[1] + 1000) last[1] = s.at; else out.push([s.at - s.span, s.at]);
    }
    return out;
}

/** The minutes after `from`, each once, oldest first. */
export function joinRows(have: Sample[], more: Sample[], from: number): Sample[] {
    const last = have.at(-1)?.at ?? -Infinity;
    return [...have, ...more.filter((s) => s.at > last)].filter((s) => s.at > from);
}

const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm' });
export const startsToday = (starts: Start[], now: number) => starts.filter((s) => date.format(s.at) === date.format(now));
