// The balloon as it is now, and the local player's ride in it: in by the gate, about in the basket, and out where it lands
// (vehicles/deck.ts). When it flies and where it is: flight.ts, from the clock and the forecast.
import type RAPIER from '@dimforge/rapier3d-compat';
import { toSwedish } from '@elmhood/protocol';
import { hour } from '../boat/riding.ts';
import { serverNow } from '../net/clock.ts';
import { clock, renderTime } from '../physics/loop.ts';
import type { PlayerBody } from '../physics/playerBody.ts';
import { forecast, overrides } from '../sky/environment.ts';
import { me } from '../state.ts';
import { DeckRide, type Deck } from '../vehicles/deck.ts';
import type { Turn } from '../vehicles/rider.ts';
import { standAt } from '../world/terrain.ts';
import { badWeather, BEFORE, balloonAt, FIELD, FIRST, flysToday, LAST, newBalloonFrame, nextDay, nextFlight, pretend, way, wayOf, type BalloonFrame } from './flight.ts';
import { atGate, OFF, ON, ROOM, SEATS, SOLID } from './plan.ts';

const asked = new URLSearchParams(globalThis.location?.search ?? '').get('balloon');
if (asked !== null) pretend.min = Number(asked) || 0;

/** How far off it is drawn (m); solid within this; the line about the next flight shows this near its field. */
export const SEEN = 2600;
const REACH = 60, WAIT = 14;
export const KEY = 'ballong';

type Balloon = Deck<BalloonFrame>;
export const balloon: Balloon = { key: KEY, f: newBalloonFrame(), frame: newBalloonFrame(), taken: new Set(), bodies: null };
const ALL = [balloon], NONE: Balloon[] = [];

/** Flights settled: whether each is called off, and what for. Settled as its window begins, and never changed after. */
const settled = new Map<number, string>();
/** What the flight at `at` (ms) is called off for ('': it flies). */
export function calledOff(at: number): string {
    const have = settled.get(at);
    if (have !== undefined) return have;
    // (a ?weather of one's own is no weather for the others)
    const rows = overrides.weather ? [] : forecast()?.timeSeries ?? [], why = badWeather(rows, at);
    if (rows.length && serverNow() > at - BEFORE * 60_000) { if (settled.size > 60) settled.clear(); settled.set(at, why); }
    return why;
}
/** Somebody who says they are aboard has seen it take off: then it flies here too. */
const off = (at: number) => calledOff(at) !== '' && !(at <= serverNow() + BEFORE * 60_000 && at > serverNow() - 1_500_000 && deck.others(KEY) > 0);
export const isOff = off;

export const balloonDrawn = (): BalloonFrame => balloonAt(renderTime() ?? serverNow(), off, balloon.frame);
/** Is any of it to be seen from (x, z)? */
export const byBalloon = (x: number, z: number) => Math.hypot(x - FIELD.x, z - FIELD.z) < SEEN;

const DAYS = ['söndag', 'måndag', 'tisdag', 'onsdag', 'torsdag', 'fredag', 'lördag'], MONTHS = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december'];
/** "lördag 2 januari", in Älmhult. */
export const dayText = (ms: number) => { const d = new Date(toSwedish(ms)); return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`; };
export const HOURS = `kl. ${FIRST / 60}–${LAST / 60}`;

const deck: DeckRide<Balloon> = new DeckRide<Balloon>({
    kind: 'balloon', icon: 'balloon', solid: SOLID, room: ROOM, reach: REACH, side: -1,
    all: () => (balloon.f.x < 1e9 ? ALL : NONE), drawn: () => balloonDrawn(), next: (d) => (d.f.t < 0 ? '' : `Landar ${hour(d.f.at + way(wayOf(d.f.at)).time * 1000)}`),
    gateOpen: (d) => d.f.standing && d.f.fill === 1, on: ON, off: OFF, ground: (_, x, z) => standAt(x, z) ?? FIELD.y, atGate,
    setsOff: (d) => [`Nu lyfter vi! Landar ${hour(d.f.at + way(wayOf(d.f.at)).time * 1000)}`, 6],
});
export const inBasket = () => deck.on;

/** Before the world steps: solid near the player, at this tick's time. */
export function balloonTick(R: typeof RAPIER, world: RAPIER.World, dt: number, px: number, py: number, pz: number) {
    if (!deck.on && !byBalloon(px, pz)) { if (balloon.f.x < 1e9) { deck.drop(ALL); balloon.f.x = balloon.frame.x = 1e9; } return; }
    balloonAt(clock.t, off, balloon.f);
    deck.solid(R, world, dt, px, py, pz);
}
export const dropBalloon = () => deck.drop(ALL);

/** Is the player at the basket, or on its field? (Else the buses have the prompt.) */
export const balloonNear = (b: PlayerBody): boolean => deck.near(b, 6) || (Math.hypot(b.curr.x - FIELD.x, b.curr.z - FIELD.z) < WAIT && Math.abs(b.curr.y - FIELD.y) < 3);

const after = (ms: number) => { const at = nextFlight(ms, off); return Number.isNaN(at) ? 0 : at; };
/** What whoever stands on the field is told. */
export function waitLine(ms: number): string {
    if (pretend.min === null && !flysToday(ms)) return `Nästa flygdag: ${dayText(nextDay(ms))}, ${HOURS}`;
    const f = balloon.f, at = after(ms);
    if (f.off) return `Flyger inte ${hour(f.at)}: ${calledOff(f.at)}`;
    return at - ms < 12 * 3_600_000 ? `Nästa ballong lyfter ${hour(at)}` : `Nästa flygdag: ${dayText(at)}, ${HOURS}`;
}
let look = 0, line = '';
/** One tick of the player's ride. */
export function balloonStep(b: PlayerBody, can: boolean, dt: number, walk: number, turn: Turn): boolean {
    look -= dt;
    return deck.step(b, can, dt, walk, turn, () => {
        if (look <= 0) { look = 0.5; line = waitLine(clock.t); }
        return line;
    }, () => (deck.others(KEY) >= SEATS ? `Fullt! Nästa lyfter ${hour(after(balloon.f.at))}` : ''));
}

/** For the probe. */
export const balloonProbe = () => ({ ride: deck.rider.key, me: { x: me.position.x, y: me.position.y, z: me.position.z }, f: { ...balloon.f }, solid: !!balloon.bodies, field: FIELD, line: waitLine(serverNow()), others: deck.others(KEY) });
