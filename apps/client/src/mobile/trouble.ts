// When the world won't come up on a phone, the player can't open a console to see why. With the
// light picture only (Trouble.tsx is mounted when LITE), this keeps the first errors (thrown, rejected,
// console.error, a lost WebGL context) and notices three failures: no tile made a while after going
// out into town, the page started again before one stood there (iOS does that when a tab
// runs out of memory; start/trace.ts), and the same in the middle of the game (net/back.ts). Trouble.tsx shows them with a button to copy, so they can be sent on.
import { signal } from 'sigx';
import { before, type Start } from '../start/trace.ts';
import { deviceLine } from '../device.ts';
import { back, type Playing } from '../net/back.ts';
import { hud, player } from '../hudState.ts';

const MAX = 12;

export const trouble = signal({
    errors: [] as string[],
    /** the WebGL context was lost (the GPU gave it up, often for memory) */
    lost: false,
    /** the last time, the page started again before the world had loaded: what we knew then */
    restarted: null as null | { at: string; errors: string[]; /** the world was up: how long they had played, and what they did */ mid?: string; /** nobody stood in town yet: how far the start had come */ start?: string },
});

/** Error text, one line, at most 400 characters. */
export function errorText(e: unknown): string {
    if (e instanceof Error) return `${e.name}: ${e.message}${e.stack ? ` @ ${e.stack.split('\n').slice(1, 3).map((l) => l.trim()).join(' / ')}` : ''}`.slice(0, 400);
    if (typeof e === 'string') return e.slice(0, 400);
    try { return JSON.stringify(e).slice(0, 400); } catch { return String(e).slice(0, 400); }
}

/** Keeps one more error (the same text once). */
export function keep(list: string[], text: string): string[] {
    return list.includes(text) || list.length >= MAX ? list : [...list, text];
}

/** Keeps an error. Never throws: it runs inside console.error and the error handlers. */
export function add(text: string) {
    try {
        trouble.errors = keep(trouble.errors, text);
    } catch { /* nothing here may break the caller */ }
}

/** The page was thrown away before anybody stood in town: how far it had come. */
export const atStart = (s: Start) => ({ at: new Date(s.at).toISOString(), errors: [], start: `kom till: ${s.step}, ${((s.at - s.from) / 1000).toFixed(0)} s efter att sidan öppnats` });

/** The page was thrown away in the middle of the game: what is worth telling. */
export const midGame = (p: Playing) => ({ at: new Date(p.at).toISOString(), errors: p.errors, mid: `efter ${Math.max(1, Math.round((p.at - p.from) / 60_000))} min, ${p.doing}` });

/** What the player is doing, in a line (net/back.ts keeps the last). */
export const doing = () => `vid ${hud.pos}, ${player.me?.anim ?? '-'}, ${hud.tilesLoaded} rutor, ${hud.fps} b/s`;

let on = false;
/** Starts listening (once). */
export function listen() {
    if (on) return;
    on = true;
    // (both lines when it died between coming into the game and standing in town: the start's says where)
    if (before.died) trouble.restarted = { ...atStart(before.died), errors: back.died?.errors ?? [] };
    else if (back.died) trouble.restarted = midGame(back.died);
    addEventListener('error', (e) => add(errorText(e.error ?? e.message)));
    addEventListener('unhandledrejection', (e) => add(`(promise) ${errorText(e.reason)}`));
    document.addEventListener('webglcontextlost', () => { trouble.lost = true; add('WebGL: context lost'); }, true);
    const error = console.error.bind(console);
    console.error = (...a: unknown[]) => { add(a.map(errorText).join(' ')); error(...a); };
}

/** The player reloaded the page themselves (pulled down, or "Försök igen"). */
export function reloaded(): boolean {
    try { return (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'reload'; } catch { return false; }
}

/** What to send on: the errors and the device. */
export function report(why: string): string {
    const r = trouble.restarted;
    return [
        `Elmhood: ${why}`,
        `${new Date().toISOString()} · ${deviceLine()}`,
        `skärm ${screen.width}×${screen.height} · fönster ${innerWidth}×${innerHeight} · dpr ${devicePixelRatio}`,
        ...(r ? [`sidan startade om ${r.mid ? 'mitt i spelet' : 'innan man var inne'} (${r.at}) ${r.mid ?? r.start ?? ''}`, ...r.errors.map((e) => `  förra gången: ${e}`)] : []),
        ...trouble.errors.map((e) => `  ${e}`),
    ].join('\n');
}

/** The same in a few short lines for a photo of the screen (start/Stopped.tsx). */
export function diedLines(): string[] {
    const s = before.died;
    return [...(s ? [atStart(s).start, new Date(s.at).toISOString().slice(0, 16)] : []), ...(back.died?.errors ?? []).slice(0, 3), `skärm ${innerWidth}×${innerHeight} (x${devicePixelRatio})`, deviceLine()];
}

/** How long going out into town may take before we say so (s). */
export const WAIT = 35;

/** How long something has been waited for (s): only while it is `on` its way, and the page is `seen`. A hidden page (the
 *  phone in a pocket) loads and draws next to nothing, so that time is nobody's wait. Off, it begins anew. */
export class Waited {
    s = 0;
    private last = 0;
    tick(now: number, on: boolean, seen: boolean): number {
        // (a second between two looks; more when the page has been busy, or asleep)
        const d = this.last ? Math.min(5, (now - this.last) / 1000) : 0;
        this.last = now;
        if (!on) this.s = 0; else if (seen) this.s += d;
        return this.s;
    }
}

/** Has the world come up for the player? Full tiles loaded, or the light ground drawn where they are
 *  (between the towns there are no tiles underfoot: a reload on a train, trains/riding.ts). */
export const worldUp = (tilesLoaded: number, lightUnder: boolean) => tilesLoaded > 0 || lightUnder;

/** Is the "won't load" note due? `since` s the world has been loading, `jump` s a jump has waited for its ground (0: none),
 *  `up` the world has come up where the player is (worldUp), `once` it had come up before, `jumpLit` the light
 *  ground is drawn where the jump goes. A jump that waits too long is told of whatever else has loaded, but for
 *  one to the light ground between the towns (a `?pos` link): it shows the place, though there is no ground to
 *  stand on until the light ground gets its colliders. */
export function slowNow(since: number, jump: number, up: boolean, once: boolean, jumpLit = false): boolean {
    if (jump > WAIT) return !jumpLit;
    if (up || once) return false;
    return since > WAIT;
}
