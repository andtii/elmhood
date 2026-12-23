// The parts of the game that come once the player stands in town (Rest.tsx, a file of its own): each has its place here in the scene or on the screen from the start,
// and is made there, a few at a time, when they have come. What one presses meanwhile isn't lost: a panel opens as it comes (what is open is kept outside them), and a key or a button of theirs is pressed again then.
import { component, signal, type Define } from 'sigx';
import { frameTurn } from '../meter/timing.ts';
import { isChunkError } from '../version/rule.ts';
import { typingIn } from '../hud/typing.ts';
import { watched } from '../version/watch.ts';
import { whenStanding } from './standing.ts';

type Parts = typeof import('../Rest.tsx');
/** The parts by name: what is no part of the page isn't one. */
export type PartName = keyof Parts;

let parts: Parts | null = null;
const waiting: (() => void)[] = [];

/** So long (ms) at a time is spent on making them, and so long between: a slow phone draws in the meantime. */
const AT_A_TIME = 6, BETWEEN = 16;
function makeSome(): void {
    const until = performance.now() + AT_A_TIME;
    while (waiting.length && performance.now() < until) waiting.shift()!();
    if (waiting.length) setTimeout(makeSome, BETWEEN);
    else { made = true; const press = kept; kept = null; press?.(); }
}

let made = false, kept: (() => void) | null = null;
/** `press` now, or when the parts are here: only the last one waits. */
export function whenHere(press: () => void): void { if (made) press(); else kept = press; }
/** The keys nobody but the parts listens to: the panels, the map, the search, the wheel, the mic, the radio, photo mode. */
const THEIRS = ['KeyT', 'KeyB', 'KeyL', 'KeyH', 'KeyM', 'KeyY', 'KeyI', 'KeyP', 'KeyU', 'KeyE', 'Enter', 'Slash', 'F3'];
function onKey(e: KeyboardEvent): void {
    if (made) { removeEventListener('keydown', onKey); return; }
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || typingIn(e.target)) return;
    const { code, key, shiftKey } = e;
    if (code === 'Escape') kept = null;
    else if (THEIRS.includes(code)) { if (code === 'F3') e.preventDefault(); whenHere(() => document.body.dispatchEvent(new KeyboardEvent('keydown', { code, key, shiftKey, bubbles: true, cancelable: true }))); }
}

/** How long (ms) before their file is asked for again, when it didn't come after `watched`'s own tries: without the network for a while. */
const AGAIN = 10_000;
let asked = false;
function fetchRest(load: () => Promise<Parts>): void {
    load().then((m) => { parts = m; makeSome(); }, (e) => {
        if (!isChunkError(e)) throw e;   // it came, and broke as it ran: that shows in the console
        setTimeout(() => fetchRest(load), AGAIN);
    });
}
/** Asks for them as soon as the player stands. Once. */
export function restWhenStanding(load: () => Promise<Parts> = watched(() => import('../Rest.tsx'))): void {
    if (asked) return;
    asked = true;
    addEventListener('keydown', onKey);
    whenStanding(() => fetchRest(load));
}

/** What is made between two of these runs each frame in this turn (meter/timing.ts): -1 before the player, 0 with them and after. */
export const Turn = component<Define.Prop<'n', number, true>>((ctx) => {
    frameTurn.now = ctx.props.n;
    return () => null;
});

/** The place of one of them. `before`: it runs before the player each frame, as it stands before them in the scene. */
export const Late = component<Define.Prop<'of', PartName, true> & Define.Prop<'before', boolean, false>>((ctx) => {
    const s = signal({ on: false }), make = () => { s.on = true; };
    waiting.push(make);
    if (parts && waiting.length === 1) setTimeout(makeSome, 0);
    ctx.onUnmounted(() => { const k = waiting.indexOf(make); if (k >= 0) waiting.splice(k, 1); });
    return () => {
        const Part = s.on && parts ? parts[ctx.props.of] as unknown as () => null : null;
        if (!Part) return null;
        return ctx.props.before ? <><Turn n={-1} /><Part /><Turn n={0} /></> : <Part />;
    };
});
