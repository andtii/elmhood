// Flygradion: what the pilots high over Älmhult say to the air traffic control, live. ONLY in a dev build (`pnpm dev`),
// for trying it out: the public build shows nothing of it and never asks for it (AIR_RADIO is false there), until flygradiolive.se has said yes to
// it and it is settled that the talk may be passed on (the law on electronic communications, 9:34).
// The sound comes straight from flygradiolive.se to the browser of who has turned it on, one stream at a time, and
// nothing is kept. Their receiver stands in Skara, some 200 km away: it hears planes at cruise height over Älmhult, not
// low ones, and hardly the control on the ground. A stream is silent between the talks, and thin (8 kbit/s): a browser gathers some
// 25 s of it before it plays. Off when the game starts.
import { signal } from 'sigx';
import { takeMusic, musicTaken } from '../radio/ownMusic.ts';

export const AIR_RADIO = import.meta.env.DEV;
export const AIR_HOME = 'https://www.flygradiolive.se/';

/** Three of Malmö's area control's frequencies, the busiest first. Which one is used right over Älmhult is not known. */
export const AIR_CHANNELS = [
    { id: 'sweden_control_acc', freq: '124.405', name: 'Sweden Control' },
    { id: 'sweden_control', freq: '128.625', name: 'Sweden Control' },
    { id: 'sweden_control_s9', freq: '135.985', name: 'Sweden Control, sektor 9' },
] as const;
export type AirChannel = (typeof AIR_CHANNELS)[number]['id'];
export const airUrl = (id: AirChannel) => `${AIR_HOME}live/${id}.mp3`;

export type AirState = 'off' | 'opening' | 'on' | 'waiting' | 'failed';
export const air = signal({ channel: AIR_CHANNELS[0].id as AirChannel, state: 'off' as AirState, volume: 0.8 });

/** A stream that breaks is asked for again after so long each time (ms), and then no more: it is somebody's hobby. */
export const RETRY = [5_000, 15_000, 60_000];

type Sound = Pick<HTMLAudioElement, 'play' | 'pause' | 'load' | 'removeAttribute'> & { src: string; volume: number; onplaying: unknown; onerror: unknown; onended: unknown };

/** The one player. `make`: its <audio>, another in the tests. */
export class AirRadio {
    private el: Sound | null = null;
    private giveBack: (() => void) | null = null;
    private again: ReturnType<typeof setTimeout> | undefined;
    private look: ReturnType<typeof setInterval> | undefined;
    private tries = 0;
    /** counts what was asked for: an answer to something older is let be */
    private turn = 0;
    private readonly make: () => Sound;
    constructor(make: () => Sound = () => new Audio()) { this.make = make; }

    /** Listen to a channel; the radio and the music player wait meanwhile. */
    listen(id: AirChannel = air.channel) {
        air.channel = id;
        this.giveBack ??= takeMusic();
        this.tries = 0;
        this.open();
        this.look ??= setInterval(() => this.check(), 500);
    }

    stop() {
        this.close();
        clearInterval(this.look); this.look = undefined;
        this.giveBack?.(); this.giveBack = null;
        air.state = 'off';
    }

    toggle() { if (air.state === 'off') this.listen(); else this.stop(); }

    volume(v: number) { air.volume = v; if (this.el) this.el.volume = v; }

    /** Quiet while the page is hidden, and while a game or the concert has its own music. */
    check(hidden = typeof document !== 'undefined' && document.hidden) {
        const wait = hidden || musicTaken(this.giveBack);
        if (wait && air.state !== 'waiting') { this.close(); air.state = 'waiting'; }
        else if (!wait && air.state === 'waiting') { this.tries = 0; this.open(); }
    }

    private open() {
        this.close();
        const el = this.el ??= this.make(), turn = this.turn;
        air.state = 'opening';
        el.onplaying = () => { if (turn === this.turn) { air.state = 'on'; this.tries = 0; } };
        el.onerror = el.onended = () => { if (turn === this.turn) this.broke(); };
        el.src = airUrl(air.channel);
        el.volume = air.volume;
        void Promise.resolve(el.play()).catch(() => { if (turn === this.turn) this.broke(); });
    }

    /** Lets the stream go: a paused one would go on being fetched, and come back late. */
    private close() {
        this.turn++;
        clearTimeout(this.again);
        const el = this.el;
        if (!el) return;
        el.pause(); el.removeAttribute('src'); el.load();
    }

    private broke() {
        this.close();
        const wait = RETRY[this.tries++];
        air.state = wait === undefined ? 'failed' : 'opening';
        if (wait !== undefined) this.again = setTimeout(() => this.open(), wait);
    }
}
export const airRadio = new AirRadio();
