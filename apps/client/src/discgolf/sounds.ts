// How a round of disc golf sounds: the bag, the pull, the throw, the disc in the air, what it hits
// and the chains, each from where it is, so you hear the others' throws too. The clips were made once
// with ElevenLabs (clips/, about 270 kB together, fetched when first heard); the pull is made here.
// All of it goes through the town's bus (ambience/bus.ts): the menu's "Omgivning" sets its volume and
// it ducks under voices.
import { FolkOut } from '../folksound/out.ts';
import { me } from '../state.ts';
import type { Disc, FlightEvent } from './flight.ts';

const files = import.meta.glob<string>('./clips/*.mp3', { query: '?url&no-inline', import: 'default', eager: true });
const clips = new Map(Object.entries(files).map(([p, url]) => [p.replace(/^.*\/|\.mp3$/g, ''), url]));

/** How loud each clip is by itself (they all peak at the same level). */
const LEVEL = { bag: 0.14, throw: 0.26, flight: 0.05, chains: 0.5, basket: 0.4, trunk: 0.4, branches: 0.36, landing: 0.16, water: 0.36, turn: 0.2, done: 0.22 } as const;
type Clip = keyof typeof LEVEL;

/** A sound is half as loud this far off (m): my own disc's carries, for I follow it with my eyes. */
const HALF_MINE = 45, HALF_THEIRS = 18;
/** No two clips of the chains closer than this (ms). */
const CHAINS_EVERY = 260;

let out: FolkOut | null = null;
const speaker = () => (out ??= new FolkOut());

/** How loud and from which side something at (x, z) is heard. */
function heard(x: number, z: number, mine: boolean) {
    const dx = x - me.position.x, dz = z - me.position.z, d = Math.hypot(dx, dz), half = mine ? HALF_MINE : HALF_THEIRS;
    // to the right of where I look: (cos yaw, −sin yaw)
    const side = d > 0.5 ? (dx * Math.cos(me.yaw) - dz * Math.sin(me.yaw)) / d : 0;
    return { gain: half / (half + d), pan: side * 0.7 * Math.min(1, d / 4), d };
}

function at(clip: Clip, x: number, z: number, mine: boolean, loud = 1, rate = 1) {
    const url = clips.get(clip), h = heard(x, z, mine);
    if (url) void speaker().play(url, LEVEL[clip] * Math.min(1, loud) * h.gain, h.pan, h.d * (mine ? 0.4 : 1), 0, rate);
}

const flat = (clip: Clip, loud = 1, rate = 1) => { const url = clips.get(clip); if (url) void speaker().play(url, LEVEL[clip] * loud, 0, 0, 0, rate); };

/** A short tick: `f` Hz, `gain` loud. */
function tick(f: number, gain: number, long: number) {
    const { ac, bus } = speaker();
    if (ac.state !== 'running') return;
    const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = 'triangle';
    o.frequency.value = f;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(1e-4, t + long);
    o.connect(g).connect(bus.outdoors);
    o.start(t);
    o.stop(t + long + 0.02);
}

const WHAT: Record<FlightEvent, Clip> = { trunk: 'trunk', branches: 'branches', ground: 'landing', skip: 'landing', water: 'water', basket: 'basket' };
let step = 0, green = false, lastChains = -1e9, flying = false;

export const golfSounds = {
    bag() { flat('bag'); },
    /** Another disc in the hand. */
    pick() { flat('bag', 0.6, 1.25); },
    turn() { flat('turn'); },
    done() { flat('done'); },
    /** The disc is pulled back to `power`: a tick every 8 %, higher the harder, and a click where the green begins. */
    pull(power: number, greenFrom: number) {
        const s = Math.floor(power / 0.08), g = power >= greenFrom && power <= 1;
        if (g && !green) tick(1500, 0.05, 0.09);
        else if (s !== step) tick(260 + 420 * power, 0.018, 0.035);
        step = s; green = g;
    },
    /** `power` 0..1: softer and lower for a soft throw. */
    throw(x: number, z: number, power: number, mine: boolean) { at('throw', x, z, mine, 0.45 + 0.55 * power, 0.88 + 0.2 * power); },
    /** Once a tick for a disc somebody flies: what it met in it (flight.ts `event`), and the chains. */
    disc(d: Disc, struck: number, mine: boolean) {
        if (d.event) at(WHAT[d.event], d.x, d.z, mine, 0.35 + d.hard / 16, d.event === 'skip' ? 1.2 : 1);
        const now = performance.now();
        if (struck > 0.12 && now - lastChains > CHAINS_EVERY) { lastChains = now; at('chains', d.x, d.z, mine, 0.3 + struck * 0.7, 0.95 + Math.min(0.1, struck * 0.05)); }
    },
    /** Once a frame: the disc in the air (null: none) whirrs past, the faster the louder. */
    flight(d: Disc | null, mine: boolean) {
        const on = !!d && d.phase === 'air', url = clips.get('flight');
        if (on && url) {
            const h = heard(d.x, d.z, mine), v = Math.hypot(d.vx, d.vy, d.vz);
            speaker().loop('discgolf', url, LEVEL.flight * Math.min(1.4, v / 14) * h.gain, h.pan, 3000 + v * 350);
        }
        if (on || flying) speaker().sweep();
        flying = on;
    },
    dispose() { out?.dispose(); out = null; flying = false; },
};
