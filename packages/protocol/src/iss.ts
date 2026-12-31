// `GET /iss`: the space station's orbital elements (TLE), and `GET /starlink`: those of the newest Starlink launches, for their
// lights in the evening sky (apps/client/src/sky/iss.ts works out where they are from them). Free and without a key: CelesTrak, and SatNOGS when that doesn't answer. Asked by the Worker's
// Durable Object on elmhood.com and by a Vite middleware in dev, never by a browser, and only while somebody plays.
//
// CelesTrak blocks who asks often, so: once every 12 hours; after a failure 15 minutes, doubling to 2 hours. What came and when
// to ask next are kept in storage, so a restart asks for nothing. The reply is always 200, without lines when there are none.
import type { FolkanStore } from './folkan.ts';

export const ISS_PATH = '/iss', STARLINK_PATH = '/starlink';
export const CELESTRAK_URL = 'https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=tle';
export const STARLINK_URL = 'https://celestrak.org/NORAD/elements/gp.php?GROUP=starlink&FORMAT=tle';
export const SATNOGS_URL = 'https://db.satnogs.org/api/tle/?norad_cat_id=25544&format=json';

const MIN = 60_000, HOUR = 60 * MIN;
export const ISS_FRESH = 12 * HOUR, ISS_FIRST_WAIT = 15 * MIN, ISS_MAX_WAIT = 2 * HOUR;

export type IssReply = { line1: string; line2: string; source: string; /** when it was fetched, epoch ms */ at: number } | { line1: ''; line2: '' };
/** `sats`: each one's two lines, a launch's together, the newest launch first. */
export type StarlinkReply = { sats: [string, string][]; source: string; at: number } | { sats: [] };
type Kept<R> = { reply: R; next: number; wait: number };
export type IssIo = { fetch: (url: string, init?: RequestInit) => Promise<Response>; store: Pick<FolkanStore, 'get' | 'put'>; clock?: () => number };

/** A line of elements ends in the sum of its digits, a minus counted as one. */
function whole(l: string, no: string): boolean {
    if (l.length !== 69 || !l.startsWith(`${no} `)) return false;
    let n = 0;
    for (const c of l.slice(0, 68)) n += c === '-' ? 1 : c >= '0' && c <= '9' ? Number(c) : 0;
    return n % 10 === Number(l[68]);
}
/** The station's two lines in a text, or an error. */
export function issLines(text: string): { line1: string; line2: string } {
    const all = text.split('\n').map((l) => l.trim()), i = all.findIndex((l) => l.startsWith('1 25544'));
    const line1 = all[i] ?? '', line2 = all[i + 1] ?? '';
    if (!whole(line1, '1') || !whole(line2, '2') || !line2.startsWith('2 25544')) throw new Error('no elements in the reply');
    return { line1, line2 };
}

/** So many launches of Starlink are shown, and no more satellites than this: the newest go in a row, the thousands of others are spread out and too faint. */
export const LAUNCHES = 4, MOST_SATS = 120;
/** Which launch a satellite came with, to sort by (`26123`: the 123rd of 2026), from its first line. */
export const launchOf = (line1: string) => Number(line1.slice(9, 14));
/** The satellites of the newest launches in CelesTrak's list of all Starlink's, or an error. */
export function starlinkLines(text: string): { sats: [string, string][] } {
    const all = text.split('\n').map((l) => l.trim()), sats: [string, string][] = [];
    for (let i = 0; i + 1 < all.length; i++) if (whole(all[i]!, '1') && whole(all[i + 1]!, '2')) sats.push([all[i]!, all[++i]!]);
    if (!sats.length) throw new Error('no elements in the reply');
    const newest = new Set([...new Set(sats.map((s) => launchOf(s[0])))].filter((n) => n > 0).sort((a, b) => b - a).slice(0, LAUNCHES));
    return { sats: sats.filter((s) => newest.has(launchOf(s[0]))).sort((a, b) => launchOf(b[0]) - launchOf(a[0])).slice(0, MOST_SATS) };
}

type Source<R> = { name: string; url: string; read: (text: string) => Omit<Extract<R, { at: number }>, 'source' | 'at'> };

/** What a source has, asked for as seldom as the top of this file says; `key`: what it is kept under. */
class OrbitFeed<R extends object> {
    private kept: Kept<R> | null = null;
    private pending: Promise<void> | null = null;
    private readonly clock: () => number;
    private readonly io: IssIo;
    private readonly key: string;
    private readonly none: R;
    private readonly first: Source<R>;
    private readonly reserve: Source<R> | null;
    constructor(io: IssIo, key: string, none: R, first: Source<R>, reserve: Source<R> | null = null) {
        this.io = io; this.key = key; this.none = none; this.first = first; this.reserve = reserve; this.clock = io.clock ?? Date.now;
    }

    private async ask(s: Source<R>, at: number): Promise<R> {
        const r = await this.io.fetch(s.url, { signal: AbortSignal.timeout(20_000) });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return { ...s.read(await r.text()), source: s.name, at } as unknown as R;
    }

    private async refresh(): Promise<void> {
        this.kept ??= await this.io.store.get<Kept<R>>(this.key).catch(() => undefined) ?? { reply: this.none, next: 0, wait: ISS_FIRST_WAIT };
        const k = this.kept, now = this.clock();
        if (now < k.next) return;
        const failed: string[] = [];
        // (before the answer: whatever happens to this process meanwhile, the next one waits too)
        k.next = now + k.wait;
        await this.io.store.put(this.key, k).catch(() => {});
        try {
            k.reply = await this.ask(this.first, now);
            k.next = now + ISS_FRESH; k.wait = ISS_FIRST_WAIT;
        } catch (e) {
            failed.push(`${this.first.name}: ${(e as Error).message}`);
            // the other one is asked only when what we have is getting old; the first is given its rest all the same
            const at = 'at' in k.reply ? k.reply.at as number : -Infinity;
            if (this.reserve && now - at >= ISS_FRESH) try { k.reply = await this.ask(this.reserve, now); } catch (e2) { failed.push(`${this.reserve.name}: ${(e2 as Error).message}`); }
            k.wait = Math.min(ISS_MAX_WAIT, k.wait * 2);
            console.warn(`${this.key}: ${failed.join('; ')}`);
        }
        await this.io.store.put(this.key, k).catch(() => {});
    }

    async reply(): Promise<Response> {
        await (this.pending ??= this.refresh().finally(() => { this.pending = null; }));
        return new Response(JSON.stringify(this.kept!.reply), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
    }
}

export class IssFeed extends OrbitFeed<IssReply> {
    constructor(io: IssIo) {
        super(io, 'iss', { line1: '', line2: '' }, { name: 'CelesTrak', url: CELESTRAK_URL, read: issLines }, {
            name: 'SatNOGS', url: SATNOGS_URL, read: (text) => { const [t] = JSON.parse(text) as { tle1?: string; tle2?: string }[]; return issLines(`${t?.tle1}\n${t?.tle2}`); },
        });
    }
}
/** (only CelesTrak has them all) */
export class StarlinkFeed extends OrbitFeed<StarlinkReply> {
    constructor(io: IssIo) { super(io, 'starlink', { sats: [] }, { name: 'CelesTrak', url: STARLINK_URL, read: starlinkLines }); }
}
