// sky/worldShading.ts comes first in Game.tsx and kuller/Preview.ts, the files that draw with three.js
import './styles.css';
import { defineApp } from 'sigx';
import { App } from './App';
import { probeHooks } from './probeFront.ts';
import { installNoSelect } from './noselect.ts';
import { installVersionWatch, watched } from './version/watch.ts';

probeHooks(); // window.__elmhood with ?probe=1 (the browser check), else nothing; the game adds the rest
installVersionWatch(); // a banner when a deploy has replaced the files this page still needs
installNoSelect(); // no text selection, callout or page zoom from a held finger (iPad)
// a hand controller: what goes between buttons with one is fetched when there is one (input/focus.ts)
addEventListener('gamepadconnected', () => { void watched(() => import('./input/focus.ts'))().then((m) => m.startFocus(), () => {}); }, { once: true });
const app = defineApp(<App />);
app.mount('#app');
