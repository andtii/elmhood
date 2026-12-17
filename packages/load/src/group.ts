// Some of a load test's players with their connections, in one object (docs/design/load-test.md).
// Sockets and clock are passed in: a Durable Object, the dev server and `pnpm load` run the same.
import { PROTOCOL_VERSION, TICK_HZ, type ClientMessage } from '../../protocol/src/messages.ts';
import { SINCE } from '../../protocol/src/loadSteps.ts';
import { Spread, type Part } from './figures.ts';
import { Follow, Tail, tenth, Trips } from './steps.ts';
import { StateSends } from '../../protocol/src/stateSend.ts';
import { TestPlayer, type Around, type Ways } from './player.ts';

/** A connection to the game. */
export type Link = { send(text: string): void; close(): void };
export type Opened = { text(t: string): void; over(): void };
export type GroupIo = {
    /** Connects to the game; throws when it can't. */
    open(to: Opened): Promise<Link>;
    /** The join token of test player `i`. */
    token(i: number): Promise<string>;
    /** ms */
    now(): number;
};

const TICK = 1000 / TICK_HZ;
/** The players send at their own moments: a fifth of them at a time. */
export const PHASES = 5;
/** How often `tick` is due (ms). */
export const TICK_EVERY = TICK / PHASES;
/** Without a word from whoever leads the test for this long (ms), the group stops by itself. */
export const ALONE = 20_000;

type StateMsg = Extract<ClientMessage, { type: 'state' }>;
type Seat = { i: number; p: TestPlayer; link: Link | null; /** when it is to come (ms) */ due: number; coming: boolean; welcome: boolean; last: number; /** the smallest arrival less the server's time */ least: number; follow: Follow; trips: Trips; /** when it tells its state, as a page does */ sends: StateSends };

const SNAPSHOT = '{"type":"snapshot","t":', STEPS_AT = ',"steps":', ECHO_AT = ',"echo":';

export class Group {
    private io: GroupIo;
    private seats: Seat[];
    private phase = 0;
    private next: number;
    private heard: number;
    private c = { lost: 0, inSize: 0, outSize: 0, snapshots: 0, errors: 0, error: '' };
    private late = new Spread();
    private own = new Spread();
    private tail = new Tail();
    private round = new Spread();
    private quickest = -1;
    over = false;

    /** Players `first`.. of `all`, who come one after the other over `arrive` s. */
    constructor(io: GroupIo, ways: Ways, around: Around, o: { seed: string; first: number; count: number; all: number; arrive: number }) {
        this.io = io;
        const now = io.now();
        this.next = now;
        this.heard = now;
        this.seats = Array.from({ length: o.count }, (_, k) => {
            const i = o.first + k;
            return { i, p: new TestPlayer(`${o.seed} ${i}`, ways, around, i), link: null, due: now + o.arrive * 1000 * i / o.all, coming: false, welcome: false, last: now, least: Infinity, follow: new Follow(), trips: new Trips(), sends: new StateSends() };
        });
    }

    /** Goes on by itself until it is over. */
    run() {
        const on = () => {
            this.tick();
            if (!this.over) setTimeout(on, Math.max(0, this.next - this.io.now()));
        };
        on();
    }

    /** One step, due at `next`. */
    tick() {
        if (this.over) return;
        const now = this.io.now();
        if (now - this.heard > ALONE) { this.stop(); return; }
        this.own.add(Math.max(0, now - this.next));
        // a timer that comes late doesn't catch up: a page's doesn't either
        this.next = Math.max(this.next, now) + TICK_EVERY;
        this.phase = (this.phase + 1) % PHASES;
        for (let k = this.phase; k < this.seats.length; k += PHASES) {
            const s = this.seats[k]!;
            if (!s.link) { if (!s.coming && now >= s.due) void this.come(s); continue; }
            if (!s.welcome) continue;
            const dt = Math.min(0.5, (now - s.last) / 1000);
            s.last = now;
            const step = s.p.step(dt);
            let held: StateMsg | null = null;
            for (const m of step.send) {
                if (m.type === 'state' && !s.sends.due(m.state, now)) { held = m; continue; }
                if (m.type !== 'state' && held && s.sends.behind(held.state)) this.tell(s, held, now);
                held = null;
                if (m.type === 'state') this.tell(s, m, now);
                else {
                    if (m.type === 'teleport') s.sends.sent(m.state, now);
                    this.say(s, JSON.stringify(m));
                }
            }
            if (step.away !== undefined) {
                // leaves as somebody who closes the page
                const l = s.link;
                s.link = null;
                s.due = now + step.away * 1000;
                s.p.again();
                l.close();
            }
        }
    }

