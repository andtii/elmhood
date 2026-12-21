// Local table workshop. No account, score submission or town required.
import { FLIPPERS, Flipper, TABLES } from '../games/flipper.ts';
import { DT, NO_PAD, type Pad } from '../games/types.ts';
import { ambienceBus } from '../../ambience/bus.ts';
import { pinballSound } from '../pinballSound.ts';
import { PinballView } from './view.ts';

const pad = { ...NO_PAD };
let prev = NO_PAD;
let game: Flipper, view: PinballView;
let ready = true;
const canvas = document.createElement('canvas');
function unlock() {
    const { ac, master } = ambienceBus();
    master.gain.value = .65;
    void ac.resume();
}
window.addEventListener('keydown', unlock, { once: true });
window.addEventListener('pointerdown', unlock, { once: true });
function play() {
    game = new Flipper(game.table, 42);
    game.onHit = pinballSound;
    ready = false;
}
function select(id: string) {
    ready = true;
    const table = TABLES[id]!;
    if (game?.table !== table) {
        view?.dispose();
        game = new Flipper(table, 42);
        view = new PinballView(game, canvas, play);
        document.querySelector('main')!.append(view.element);
    } else game = new Flipper(table, 42);
    document.querySelector('aside')!.textContent = table.objective;
    for (const b of document.querySelectorAll('nav button')) b.setAttribute('aria-pressed', String(b.id === id));
}
for (const table of FLIPPERS) {
    const b = document.createElement('button');
    b.textContent = table.title; b.id = table.id;
    b.addEventListener('click', () => { select(table.id); location.hash = table.id; b.blur(); });
    document.querySelector('nav')!.append(b);
}
function readTable() {
    const selected = FLIPPERS.find(d => d.id === location.hash.slice(1));
    const id = selected?.id ?? 'mockeln';
    if (game?.table.id !== id) select(id);
}
window.addEventListener('hashchange', readTable);
readTable();
function press(k: keyof Pad, state: boolean) {
    if (state && (ready || game.over) && k === 'down') play();
    pad[k] = state;
}
for (const b of document.querySelectorAll<HTMLButtonElement>('footer button')) {
    b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); press(b.id as keyof Pad, true); });
    b.addEventListener('lostpointercapture', () => press(b.id as keyof Pad, false));
}
const keys: Record<string, keyof Pad> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'down', Space: 'down', Enter: 'down' };
function key(e: KeyboardEvent) {
    if ((ready || game.over) && (e.code === 'Space' || e.code === 'Enter')) {
        e.preventDefault();
        if (e.type === 'keydown' && !e.repeat) play();
        return;
    }
    if (e.code === 'KeyC' && e.type === 'keydown' && !e.repeat) view.toggleCamera();
    const k = keys[e.code];
    if (k) { e.preventDefault(); press(k, e.type === 'keydown'); }
}
window.addEventListener('keydown', key);
window.addEventListener('keyup', key);
window.addEventListener('blur', () => Object.assign(pad, NO_PAD));
let last = performance.now(), acc = 0;
function frame(now: number) {
    acc += Math.min(.1, (now - last) / 1000) * (ready || game.over ? 1 : view.playbackRate); last = now;
    while (acc >= DT) {
        if (ready) {
            game.step(game.bot(), NO_PAD);
            if (game.over) game = new Flipper(game.table, 42);
        } else game.step(pad, { ...NO_PAD, left: pad.left && !prev.left, right: pad.right && !prev.right });
        prev = { ...pad }; acc -= DT;
    }
    view.draw(game, now / 1000, ready ? 'ready' : game.over ? 'over' : 'play', '', acc);
    requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
