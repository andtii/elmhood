import '../../games/gamebar.css';
// sommarbanan.html: the summer course by itself, without the town round it, to try it in dev. `?matt` shows what a
// picture costs, `?grad=low` is the iPad's picture; `__sommar` is the game's probe.
import '@fontsource/schibsted-grotesk/latin-400.css';
import '@fontsource/schibsted-grotesk/latin-700.css';
import '@fontsource/schibsted-grotesk/latin-800.css';

const go = document.querySelector('button')!;
go.addEventListener('click', () => { go.hidden = true; void import('./game.ts').then((m) => { (window as unknown as { __sommar: unknown }).__sommar = m.openSummer(() => { go.hidden = false; }); }); });
