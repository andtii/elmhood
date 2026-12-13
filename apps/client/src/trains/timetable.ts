// The shared train timetable: polled from the game server (GET /trains, see
// packages/protocol/src/trains.ts) every 30 s while the page is visible. Its `now` syncs our clock to the server's, so all
// players see the same train at the same place. Without a server the same made-up sample pattern
// the server would serve is generated locally (labelled "sample (offline)").
//
// Dev: ?train=kind,track,dir,inSeconds[,dwellSeconds] adds a test train arriving that many
// seconds after the page loads (track "-" = passing at that time), e.g.
//   ?train=oresund,1,S,20   ?train=freight,-,N,15   ?train=sj,2,N,-30,300;pagatag,3,N,40
// (SJ's trains with a loco: intercity, night)
import { signal } from 'sigx';
import { TRAINS_PATH, sampleTrains, sampleOthers, type StationBoard, type TrainBoard, type TrainCall, type TrainKind, type TrainNear } from '@elmhood/protocol';
import { serverNow, syncClock } from '../net/clock.ts';
import { gameUrl, poll } from '../net/poll.ts';

// (what reads the shared clock mostly imports it from here)
export { serverNow };

export const timetable = signal({
    source: 'sample' as string,
    note: '',
    online: false,
    updated: 0,
    version: 0,
    trains: [] as TrainCall[],
    /** the line's other stations (Diö, Killeberg, Osby): their calls, as `trains` is Älmhult's */
    others: [] as StationBoard[],
});

const url = gameUrl(TRAINS_PATH);
const loadedAt = Date.now();
const devTrains = parseDev(new URLSearchParams(location.search).get('train'));

function parseDev(q: string | null): TrainCall[] {
    if (!q) return [];
    return q.split(';').map((part, i) => {
        const [kind = 'oresund', track = '1', dir = 'S', inS = '20', dwellS = '60'] = part.split(',');
        const t = loadedAt + Number(inS) * 1000;
        const c: TrainCall = { id: `dev${i}`, ident: `T${i + 1}`, kind: (kind === 'intercity' || kind === 'night' || kind === 'snalltaget' ? 'sj' : kind) as TrainKind, product: `test ${kind}`, operator: 'dev', from: 'test', to: 'test', dir, track: track === '-' ? '' : track };
        if (track === '-') { c.pass = true; c.arr = t; c.dep = t; } else { c.arr = t; c.dep = t + Number(dwellS) * 1000; }
        if (kind === 'freight') c.cars = 18;
        if (kind === 'oresund') c.cars = 6;
        return c;
    });
}

function apply(source: string, note: string, trains: TrainCall[], online: boolean, updated: number, others: StationBoard[] = []) {
    timetable.others = others;
    timetable.source = source;
    timetable.note = note;
    timetable.online = online;
    timetable.updated = updated;
    timetable.trains = [...trains, ...devTrains];
    timetable.version++;
}

export async function askTrains() {
    try {
        const t0 = Date.now();
        const r = await fetch(url, { cache: 'no-store' });
        if (!r.ok) throw new Error(`${r.status}`);
        const b = (await r.json()) as TrainBoard;
        syncClock(b.now, t0, Date.now());
        trainsSeen.list = b.near ?? [];
        // only replace when something changed (keeps plans and the board stable)
        const sig = JSON.stringify(b.trains) + JSON.stringify(b.others ?? []);
        if (sig !== lastSig || timetable.source !== b.source || !timetable.online) {
            lastSig = sig;
            apply(b.source, b.note, b.trains, true, b.updated, b.others ?? []);
        }
    } catch {
        // (the clock goes on as it was: net/clock.ts)
        const now = serverNow();
        trainsSeen.list = [];
        if (timetable.online || !timetable.version || now - timetable.updated > 10 * 60000) {
            lastSig = '';
            const local = sampleTrains(now);
            apply('sample', 'game server not reachable: sample timetable generated locally', local, false, now, sampleOthers(local));
        }
    }
}
/** Where the trains near town were last seen by their GPS; read by the map in the waiting hall, each time it is drawn. */
export const trainsSeen = { list: [] as TrainNear[] };
let lastSig = '';
let started = false;

export function startTimetable() {
    if (started) return;
    started = true;
    poll(askTrains, 30000);
}
