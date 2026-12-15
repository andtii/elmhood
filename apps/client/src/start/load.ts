// The game's own file (Game.tsx and all it imports): not in the page's first download, so a phone
// draws the title screen without fetching and running the whole town first. The title screen fetches
// it ahead once it is drawn (`prefetchGame`, the list from vite.config.ts `prefetchGame`), and it runs
// when the player walks in: nothing of it runs while the title screen is up.
import { signal } from 'sigx';
import { watched } from '../version/watch.ts';
import { once } from './once.ts';
import { gameFiles, shouldPrefetch } from './files.ts';

type GameModule = typeof import('../Game.tsx');

/** `ready`: the module is here; `waiting`: the player has walked in and it isn't yet; `failed`: it didn't come. */
export const game = signal({ ready: false, waiting: false, failed: false });

let mod: GameModule | null = null;
/** The game's module, once it has loaded (`game.ready`). */
export const gameModule = (): GameModule | null => mod;

const fetchGame = once(() => watched(() => import('../Game.tsx'))().then((m) => { mod = m; game.ready = true; return m; }));

let fetched = false;
/** Fetch the game's files ahead, at the lowest priority, without running them: called once the title
 *  screen is drawn (title/Title.tsx), so they don't share the line with what it needs. */
export function prefetchGame(after = 1000): void {
    if (fetched || mod) return;
    fetched = true;
    const files = gameFiles(document.querySelector('meta[name="elmhood-game"]')?.getAttribute('content'));
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (!files.length || !shouldPrefetch(saveData)) return;
    setTimeout(() => {
        if (mod) return;
        for (const href of files) {
            const l = document.createElement('link');
            // as the game's import() fetches them (Vite's own preloads too), so the browser uses what it has
            l.rel = 'prefetch'; l.crossOrigin = ''; l.href = href;
            document.head.append(l);
        }
    }, after);
}

/** Walk in with the game's module (`walk`, which sets hud.joined): `waiting` until it is here and the
 *  player is in, so the title screen isn't shown again in between (its Gate would walk in a second
 *  time); `failed` if it doesn't come. */
export function walkInWith(walk: (m: GameModule) => void): void {
    if (mod) { walk(mod); return; }
    game.waiting = true;
    fetchGame().then(
        (m) => { walk(m); game.waiting = false; },
        () => { game.waiting = false; game.failed = true; },
    );
}
