// The planes overhead: polled from our own game server (GET /planes, see
// packages/protocol/src/planes.ts) every POLL_MS while the page is visible. The server makes one
// adsb.lol request per refresh for every player together, so the browser never calls it.
import { PLANES_PATH, type Plane } from '@elmhood/protocol';
import { SERVER_URL } from '../config.ts';
import { serverNow } from '../trains/timetable.ts';

const POLL_MS = 10000;
const url = SERVER_URL.replace(/^ws/, 'http').replace(/\/ws$/, PLANES_PATH);

export const planeSky = { planes: [] as Plane[], source: 'none', note: '', version: 0 };
export { serverNow };

let timer = 0, users = 0;
async function poll() {
    timer = 0;
    if (document.visibilityState === 'visible') {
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
    if (users > 0) timer = window.setTimeout(poll, POLL_MS);
}

/** Start polling while something draws planes; returns a function that stops it. */
export function watchPlanes(): () => void {
    users++;
    if (users === 1 && !timer) void poll();
    return () => { users--; if (users === 0 && timer) { clearTimeout(timer); timer = 0; } };
}
