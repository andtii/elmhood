// bmx.html: the factory by itself, without the town round it, to try it in dev (?grad=low for the tablet's picture).
import '../games/gamebar.css';
import { startMusic } from '../portalgame/music.ts';
import { openBmx } from './game.ts';
import type { Grade } from './view/scene.ts';

const q = new URLSearchParams(location.search), go = () => { const g = openBmx(startMusic('bmx'), () => go(), (q.get('grad') as Grade | null) ?? undefined); (window as unknown as { __bmx: unknown }).__bmx = g.probe; }; go();
