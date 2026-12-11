// The planes overhead: polled from our own game server (GET /planes, see
// packages/protocol/src/planes.ts) every POLL_MS while the page is visible. The server makes one
// adsb.lol request per refresh for every player together, so the browser never calls it.
import { PLANES_PATH, type Plane } from '@elmhood/protocol';
import { serverNow } from '../net/clock.ts';
import { gameUrl, poll, type Poller } from '../net/poll.ts';

const POLL_MS = 10000;
const url = gameUrl(PLANES_PATH);

export const planeSky = { planes: [] as Plane[], source: 'none', note: '', version: 0 };
export { serverNow };

async function askPlanes() {
    try {
        const r = await fetch(url, { cache: 'no-store' });
        if (r.ok) {
            const s = await r.json();
            planeSky.planes = s.planes ?? [];
            planeSky.source = s.source ?? 'none';
            planeSky.note = s.note ?? '';
            planeSky.version++;
        }
    } catch { /* no server (offline play): no planes */ }
}

let poller: Poller | null = null, users = 0;
/** Start polling while something draws planes; returns a function that stops it. */
export function watchPlanes(): () => void {
    users++;
    poller ??= poll(askPlanes, POLL_MS);
    return () => { if (--users === 0) { poller?.stop(); poller = null; } };
}