    private tell(s: Seat, m: StateMsg, now: number) {
        s.sends.sent(m.state, now);
        this.say(s, JSON.stringify({ ...m, sent: this.io.now() }));
    }

    private say(s: Seat, text: string) {
        if (!s.link) return;
        this.c.outSize += text.length;
        try { s.link.send(text); } catch { this.gone(s); }
    }

    private async come(s: Seat) {
        s.coming = true;
        s.welcome = false;
        s.least = Infinity;
        s.follow = new Follow();
        s.trips = new Trips();
        s.sends.clear();
        // what a connection says after its seat has given it up is nobody's
        let mine = true;
        try {
            const link = await this.io.open({
                text: (t) => { if (mine) this.hear(s, t); },
                over: () => { if (mine && s.link === link) { mine = false; this.gone(s); } },
            });
            if (this.over) { mine = false; link.close(); return; }
            s.link = link;
            const token = await this.io.token(s.i);
            this.say(s, JSON.stringify({ type: 'hello', version: PROTOCOL_VERSION, token }));
        } catch {
            mine = false;
            this.gone(s);
        } finally {
            s.coming = false;
        }
    }

    /** The connection is lost: the player doesn't come back, or the test would wake a server that has gone. */
    private gone(s: Seat) {
        const l = s.link;
        s.link = null;
        s.due = Infinity;
        if (this.over) return;
        this.c.lost++;
        try { l?.close(); } catch { /* closed already */ }
    }

    private hear(s: Seat, t: string) {
        this.c.inSize += t.length;
        if (t.startsWith(SNAPSHOT)) {
            this.c.snapshots++;
            const now = this.io.now(), made = parseFloat(t.slice(SNAPSHOT.length, SNAPSHOT.length + 24)), at = t.lastIndexOf(STEPS_AT);
            if (at > 0) {
                const steps = JSON.parse(t.slice(at + STEPS_AT.length, -1)) as number[];
                const echo = t.lastIndexOf(ECHO_AT, at);
                let trip: number | null = null;
                if (echo > 0) {
                    const ms = trip = s.trips.hear(made + steps[SINCE]!, JSON.parse(t.slice(echo + ECHO_AT.length, at)) as number[], now);
                    this.round.add(ms);
                    this.quickest = this.quickest < 0 ? tenth(ms) : Math.min(this.quickest, tenth(ms));
                }
                for (const one of s.follow.hear(made, steps, now, trip)) { this.late.add(one.late); this.tail.add(one.late, one.steps); }
                return;
            }
            // (a server that says nothing of its steps: later than the quickest)
            const was = now - made;
            if (was < s.least) s.least = was;
            this.late.add(was - s.least);
        } else if (t.startsWith('{"type":"welcome"')) {
            s.welcome = true;
            s.last = this.io.now();
        } else if (t.startsWith('{"type":"error"')) {
            this.c.errors++;
            this.c.error = t.slice(0, 200);
        }
    }

    /** What has been measured since the last time; whoever leads the test asks, and so is there. */
    beat(): Part {
        this.heard = this.io.now();
        const ways = this.seats.map((s) => s.trips.beat()).filter((x) => x !== null);
        const part: Part = { here: this.seats.filter((s) => s.link && s.welcome).length, wanted: this.seats.filter((s) => s.due <= this.heard || s.link || s.due === Infinity).length, ...this.c, late: this.late.n, own: this.own.n, steps: this.tail.b, round: this.round.n, quickest: this.quickest, out: ways.map((x) => x[0]), in: ways.map((x) => x[1]) };
        this.c = { lost: 0, inSize: 0, outSize: 0, snapshots: 0, errors: 0, error: '' };
        this.late = new Spread();
        this.own = new Spread();
        this.tail = new Tail();
        this.round = new Spread();
        this.quickest = -1;
        return part;
    }

    /** Everybody leaves, and nobody comes any more. */
    stop() {
        if (this.over) return;
        this.over = true;
        for (const s of this.seats) {
            const l = s.link;
            s.link = null;
            s.due = Infinity;
            try { l?.close(); } catch { /* closed already */ }
        }
    }
}
