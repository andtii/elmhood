// The game's own file (Game.tsx and all it imports): not in the page's first download, so a phone
// draws the title screen without fetching and running the whole town first. The title screen fetches
// it ahead once it is drawn (`prefetchGame`, the list from vite.config.ts `prefetchGame`), and it runs
// when the player walks in: nothing of it runs while the title screen is up.
import { signal } from 'sigx';
import { watched } from '../version/watch.ts';
import { keepHere, takeHere } from '../storage.ts';
import { afterFailure, once } from './once.ts';
import { aheadLink, gameFiles, inTurn, shouldPrefetch } from './files.ts';
import { physicsAhead } from './physicsFile.ts';
import { warmPhysics } from './warm.ts';
import { reached } from './times.ts';

type GameModule = typeof import('../Game.tsx');

/** `ready`: the module is here; `waiting`: the player has walked in and it isn't yet; `failed`: it
 *  didn't come, after another try and a reload of the page. */
export const game = signal({ ready: false, waiting: false, failed: false });

let mod: GameModule | null = null;
/** The game's module, once it has loaded (`game.ready`). */
export const gameModule = (): GameModule | null => mod;

/** The built page's list of the game's files. */
const listed = () => gameFiles(document.querySelector('meta[name="elmhood-game"]')?.getAttribute('content'));

let fetched = false;
const engineAhead = (file: string) => void physicsAhead(file).then((b) => { if (b) warmPhysics(b); });

/** Fetch the game's files ahead, at the lowest priority, without running them: called once the title
 *  screen is drawn (title/Title.tsx), so they don't share the line with what it needs. */
export function prefetchGame(after = 1000): void {
    if (fetched || mod) return;
    fetched = true;
    const files = listed();
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (!files.length || !shouldPrefetch(saveData)) return;
    setTimeout(() => {
        if (mod) return;
        const prefetch = document.createElement('link').relList?.supports?.('prefetch') ?? false;
        const fetchAhead = (href: string, done: () => void) => {
            const l = document.createElement('link');
            l.onload = l.onerror = done;
            // crossOrigin: as the game's import() fetches them (Vite's own preloads too), so the browser uses what it has
            Object.assign(l, aheadLink(href, prefetch), { crossOrigin: '', fetchPriority: 'low', href });
            document.head.append(l);
        };
        // the scripts first: the game shows something with them, before the physics engine's binary, the largest, has come
        const [first, last] = inTurn(files);
        let left = first.length;
        const then = () => { if (--left <= 0) for (const f of last.splice(0)) engineAhead(f); };
        for (const f of first) fetchAhead(f, then);
    }, after);
}

/** Whoever goes straight in (title/Gate.tsx) needs the game now: its file is loaded, and run, while the way in is asked
 *  for, and the physics engine's comes beside it. One that doesn't come is asked for again when they walk in. */
export function gameAhead(): void {
    import('../Game.tsx').catch(() => {});
    for (const f of inTurn(listed())[1]) engineAhead(f);
}

/** How walking in loads the game: its import, loading the page anew (false: can't, say so instead),
 *  and the wait before another try. */
export type Loader = { load: () => Promise<GameModule>; reload: () => boolean; retryMs: number };

/** walkInWith for a given loader (tests give their own). */
export function makeWalkIn(l: Loader) {
    const fetchGame = once(() => l.load().then((m) => { mod = m; game.ready = true; reached('file'); return m; }));
    let tries = 0;
    const attempt = (walk: (m: GameModule) => void): void => {
        fetchGame().then(
            (m) => { walk(m); game.waiting = false; },
            () => {
                const next = afterFailure(++tries);
                if (next === 'retry') { setTimeout(() => attempt(walk), l.retryMs); return; }
                if (l.reload()) return;   // "Kliver på…" until the page goes
                game.waiting = false; game.failed = true;
            },
        );
    };
    /** Walk in with the game's module (`walk`, which sets hud.joined): `waiting` until it is here and the
     *  player is in, so the title screen isn't shown again in between (its Gate would walk in a second
     *  time); on a failure another try, then the page anew, then `failed`. */
    return (walk: (m: GameModule) => void): void => {
        if (mod) { walk(mod); return; }
        game.waiting = true;
        attempt(walk);
    };
}

// The page is loaded anew at most once a tab for this: a second failure after it is said (`failed`),
// and a tab that keeps nothing (storage refused) never reloads, so it can't go round in a loop.
const RELOADED = 'elmhood:game-reload';
const reloadedBefore = takeHere(RELOADED) === '1';
function reloadOnce(): boolean {
    if (reloadedBefore) return false;
    keepHere(RELOADED, '1');
    if (takeHere(RELOADED) !== '1') return false;
    keepHere(RELOADED, '1');
    location.reload();
    return true;
}

export const walkInWith = makeWalkIn({ load: watched(() => import('../Game.tsx'), []), reload: reloadOnce, retryMs: 1000 });
