// The concert in the park as it is now: whether its stage stands there, what is played, whether it is called off, and
// the local player's dancing along. Everybody's page reckons it alike (program.ts); nothing is sent.
import { signal } from 'sigx';
import { clock, dayLabel } from '../events/format.ts';
import { pick } from '../emotes/state.ts';
import { serverNow } from '../net/clock.ts';
import { loadManifest, radio, RADIO_OFF } from '../radio/store.ts';
import { me } from '../state.ts';
import { chance } from '../townsfolk/mood.ts';
import { CallOffs } from '../world/calledOff.ts';
import type { SignText } from '../world/timeSign.ts';
import type { RadioPlay } from '@elmhood/protocol';
import { byFloor, STAGE } from './place.ts';
import { concertBy, endOf, LIMITS, onStage, pretend, setList, SETTLED, type Concert, type Now } from './program.ts';

const asked = new URLSearchParams(globalThis.location?.search ?? '').get('konsert');
if (asked !== null && asked !== 'off') pretend.min = Number(asked) || 0;
/** `?konsert=off` leaves it out. */
const OFF = asked === 'off';

/** How far off the stage and the band are drawn (m), the songs fetched and heard, and what is said of them. */
export const SEEN = 260, HEARD = 80, SAID = 40;
export const farOff = (x: number, z: number) => Math.hypot(x - STAGE.x, z - STAGE.z);

const offs = new CallOffs(LIMITS, SETTLED);
export const calledOff = (c: Concert) => (pretend.min === null ? offs.why(c.at) : '');
/** Does the stage stand in the park? */
export const stands = (c: Concert, ms: number) => !OFF && ms >= c.from && ms < c.to;

let kept: { n: number; m: unknown; set: RadioPlay[] } | null = null;
/** What concert `c` plays; nothing before the radio's list of songs has come (`ask`: fetch it). */
export function played(c: Concert, ask = false): RadioPlay[] {
    const m = radio.manifest;
    if (!m) { if (ask && !RADIO_OFF) void loadManifest(); return []; }
    if (kept?.n !== c.n || kept.m !== m) kept = { n: c.n, m, set: setList(m, c) };
    return kept.set;
}
const spot: Now = { what: 'off', i: 0, t: 0 };
/** What happens on stage at `ms`. */
export function stageAt(ms: number, c = concertBy(ms)): Now {
    if (!stands(c, ms) || calledOff(c)) { spot.what = 'off'; return spot; }
    return onStage(played(c), c, ms, spot);
}

/** What the HUD shows (KonsertHud.tsx): the line under the banner, and the prompt to dance along. */
export const konsert = signal({ line: '', small: '', prompt: '' as '' | 'on' | 'off' });

/** The townsfolk who came: a dance to most songs, a wave when one is over (their number says who). */
export function crowdDoes(id: number, ms: number): 'dance' | 'wave' | 'idle' {
    const s = stageAt(ms);
    if (s.what === 'play') return chance(`konsert:${id}:${s.i}`) < 0.6 ? 'dance' : 'idle';
    return s.what === 'clap' || (s.what === 'bye' && s.t < 12) ? 'wave' : 'idle';
}
/** For the townsfolk's walks: who comes to which concert, and from when to when (ms); null: none on. */
export function drawsCrowd(ms: number): { key: string; start: number; end: number } | null {
    const c = concertBy(ms);
    if (!stands(c, ms) || calledOff(c)) return null;
    const end = endOf(played(c), c);
    return ms > c.at - 35 * 60_000 && ms < end + 30 * 60_000 ? { key: `konsert${c.n}`, start: c.at, end } : null;
}

// ---------- dancing along ----------
let from: { x: number; z: number } | null = null;
/** X on the dance floor: dance until one walks off, the song ends or X again. */
export function danceAlong() {
    if (from) { from = null; return; }
    from = { x: me.position.x, z: me.position.z };
    pick('dance');
}
/** Some times a second: `free`: on one's own feet with nothing else offered. */
export function konsertTick(free: boolean) {
    const ms = serverNow(), d = farOff(me.position.x, me.position.z), c = concertBy(ms), near = d < SAID && stands(c, ms), now = near ? stageAt(ms, c) : null;
    const on = !!now && now.what === 'play';
    if (from && (!on || !free || Math.hypot(me.position.x - from.x, me.position.z - from.z) > 0.4)) from = null;
    if (from && me.anim === 'idle') pick('dance');
    const prompt = on && free && byFloor(me.position.x, me.position.z) ? (from ? 'off' : 'on') : '';
    if (konsert.prompt !== prompt) konsert.prompt = prompt;
    let line = '', small = '';
    if (now) {
        const why = calledOff(c), song = played(c)[now.i]?.song;
        if (why) line = ms < endOf(played(c), c) ? `Kvällens konsert är inställd: ${why}` : '';
        else if (now.what === 'play' && song) { line = song.title; small = `${song.artist}${radio.station ? ' · radion väntar så länge' : ''}`; }
        else if (now.what === 'hello') line = 'Välkomna! Nu börjar vi';
        else if (now.what === 'bye') line = 'Tack för i kväll!';
        else if (ms < c.at) line = `Konserten börjar ${clock(c.at)}`;
    }
    if (konsert.line !== line) konsert.line = line;
    if (konsert.small !== small) konsert.small = small;
}

/** What the sign by the stage says. */
export function signText(ms: number): SignText {
    const c = concertBy(ms), why = calledOff(c), over = ms > endOf(played(c), c);
    if (why && !over) return { title: 'Konsert', name: 'Inställd', rows: [[`I kväll: ${why}`, '']] };
    return { title: 'Konsert', name: 'Varje fredag', rows: over ? [[why ? '' : 'Tack för i kväll!', ''], ['Nästa', dayLabel(concertBy(c.to).at, ms)]] : [[ms < c.at ? 'Börjar' : 'Spelar sedan', clock(c.at)]] };
}
/** What the map's mark says; '' when there is none: on the day, until it is over, unless called off. */
export function mapText(ms: number): string {
    const c = concertBy(ms);
    if (!stands(c, ms) || calledOff(c) || ms > endOf(played(c), c)) return '';
    return ms < c.at ? `I kväll ${clock(c.at)}` : 'Spelar nu';
}
export const konsertProbe = () => { const ms = serverNow(), c = concertBy(ms), n = stageAt(ms, c); return { at: c.at, n: c.n, stands: stands(c, ms), off: calledOff(c), now: { ...n }, songs: played(c).map((p) => [p.song!.title, p.at, p.dur]), line: konsert.line, prompt: konsert.prompt, dancing: !!from }; };
