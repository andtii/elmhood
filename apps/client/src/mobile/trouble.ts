// When the world won't come up on a phone, the player can't open a console to see why. On a touch
// screen only (Trouble.tsx is mounted when TOUCH), this keeps the first errors (thrown, rejected,
// console.error, a lost WebGL context) and notices two failures: no tile made a while after going
// out into town, and the page started again while the world was loading (iOS does that when a tab
// runs out of memory). Trouble.tsx shows them with a button to copy, so they can be sent on.
import { signal } from 'sigx';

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

function add(text: string) {
    trouble.errors = keep(trouble.errors, text);
    if (sessionStorage.getItem(LOADING)) mark();
}

function mark() {
    try { sessionStorage.setItem(LOADING, JSON.stringify({ at: new Date().toISOString(), errors: trouble.errors })); } catch { /* full or private */ }
}

/** Going out into town: remember it, in case the page dies before the world is there. */
export function loadingWorld() { mark(); }
/** The world is there. */
export function worldLoaded() { try { sessionStorage.removeItem(LOADING); } catch { /* */ } }

let on = false;
/** Starts listening (once). */
export function listen() {
    if (on) return;
    on = true;
    try {
        const was = sessionStorage.getItem(LOADING);
        if (was) { trouble.restarted = JSON.parse(was); sessionStorage.removeItem(LOADING); }
    } catch { /* */ }
    addEventListener('error', (e) => add(errorText(e.error ?? e.message)));
    addEventListener('unhandledrejection', (e) => add(`(promise) ${errorText(e.reason)}`));
    document.addEventListener('webglcontextlost', () => { trouble.lost = true; add('WebGL: context lost'); }, true);
    const error = console.error.bind(console);
    console.error = (...a: unknown[]) => { add(a.map(errorText).join(' ')); error(...a); };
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
