// The shared train timetable: polled from the game server (GET /trains, see
// packages/protocol/src/trains.ts) every 30 s while the page is visible. Its `now` syncs our clock to the server's, so all
// players see the same train at the same place. Without a server the same made-up sample pattern
// the server would serve is generated locally (labelled "sample (offline)").
//
// Dev: ?train=kind,track,dir,inSeconds[,dwellSeconds] adds a test train arriving that many
// seconds after the page loads (track "-" = passing at that time), e.g.
//   ?train=oresund,1,S,20   ?train=coil,-,N,15   ?train=coil,branch,S,15   ?train=sj,2,N,-30,300;pagatag,3,N,40
// (SJ's trains with a loco: intercity, night; freight trains, which always pass: coil, box, timber)
import { signal } from 'sigx';
import { BRANCH, branchRun, TRAINS_PATH, sampleTrains, sampleOthers, busyAt, settleFreight, yieldFreight, FREIGHT_LEAD, settleBranch, yieldBranch, BRANCH_LEAD, type FreightRun, type StationBoard, type TrainBoard, type TrainCall, type TrainKind, type TrainNear } from '@elmhood/protocol';
import { serverNow, syncClock } from '../net/clock.ts';
import { gameUrl, poll } from '../net/poll.ts';

// (what reads the shared clock mostly imports it from here)
export { serverNow };

export const timetable = signal({
    /** 'live', 'sample', or 'loading': no word yet, from the server or from Trafikverket to it */
    source: 'loading' as string,
    note: '',
    online: false,
    updated: 0,
    version: 0,
    trains: [] as TrainCall[],
    /** the line's other stations (Diö): their calls, as `trains` is Älmhult's */
    others: [] as StationBoard[],
    /** the freight trains, the main line's and the branch's: made up, and in no list of trains (the boards, the announcements and the rides never see them) */
    freight: [] as FreightRun[],
});

const url = gameUrl(TRAINS_PATH);
const loadedAt = Date.now();
const dev = new URLSearchParams(location.search).get('train');
const LOADS = ['coil', 'box', 'timber'], isFreight = (part: string) => LOADS.includes(part.split(',')[0]!);
const devTrains = parseDev(dev?.split(';').filter((p) => !isFreight(p)).join(';') ?? null);
const devFreight: FreightRun[] = (dev?.split(';') ?? []).filter(isFreight).map((p, i) => {
    const [load = 'box', track, dir = 'S', inS = '20'] = p.split(',');
    const id = `devgods${i}`, at = loadedAt + Number(inS) * 1000;
    return track === BRANCH ? branchRun(id, dir, at, load, 18) : { id, dir, at, load, wagons: 18 };
});

/** Adds a test train (as `?train=`), its time from now: the browser check's. */
export function addTrain(q: string) {
    const more = parseDev(q, Date.now(), devTrains.length);
    devTrains.push(...more);
    timetable.trains = [...timetable.trains, ...more];
    timetable.version++;
}

function parseDev(q: string | null, from = loadedAt, first = 0): TrainCall[] {
    if (!q) return [];
    return q.split(';').map((part, i) => {
        const [kind = 'oresund', track = '1', dir = 'S', inS = '20', dwellS = '60'] = part.split(',');
        const t = from + Number(inS) * 1000;
        const c: TrainCall = { id: `dev${first + i}`, ident: `T${first + i + 1}`, kind: (kind === 'intercity' || kind === 'night' || kind === 'snalltaget' ? 'sj' : kind) as TrainKind, product: `test ${kind}`, operator: 'dev', from: 'test', to: 'test', dir, track: track === '-' ? '' : track };
        if (track === '-') { c.pass = true; c.arr = t; c.dep = t; } else { c.arr = t; c.dep = t + Number(dwellS) * 1000; }
        if (kind === 'oresund') c.cars = 6;
        return c;
    });
}

function apply(source: string, note: string, trains: TrainCall[], online: boolean, updated: number, others: StationBoard[] = [], freight: FreightRun[] = []) {
    timetable.freight = [...freight, ...devFreight];
    timetable.others = others;
    timetable.source = source;
    timetable.note = note;
    timetable.online = online;
    timetable.updated = updated;
    timetable.trains = [...trains, ...devTrains];
    timetable.version++;
}

/** Ask again after this long (ms) while the server has no trains yet, or after it didn't answer. */
const SOON = 2000, AGAIN = 5000;
/** The trains we were told of go on this long (ms) without an answer: their times are known hours ahead. */
const KEEP = 10 * 60000;
/** Word of the trains older than this (ms) doesn't tell which have gone. */
const STALE = 4 * 60000;
/** Have the trains that are gone been told of? (due.ts) */
export const reported = () => timetable.source === 'live' && serverNow() - timetable.updated < STALE;

/** Returns when to ask again if sooner than usual (net/poll.ts). */
export async function askTrains(): Promise<number | void> {
    try {
        const t0 = Date.now();
        const r = await fetch(url, { cache: 'no-store' });
        // the answer is here: reading it (a big board, a busy page) mustn't count as the trip (#838)
        const answered = Date.now();
        if (!r.ok) throw new Error(`${r.status}`);
        const b = (await r.json()) as TrainBoard;
        syncClock(b.now, t0, answered);
        trainsSeen.list = b.near ?? [];
        // only replace when something changed (keeps plans and the board stable)
        // a server that has just started and knows no trains yet takes none away either
        if (b.source === 'loading' && timetable.source === 'live' && b.now - timetable.updated < KEEP) return SOON;
        const sig = JSON.stringify(b.trains) + JSON.stringify(b.others ?? []) + JSON.stringify(b.freight ?? []) + JSON.stringify(b.branch ?? []);
        if (sig !== lastSig || timetable.source !== b.source || !timetable.online) {
            lastSig = sig;
            apply(b.source, b.note, b.trains, true, b.updated, b.others ?? [], [...(b.freight ?? []), ...(b.branch ?? [])]);
        } else if (timetable.updated !== b.updated) timetable.updated = b.updated;
        // the server has just woken and asks Trafikverket itself: its answer is there in a moment
        if (b.source === 'loading') return SOON;
    } catch {
        // (the clock goes on as it was: net/clock.ts)
        const now = serverNow();
        trainsSeen.list = [];
        timetable.online = false;
        // an answer missed is no reason to take the trains away from under those who ride them
        if (timetable.source === 'loading' || now - timetable.updated > KEEP) {
            lastSig = '';
            const local = sampleTrains(now);
            const busy = busyAt(local), had = timetable.freight.filter((r) => !devFreight.includes(r)), before = (lead: number) => (timetable.version ? timetable.updated + lead : 0);
            const main = settleFreight(yieldFreight(had.filter((r) => !r.branch), busy, now), busy, before(FREIGHT_LEAD), now);
            const branch = settleBranch(yieldBranch(had.filter((r) => r.branch), busy, now), busy, main, before(BRANCH_LEAD), now);
            apply('sample', 'game server not reachable: sample timetable generated locally', local, false, now, sampleOthers(local), [...main, ...branch]);
        }
        return AGAIN;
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
