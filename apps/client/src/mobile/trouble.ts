// When the world won't come up on a phone, the player can't open a console to see why. On a touch
// screen only (Trouble.tsx is mounted when TOUCH), this keeps the first errors (thrown, rejected,
// console.error, a lost WebGL context) and notices two failures: no tile made a while after going
// out into town, and the page started again while the world was loading (iOS does that when a tab
// runs out of memory; remembered through storage.ts). Trouble.tsx shows them with a button to copy, so they can be sent on.
import { signal } from 'sigx';
import { load, loadJson, save, saveJson } from '../storage.ts';

const MAX = 12;
const LOADING = 'elmhood:loading-world';

export const trouble = signal({
    errors: [] as string[],
    /** the WebGL context was lost (the GPU gave it up, often for memory) */
    lost: false,
    /** the last time, the page started again before the world had loaded: what we knew then */
    restarted: null as null | { at: string; errors: string[] },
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
        if (load(LOADING)) mark();
    } catch { /* nothing here may break the caller */ }
}

const mark = () => saveJson(LOADING, { at: new Date().toISOString(), errors: trouble.errors });

/** Going out into town: remember it (storage.ts), in case the page dies before the world is there. */
export function loadingWorld() { mark(); }
/** The world is there. */
export function worldLoaded() { save(LOADING, null); }

let on = false;
/** Starts listening (once). */
export function listen() {
    if (on) return;
    on = true;
    const was = loadJson(LOADING) as typeof trouble.restarted;
    if (was && typeof was.at === 'string' && Array.isArray(was.errors)) trouble.restarted = was;
    save(LOADING, null);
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
        `${new Date().toISOString()} · ${navigator.userAgent}`,
        `skärm ${screen.width}×${screen.height} · fönster ${innerWidth}×${innerHeight} · dpr ${devicePixelRatio}`,
        ...(r ? [`sidan startade om när världen laddades (${r.at})`, ...r.errors.map((e) => `  förra gången: ${e}`)] : []),
        ...trouble.errors.map((e) => `  ${e}`),
    ].join('\n');
}

/** How long going out into town may take before we say so (s). */
export const WAIT = 35;

/** Has the world come up for the player? Full tiles loaded, or the light ground drawn where they are
 *  (between the towns there are no tiles underfoot: a reload on a train, trains/riding.ts). */
export const worldUp = (tilesLoaded: number, lightUnder: boolean) => tilesLoaded > 0 || lightUnder;

/** Is the "won't load" note due? `since` s since joining, `jump` s a jump has waited for its ground (0: none),
 *  `up` the world has come up where the player is (worldUp), `once` it had come up before, `jumpLit` the light
 *  ground is drawn where the jump goes. A jump that waits too long is told of whatever else has loaded, but for
 *  one to the light ground between the towns (a `?pos` link): it shows the place, though there is no ground to
 *  stand on until the light ground gets its colliders. */
export function slowNow(since: number, jump: number, up: boolean, once: boolean, jumpLit = false): boolean {
    if (jump > WAIT) return !jumpLit;
    if (up || once) return false;
    return since > WAIT;
}
