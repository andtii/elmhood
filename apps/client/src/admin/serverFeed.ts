// How the game server is doing, asked for once for the whole admin page: the overview, "Läget nu" and
// the line on a phone all read this. From /api/admin/server (packages/protocol/src/serverKeep.ts).
import { signal } from 'sigx';
import { sampleOf, type Sample, type ServerView } from '@elmhood/protocol';
import { poll, type Poller } from '../net/poll.ts';
import { get, type Got } from './api.ts';
import { joinRows } from './serverText.ts';

export const HOUR = 3_600_000, DAY = 24 * HOUR;
export const STATES: Record<ServerView['state'], [word: string, tag: 'green' | 'yellow' | 'red' | 'blue']> = {
    good: ['Servern mår bra', 'green'], strained: ['Servern är ansträngd', 'yellow'], down: ['Servern är nere', 'red'], starting: ['Servern startar', 'yellow'], asleep: ['Servern sover', 'blue'],
};

export const server = signal({ view: null as ServerView | null, error: '', now: Date.now() });
let rows: Sample[] = [];
/** The minutes of the last day, oldest first (they change when `server.view` does). */
export const serverRows = (): readonly Sample[] => rows;

/** Asks every `every()` ms until stopped; `lost`: signed out meanwhile. */
export function startServerFeed(every: () => number, lost: (r: Got<unknown>) => void): Poller {
    const ask = async () => {
        const r = await get<ServerView>(`/server?since=${rows.at(-1)?.at ?? 0}`);
        if (!r.data) {
            if (r.code === 'sign-in' || r.status === 403) lost(r); else server.error = r.error;
            return;
        }
        rows = joinRows(rows, (r.data.stats?.rows ?? []).map(sampleOf), Date.now() - DAY);
        server.error = '';
        server.now = Date.now();
        server.view = r.data;
    };
    return poll(ask, every);
}
