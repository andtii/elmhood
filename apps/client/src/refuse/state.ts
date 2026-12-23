// The refuse truck of the town the player is at (docs/design/refuse-truck.md): one on weekdays from seven until it is done, along the
// streets whose bins are out that day. It is a bus to all that says where it is: a timetable of one trip (town/refuse/<town>-<day>.json)
// and the shared clock, so everybody sees it in the same place and nothing is sent. The file is fetched only at a town that has one,
// on that day, once the player stands.
//
// Dev, in any build: ?refuse=9.5 has it always half past nine on a weekday; ?refuse=off leaves it out.
import { BusWaits, runsAt, serviceBase, tailFirst, type Live, type Prepared, type Run } from '@elmhood/buses';
import { TRUCK, refuseDay, swedishDay, type Closing, type RefuseWay } from '@elmhood/protocol';
import region from '../../../../town/region.json';
import { frameAt, type BusFrame, type BusRun } from '../buses/frame.ts';
import { CROSSINGS, closings } from '../crossings/store.ts';
import { timed } from '../meter/timing.ts';
import { serverNow } from '../net/clock.ts';
import { LEAVE, areaKey, boxDistance, nearTown, type TownBox } from '../world/stream/towns.ts';
import { planOf, turnsOf, type Ask } from './plan.ts';

const files = import.meta.glob<{ default: unknown }>('../../../../town/refuse/*.json');
const towns = region.towns as TownBox[], HOME = 'Älmhult', home = towns.find((t) => t.name === HOME)!;
const keys = new Set(Object.keys(files).map((f) => f.replace(/^.*\/(.*)-\d\.json$/, '$1')));

const q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('refuse');
export const REFUSE_OFF = q === 'off';
const hour = q && !REFUSE_OFF && Number.isFinite(Number(q)) ? Number(q) : null;
let by: number | null = null;
/** How far the truck's clock is ahead of the shared one (ms): 0 but under ?refuse=H. */
export function refuseOffset(): number {
    if (hour === null) return 0;
    if (by === null) {
        // the next weekday, today with it, at that hour, and on from there
        const now = serverNow(), at = (k: number) => serviceBase(swedishDay(now + k * 86_400_000)) + hour * 3_600_000;
        const k = [0, 1, 2, 3, 4, 5, 6].find((d) => refuseDay(at(d)) >= 0);
        by = k === undefined ? 0 : at(k) - now;
    }
    return by;
}

/** Closed level crossings, as for the buses (a clock of its own meets none). */
const NONE: readonly Closing[] = [];
const live: Live = { delay: new Map(), canceled: new Set(), waits: new BusWaits(CROSSINGS, (t) => (hour === null ? closings(t) : NONE)) };

let plan: Prepared | null = null, of = '', at = '', failed = 0, next = 0;

/** Which truck the player at (x, z) sees, looked at once a second: its way is on the way, or gone when there is none. */
export function followTruck(x: number, z: number) {
    const real = performance.now();
    if (REFUSE_OFF || real < next) return;
    next = real + 1000;
    const t = serverNow() + refuseOffset(), day = refuseDay(t, KEPT);
    at = nearTown(towns, (k) => k !== areaKey(HOME) && keys.has(k), x, z, at);
    const town = at || (boxDistance(home, x, z) < LEAVE ? areaKey(HOME) : '');
    const name = day >= 0 && town ? `${town}-${day}` : '', date = swedishDay(t), want = files[`../../../../town/refuse/${name}.json`] ? `${name} ${date}` : '';
    if (want === of) return;
    if (failed > real) return;
    of = want; plan = null;
    if (!want) return;
    void files[`../../../../town/refuse/${name}.json`]!().then(
        async (m) => { const p = await made({ way: m.default as RefuseWay, town, date }); if (of === want) { turns = turnsOf(p, m.default as RefuseWay); plan = p; } },
        () => { if (of === want) of = ''; failed = performance.now() + 30_000; });
}

/** That day made ready, in a worker; on the spot where there is none. */
function made(ask: Ask): Promise<Prepared> {
    const here = () => timed('sopbilen', () => planOf(ask));
    return new Promise((done) => {
        try {
            const w = new Worker(new URL('./plan.worker.ts', import.meta.url), { type: 'module', name: 'sopbilen' });
            w.onmessage = (e: MessageEvent<Prepared>) => { w.terminate(); done(e.data); };
            w.onerror = () => { w.terminate(); done(here()); };
            w.postMessage(ask);
        } catch { done(here()); }
    });
}

/** The emptied bins stand as it left them until they go home (places/routine.ts, at six in the evening the last): until then its day is kept (minutes after midnight). */
const KEPT = 18 * 60 + 10;
let turns = new Map<string, number>();
/** Where the truck is in its plan's time at `t` (ms, the shared clock), or null: none today. */
export function truckTime(t: number): number | null {
    if (!plan) return null;
    const now = t + refuseOffset(), r = runsAt(plan, now, live, runs)[0];
    return r ? r.tau : (now - serviceBase(swedishDay(now))) / 1000;
}
/** How far into its turn home `id` is at `tau` (truckTime; s, below 0 before it), or null: the truck doesn't come there today. */
export function turnOf(id: string, tau: number): number | null { const at = turns.get(id); return at === undefined ? null : tau - at; }

const runs: Run[] = [];
const run: BusRun = { trip: 0, base: 0, shown: 0, back: 0, side: 0, len: TRUCK, waits: [] };

/** Where it is at `t` (ms, the shared clock), into `out`; false: it isn't on the road, or no ground is loaded there. */
export function truckAt(t: number, out: BusFrame): boolean {
    if (!plan) return false;
    const now = t + refuseOffset(), r = runsAt(plan, now, live, runs)[0];
    if (!r) return false;
    run.trip = r.trip; run.base = r.base; run.waits = r.waits;
    return frameAt(plan, run, now, out);
}
/** Is it driving tail first where `f` has it? */
export const backs = (f: BusFrame): boolean => plan !== null && tailFirst(plan.lines[0]!, f.s, TRUCK);
