// fjallet.html: the mountain by itself, without the town round it, to try it in dev. `?matt` shows what a
// picture costs; `__berget` is the game's probe.
import '@fontsource/schibsted-grotesk/latin-400.css';
import '@fontsource/schibsted-grotesk/latin-700.css';
import '@fontsource/schibsted-grotesk/latin-800.css';
import '../games/gamebar.css';
import { startMusic } from './music.ts';

const go = document.querySelector('button')!;
go.addEventListener('click', () => {
    const music = startMusic(); go.hidden = true; // on the press itself, before anything is fetched
    void import('./game.ts').then((m) => { const b = m.openBerget(music, () => { go.hidden = false; }); (window as unknown as { __berget: unknown }).__berget = b.probe; });
});
