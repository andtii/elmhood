// The shared train timetable: polled from the game server (GET /trains, see
// packages/protocol/src/trains.ts) every 30 s. Its `now` syncs our clock to the server's, so all
// players see the same train at the same place. Without a server the same made-up sample pattern
// the server would serve is generated locally (labelled "sample (offline)").
//
// Dev: ?train=kind,track,dir,inSeconds[,dwellSeconds] adds a test train arriving that many
// seconds after the page loads (track "-" = passing at that time), e.g.
//   ?train=oresund,1,S,20   ?train=freight,-,N,15   ?train=sj,2,N,-30,300;pagatag,3,N,40
import { signal } from 'sigx';
import { TRAINS_PATH, sampleTrains, type TrainBoard, type TrainCall, type TrainKind } from '@elmhood/protocol';
import { SERVER_URL } from '../config.ts';

export const timetable = signal({
    source: 'sample' as string,
    note: '',
    online: false,
    updated: 0,
    version: 0,
    trains: [] as TrainCall[],
});

let offset = 0;                 // server clock - local clock (ms)
/** The shared (server) clock, epoch ms. */
export const serverNow = () => Date.now() + offset;

const url = SERVER_URL.replace(/^ws/, 'http').replace(/\/ws$/, TRAINS_PATH);
const loadedAt = Date.now();
const devTrains = parseDev(new URLSearchParams(location.search).get('train'));

function parseDev(q: string | null): TrainCall[] {
    if (!q) return [];
    return q.split(';').map((part, i) => {
        const [kind = 'oresund', track = '1', dir = 'S', inS = '20', dwellS = '60'] = part.split(',');
        const t = loadedAt + Number(inS) * 1000;
        const c: TrainCall = { id: `dev${i}`, ident: `T${i + 1}`, kind: kind as TrainKind, product: `test ${kind}`, operator: 'dev', from: 'test', to: 'test', dir, track: track === '-' ? '' : track };
        if (track === '-') { c.pass = true; c.arr = t; c.dep = t; } else { c.arr = t; c.dep = t + Number(dwellS) * 1000; }
        if (kind === 'freight') c.cars = 18;
        if (kind === 'oresund') c.cars = 6;
        return c;
    });
}

function apply(source: string, note: string, trains: TrainCall[], online: boolean, updated: number) {
    timetable.source = source;
    timetable.note = note;
    timetable.online = online;
    timetable.updated = updated;
    timetable.trains = [...trains, ...devTrains];
    timetable.version++;
}

async function poll() {
    try {
        const t0 = Date.now();
        const r = await fetch(url, { cache: 'no-store' });
        if (!r.ok) throw new Error(`${r.status}`);
        const b = (await r.json()) as TrainBoard;
        const t1 = Date.now();
        offset = b.now + (t1 - t0) / 2 - t1;
        // only replace when something changed (keeps plans and the board stable)
        const sig = JSON.stringify(b.trains);
        if (sig !== lastSig || timetable.source !== b.source || !timetable.online) {
            lastSig = sig;
            apply(b.source, b.note, b.trains, true, b.updated);
        }
    } catch {
        offset = 0;
        const now = Date.now();
        if (timetable.online || !timetable.version || now - timetable.updated > 10 * 60000) {
            lastSig = '';
            apply('sample', 'game server not reachable: sample timetable generated locally', sampleTrains(now), false, now);
        }
    }
}
let lastSig = '';
let started = false;

export function startTimetable() {
    if (started) return;
    started = true;
    void poll();
    setInterval(poll, 30000);
}
