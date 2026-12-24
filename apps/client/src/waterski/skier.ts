// The local player on water skis: out from Bökhult's jetty, behind a motorboat the game drives (ski.ts, track.ts), into the
// water and up again, and back on the jetty. It moves the body itself. Run by player/Player.tsx.
import { btn, type By } from '../input/playing.ts';
import { FOOT, type PlayerBody } from '../physics/playerBody.ts';
import { LEVEL } from '../boat/riding.ts';
import { DECK_UP } from '../swim/jetty.ts';
import { splashSound } from '../swim/sound.ts';
import { trickSound, upSound } from '../trampoline/sound.ts';
import { TRICKS } from '../trampoline/tricks.ts';
import { IDLE, mostFor, Ski, type SkiIn } from './ski.ts';
import { leadFree, START, WATER } from './track.ts';

type P = { x: number; y: number; z: number };
/** So near the start on the jetty it is offered (m). */
const NEAR = 3.2;
/** What one is told first, for so long (s). */
const TAUGHT = 14;

export class WaterSkier {
    ski: Ski | null = null;
    line = ''; small = ''; private said = 0; private t = 0;

    near(p: P): boolean { return Math.hypot(p.x - START[0], p.z - START[1]) < NEAR && Math.abs(p.y - LEVEL - DECK_UP) < 0.6; }

    /** Out with the skis (X); not while the passenger boat is on its way across. `ms`: the server's time. */
    begin(b: PlayerBody, ms: number): boolean {
        if (!leadFree(ms)) { this.tell('Båten går förbi här strax', 'Vänta lite'); return false; }
        const s = this.ski = new Ski(...WATER);
        b.place(s.x, LEVEL + s.y, s.z);
        splashSound(3);
        this.t = 0; this.tell('Håll i dig!', '', 2);
        return true;
    }
    /** Back on the jetty, facing the water. */
    end(b: PlayerBody) { this.stop(); b.place(START[0], LEVEL + DECK_UP, START[1]); }
    /** Off them at once, whatever comes instead (a jump on the map). */
    stop() { this.ski = null; this.line = this.small = ''; this.said = 0; }

    private tell(line: string, small = '', s = 1.8) { this.line = line; this.small = small; this.said = s; }

    /** On foot: what was said goes away. */
    idle(dt: number) { if (this.said > 0 && (this.said -= dt) <= 0) this.line = this.small = ''; }

    /** `them`: the others in the water or on skis. False when it is over: then they are to be put on the jetty. */
    tick(b: PlayerBody, inp: SkiIn, them: readonly { x: number; z: number }[], by: By, dt: number): boolean {
        const s = this.ski!;
        this.t += dt;
        inp.most = them.length ? mostFor(s.i, them) : Infinity;
        const said = s.tick(dt, inp);
        b.reset();
        b.moveTo(s.x, LEVEL + s.y + FOOT, s.z, dt);
        if (said === 'up') { upSound('plain', 0.3); this.said = 0; }
        else if (said === 'hop') splashSound(1.2);
        else if (said === 'land') { splashSound(2.5); }
        else if (said === 'fall') { splashSound(6); this.tell('Plums!', 'Båten kommer tillbaka', 3.5); }
        else if (said === 'trick') { trickSound(); const n = s.done.length, a = TRICKS[s.done[n - 1]!].name; this.tell(n === 1 ? `${a}!` : `${n} i ett hopp!`); }
        if (this.said > 0) this.said -= dt;
        else if (s.up && this.t < TAUGHT) { this.line = by === 'keys' ? 'A, D: sväng ut åt sidan' : 'Spaken: sväng ut åt sidan'; this.small = by === 'touch' ? 'Hoppa över svallet, spaken i luften: volt' : by === 'pad' ? `${btn('A')} över svallet: hopp · Spaken i luften: volt` : 'Mellanslag över svallet: hopp · W, S i luften: volt'; }
        else this.line = this.small = '';
        return s.idle < IDLE;
    }
}
