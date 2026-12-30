// `GET /iss`: the space station's orbital elements (TLE), for its light in the evening sky (apps/client/src/sky/iss.ts works
// out where it is from them). Free and without a key: CelesTrak, and SatNOGS when that doesn't answer. Asked by the Worker's
// Durable Object on elmhood.com and by a Vite middleware in dev, never by a browser, and only while somebody plays.
//
// CelesTrak blocks who asks often, so: once every 12 hours; after a failure 15 minutes, doubling to 2 hours. What came and when
// to ask next are kept in storage, so a restart asks for nothing. The reply is always 200, without lines when there are none.
import type { FolkanStore } from './folkan.ts';

export const ISS_PATH = '/iss';
export const CELESTRAK_URL = 'https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=tle';
export const SATNOGS_URL = 'https://db.satnogs.org/api/tle/?norad_cat_id=25544&format=json';

const MIN = 60_000, HOUR = 60 * MIN;
export const ISS_FRESH = 12 * HOUR, ISS_FIRST_WAIT = 15 * MIN, ISS_MAX_WAIT = 2 * HOUR;

export type IssReply = { line1: string; line2: string; source: string; /** when it was fetched, epoch ms */ at: number } | { line1: ''; line2: '' };
type Kept = { reply: IssReply; next: number; wait: number };
export type IssIo = { fetch: (url: string, init?: RequestInit) => Promise<Response>; store: Pick<FolkanStore, 'get' | 'put'>; clock?: () => number };

/** A line of elements ends in the sum of its digits, a minus counted as one. */
function whole(l: string, no: string): boolean {
    if (l.length !== 69 || !l.startsWith(`${no} 25544`)) return false;
    let n = 0;
    for (const c of l.slice(0, 68)) n += c === '-' ? 1 : c >= '0' && c <= '9' ? Number(c) : 0;
    return n % 10 === Number(l[68]);
}
/** The station's two lines in a text, or an error. */
export function issLines(text: string): { line1: string; line2: string } {
    const all = text.split('\n').map((l) => l.trim()), i = all.findIndex((l) => l.startsWith('1 25544'));
    const line1 = all[i] ?? '', line2 = all[i + 1] ?? '';
    if (!whole(line1, '1') || !whole(line2, '2')) throw new Error('no elements in the reply');
    return { line1, line2 };
}

export class IssFeed {
    private kept: Kept | null = null;
    private pending: Promise<void> | null = null;
    private readonly io: IssIo;
    private readonly clock: () => number;
    constructor(io: IssIo) { this.io = io; this.clock = io.clock ?? Date.now; }

    private async ask(url: string): Promise<string> {
        const r = await this.io.fetch(url, { signal: AbortSignal.timeout(15_000) });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.text();
    }

    private async refresh(): Promise<void> {
        this.kept ??= await this.io.store.get<Kept>('iss').catch(() => undefined) ?? { reply: { line1: '', line2: '' }, next: 0, wait: ISS_FIRST_WAIT };
        const k = this.kept, now = this.clock();
        if (now < k.next) return;
        const failed: string[] = [];
        // (before the answer: whatever happens to this process meanwhile, the next one waits too)
        k.next = now + k.wait;
        await this.io.store.put('iss', k).catch(() => {});
        try {
            k.reply = { ...issLines(await this.ask(CELESTRAK_URL)), source: 'CelesTrak', at: now };
            k.next = now + ISS_FRESH; k.wait = ISS_FIRST_WAIT;
        } catch (e) {
            failed.push(`CelesTrak: ${(e as Error).message}`);
            // the other one is asked only when what we have is getting old; CelesTrak is given its rest all the same
            const at = 'at' in k.reply ? k.reply.at : -Infinity;
            if (now - at >= ISS_FRESH) try {
                const [t] = JSON.parse(await this.ask(SATNOGS_URL)) as { tle1?: string; tle2?: string }[];
                k.reply = { ...issLines(`${t?.tle1}\n${t?.tle2}`), source: 'SatNOGS', at: now };
            } catch (e2) { failed.push(`SatNOGS: ${(e2 as Error).message}`); }
            k.wait = Math.min(ISS_MAX_WAIT, k.wait * 2);
            console.warn(`iss: ${failed.join('; ')}`);
        }
        await this.io.store.put('iss', k).catch(() => {});
    }

    async reply(): Promise<Response> {
        await (this.pending ??= this.refresh().finally(() => { this.pending = null; }));
        return new Response(JSON.stringify(this.kept!.reply), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
    }
}
