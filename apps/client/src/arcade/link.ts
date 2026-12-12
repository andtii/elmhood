// Playing together at one machine (packages/protocol/src/arcade.ts): the seats as the server tells
// them, who runs the game (the host: the first seat taken), the others' pads as the host hears
// them, and the frames the host sends. A game's seats are the machine's taken seats in order, so
// the host is always the game's seat 0. Pads go at most 20 times a second, and only when they
// change; frames 20 times a second, and only while somebody else sits there.
import type { ArcadeOutMsg } from '../../../../packages/protocol/src/arcade.ts';
import type { ClientMessage } from '@elmhood/protocol';
import { NO_PAD, type Pad } from './games/types.ts';

const KEYS: (keyof Pad)[] = ['left', 'right', 'up', 'down', 'a', 'b'];
const bits = (p: Pad) => KEYS.reduce((n, k, i) => n | (p[k] ? 1 << i : 0), 0);
const unbits = (n: number): Pad => Object.fromEntries(KEYS.map((k, i) => [k, !!(n & (1 << i))])) as Pad;
const or = (a: Pad, b: Pad): Pad => unbits(bits(a) | bits(b));

/** A pad on the wire: what is held, and what went down since the last one sent. */
export const encodePad = (held: Pad, hits: Pad) => `${bits(held)},${bits(hits)}`;
export function decodePad(s: string): { held: Pad; hits: Pad } | null {
    const m = /^(\d{1,2}),(\d{1,2})$/.exec(s);
    return m ? { held: unbits(Number(m[1]) & 63), hits: unbits(Number(m[2]) & 63) } : null;
}

/** How often pads and frames go at most (ms). */
export const EVERY = 50;

export class Link {
    /** the machine's seats (client ids, 0 free), [] until the server answers */
    seats: number[] = [];
    /** why the server wouldn't seat us ('' when it did) */
    refused = '';
    /** a frame from the host (the game's phase and its pack) */
    onFrame: (data: string) => void = () => {};
    /** the seats changed (somebody sat down or got up) */
    onSeats: () => void = () => {};
    private remote = new Map<number, { held: Pad; hits: Pad }>();
    private heldSent = -1;
    private padAt = -Infinity;
    private pending: Pad = { ...NO_PAD };
    private frameAt = -Infinity;

    constructor(
        readonly machine: string,
        private send: (m: ClientMessage) => void,
        private me: () => number,
    ) {}

    sit(seats: number, x: number, z: number) { this.send({ type: 'arcade', action: 'sit', machine: this.machine, seats, x, z }); }
    stand() { this.send({ type: 'arcade', action: 'stand' }); this.seats = []; }

    /** The taken seats in order: the game's seats. */
    get order(): number[] { return this.seats.filter((s) => s !== 0); }
    /** Whether we sit here with somebody else. */
    get together(): boolean { return this.order.length > 1 && this.order.includes(this.me()); }
    /** Whether we run the game: alone, not (yet) seated, or the first seat taken. */
    get host(): boolean { return !this.together || this.order[0] === this.me(); }
    /** Our seat in the game (0 for the host, or when alone). */
    get seat(): number { return Math.max(0, this.order.indexOf(this.me())); }

    onMsg = (m: ArcadeOutMsg) => {
        if (m.machine === '' && !m.data) { this.seats = []; this.onSeats(); return; }
        if (m.machine !== this.machine) return;
        if (m.data && m.from) {
            const from = m.from;
            if (this.host) {
                const p = decodePad(m.data);
                if (!p) return;
                const r = this.remote.get(from);
                this.remote.set(from, { held: p.held, hits: r ? or(r.hits, p.hits) : p.hits });
            } else if (from === this.order[0]) this.onFrame(m.data);
            return;
        }
        if (!m.seats.length) { this.refused = m.data ?? ''; this.seats = []; this.onSeats(); return; }
        this.refused = '';
        this.seats = m.seats.slice();
        for (const id of [...this.remote.keys()]) if (!this.seats.includes(id)) this.remote.delete(id);
        this.onSeats();
    };

    /** For the host: each game seat's pad and what went down (null: nobody there, the machine
     *  plays it), ours given; the others' presses are taken. */
    pads(held: Pad, hit: Pad, n: number): { pads: (Pad | null)[]; hits: (Pad | null)[] } {
        const pads: (Pad | null)[] = [held], hits: (Pad | null)[] = [hit];
        const others = this.together ? this.order.slice(1) : [];
        for (let i = 1; i < n; i++) {
            const r = others[i - 1] !== undefined ? this.remote.get(others[i - 1]!) ?? { held: { ...NO_PAD }, hits: { ...NO_PAD } } : null;
            pads.push(r ? r.held : null);
            hits.push(r ? r.hits : null);
            if (r) r.hits = { ...NO_PAD };
        }
        return { pads, hits };
    }

    /** For the others: what we hold now and what went down this step; sent when it changes. */
    pad(held: Pad, hit: Pad, now: number) {
        this.pending = or(this.pending, hit);
        if (now - this.padAt < EVERY) return;
        if (bits(held) === this.heldSent && !bits(this.pending)) return;
        this.send({ type: 'arcade', action: 'pad', data: encodePad(held, this.pending) });
        this.heldSent = bits(held); this.padAt = now; this.pending = { ...NO_PAD };
    }

    /** For the host: a frame, when it is time and somebody else sits here (`make` packs it then). */
    frame(make: () => string, now: number) {
        if (!this.together || !this.host || now - this.frameAt < EVERY) return;
        this.frameAt = now;
        this.send({ type: 'arcade', action: 'frame', data: make() });
    }
}
