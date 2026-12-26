// fjallet.html: the mountain by itself, without the town round it, to try it in dev. `?matt` shows what a
// picture costs; `__berget` is the game's probe. `?live=<name>`: with
// the town's own connection to this checkout's server (`pnpm run server`), to try Live in several pages.
import '@fontsource/schibsted-grotesk/latin-400.css';
import '@fontsource/schibsted-grotesk/latin-700.css';
import '@fontsource/schibsted-grotesk/latin-800.css';
import '../games/gamebar.css';
import { startMusic } from '../portalgame/music.ts';
import { loadManifest } from '../radio/store.ts';

void loadManifest(); // the radio's stations, for the music to start on the press
const name = new URLSearchParams(location.search).get('live');
const riders = name ? Promise.all([import('../paradis/riders.ts'), import('../net/net.ts'), import('../state.ts')]).then(([a, n, s]) => { s.travel.target = null; /* (nobody lands in a town that isn't there) */ s.hud.name = name; /* (what a lost line is joined with again) */ void n.connect(name); return a.riders; }) : null;
const go = document.querySelector('button')!;
go.addEventListener('click', () => {
    const music = startMusic('paradisfjallet'); go.hidden = true; // on the press itself, before anything is fetched
    void Promise.all([import('./game.ts'), riders]).then(([m, net]) => { const b = m.openBerget(music, () => { go.hidden = false; }, net ?? undefined); (window as unknown as { __berget: unknown }).__berget = b.probe; });
});
