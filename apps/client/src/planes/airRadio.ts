// Flygradion: what the pilots high over Småland say to the air traffic control, live. In the game by the owner's word
// (2026-12-27), though flygradiolive.se hasn't been asked and it isn't settled that the talk may be passed on (the law on
// electronic communications, 9:34): if anybody objects, AIR_RADIO = false takes all of it out at once.
// The sound comes straight from flygradiolive.se to the browser of who has turned it on, one stream at a time, and
// nothing is kept. Their receiver stands in Skara, some 200 km away: it hears planes at cruise height over Älmhult, not
// low ones, and hardly the control on the ground. A stream is silent between the talks, and thin (8 kbit/s): a browser gathers some
// 25 s of it before it plays. Off when the game starts.
// It is heard only while a plane the game follows is high up within REACH (`planesNear`). WHO talks isn't in the sound: it may be
// another plane on the same channel, and the panel says so.
import { signal } from 'sigx';
import { serverNow } from '../net/clock.ts';
import { takeMusic, musicTaken } from '../radio/ownMusic.ts';
import { placeAt, type Place } from './geo.ts';
import { planeSky, watchPlanes } from './sky.ts';
import type { Plane } from '@elmhood/protocol';

/** The one switch: false, and nothing of it is shown or asked for. */
export const AIR_RADIO: boolean = true;
export const AIR_HOME = 'https://www.flygradiolive.se/';

/** Three of Malmö's area control's frequencies, the busiest first. Which one is used right over Älmhult is not known. */
export const AIR_CHANNELS = [
    { id: 'sweden_control_acc', freq: '124.405', name: 'Sweden Control' },
    { id: 'sweden_control', freq: '128.625', name: 'Sweden Control' },
    { id: 'sweden_control_s9', freq: '135.985', name: 'Sweden Control, sektor 9' },
] as const;
export type AirChannel = (typeof AIR_CHANNELS)[number]['id'];
export const airUrl = (id: AirChannel) => `${AIR_HOME}live/${id}.mp3`;

/** As far as the game follows planes (40 NM), and as low as the receiver can hear one here, over the curve of the ground (m). */
export const REACH = 74_080, HIGH = 3000;
const at: Place = { x: 0, y: 0, z: 0, yaw: 0 };
/** The callsigns of the planes there are to listen for at server time `t`, the nearest first. */
export function planesNear(planes: readonly Plane[], t: number): string[] {
    return planes.map((p) => { placeAt(p, t, at); return { call: p.call || 'okänt plan', d: Math.hypot(at.x, at.z), y: at.y }; })
        .filter((p) => p.d <= REACH && p.y >= HIGH).sort((a, b) => a.d - b.d).map((p) => p.call);
}

/** `empty`: no plane near to listen for; `waiting`: the page is hidden, or a game has its own music. */
export type AirState = 'off' | 'opening' | 'on' | 'waiting' | 'empty' | 'failed';
export const air = signal({ channel: AIR_CHANNELS[0].id as AirChannel, state: 'off' as AirState, volume: 0.8, near: '',
    /** iOS doesn't let a page set the volume: then the panel has no slider */
    volumeWorks: true });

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
    private unwatch: (() => void) | null = null;
    private readonly make: () => Sound;
    private readonly near: () => string[];
    /** `near`: the planes to listen for now. */
    constructor(make: () => Sound = () => new Audio(), near = () => planesNear(planeSky.planes, serverNow())) { this.make = make; this.near = near; }

    /** Listen to a channel; the radio and the music player wait meanwhile. */
    listen(id: AirChannel = air.channel) {
        air.channel = id;
        this.giveBack ??= takeMusic();
        this.unwatch ??= watchPlanes();
        this.tries = 0;
        // (opened at once, in the press itself: iOS lets no sound start later that hasn't started once in one)
        this.open();
        this.look ??= setInterval(() => this.check(), 500);
    }

    stop() {
        this.close();
        clearInterval(this.look); this.look = undefined;
        this.giveBack?.(); this.giveBack = null;
        this.unwatch?.(); this.unwatch = null;
        air.state = 'off';
    }

    toggle() { if (air.state === 'off') this.listen(); else this.stop(); }

    volume(v: number) { air.volume = v; if (this.el) this.el.volume = v; }

    /** Quiet while the page is hidden, while a game or the concert has its own music, and while no plane is near. */
    check(hidden = typeof document !== 'undefined' && document.hidden) {
        const near = this.near(), wait = hidden || musicTaken(this.giveBack) ? 'waiting' : near.length ? null : 'empty';
        air.near = near.slice(0, 3).join(', ');
        if (wait) { if (air.state !== wait) { this.close(); air.state = wait; } }
        else if (air.state === 'waiting' || air.state === 'empty') { this.tries = 0; this.open(); }
    }

    private open() {
        this.close();
        const el = this.el ??= this.make(), turn = this.turn;
        el.volume = 0.5; air.volumeWorks = Math.abs(el.volume - 0.5) < 0.01;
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
