import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mover, nextOf, screenNow, walker, ways, type Way } from './focus.ts';
import { gamepad, picture, take, taken } from './pad.ts';
import { playing } from './playing.ts';

const box = (x: number, y: number, w = 40, h = 40) => ({ left: x, top: y, right: x + w, bottom: y + h });
let down: number[] = [], axes = [0, 0, 0, 0];
const pad = () => ({ connected: true, mapping: 'standard', axes: [...axes], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: down.includes(i) ? 1 : 0 })) }) as unknown as Gamepad;
/** `el` lies there (happy-dom lays nothing out). */
const lay = (el: Element, x: number, y: number, w = 40, h = 40) => { el.getBoundingClientRect = () => ({ ...box(x, y, w, h), width: w, height: h, x, y, toJSON() {} }) as DOMRect; Object.defineProperty(el, 'offsetWidth', { value: w, configurable: true }); el.scrollIntoView = () => {}; };

beforeEach(() => { down = []; axes = [0, 0, 0, 0]; take(''); playing.by = 'pad'; vi.stubGlobal('navigator', { getGamepads: () => [pad()] }); gamepad(); });
afterEach(() => { document.body.innerHTML = ''; vi.unstubAllGlobals(); });

describe('the nearest button that way', () => {
    // a grid of three by two, a wide one under it, one by itself out to the right
    const grid = [box(0, 0), box(50, 0), box(100, 0), box(0, 50), box(50, 50), box(100, 50), box(0, 100, 140), box(300, 100)];
    it('in a grid, along the rows and columns', () => {
        const from = (i: number, way: Way) => { const others = grid.map((b, k) => (k === i ? null : b)); const l = others.flatMap((b, k) => (b ? [k] : [])); const n = nextOf(grid[i]!, l.map((k) => grid[k]!), way); return n < 0 ? -1 : l[n]; };
        expect([from(0, 'right'), from(1, 'right'), from(1, 'down'), from(4, 'up'), from(5, 'left')]).toEqual([1, 2, 4, 1, 4]);
        expect([from(4, 'down'), from(6, 'up'), from(6, 'right'), from(2, 'up'), from(0, 'left')]).toEqual([6, 4, 7, -1, -1]);
    });
});

it('a way held goes on, after a while', () => {
    const w = ways(), at = (t: number) => w(pad(), t, true);
    down = [13];
    expect([at(0), at(100), at(430), at(500), at(570)]).toEqual(['down', null, 'down', null, 'down']);
    down = []; axes = [0.9, 0.2, 0, 0];
    expect(at(600)).toBe('right');
    axes = [0.3, 0, 0, 0];
    expect(at(700)).toBe(null);
});

describe('a panel', () => {
    const open = (html: string) => { document.body.innerHTML = `<div class="hud"><section class="panel hud-menu">${html}</section></div>`; const root = document.querySelector('.hud-menu')!; lay(root, 0, 0, 200, 200); return root; };
    it('begins on its first button that isn\'t the one that closes it, moves, and presses', () => {
        const root = open('<button class="x">x</button><button id="a">a</button><button id="b">b</button>');
        lay(root.querySelector('.x')!, 100, 0); lay(root.querySelector('#a')!, 0, 50); lay(root.querySelector('#b')!, 50, 50);
        const step = walker(), said: string[] = [];
        for (const b of root.querySelectorAll('button')) b.addEventListener('click', () => said.push(b.id || 'x'));
        down = [0]; step(pad(), 0, 0.016);   // A opened it and is still held
        step(pad(), 20, 0.016);
        expect([said, document.activeElement?.id, taken.by]).toEqual([[], 'a', 'all']);
        expect(gamepad()).toBe(null);        // the town hears nothing
        down = []; step(pad(), 40, 0.016);
        down = [15]; step(pad(), 60, 0.016);
        down = [0]; step(pad(), 80, 0.016);
        expect(said).toEqual(['b']);
    });
    it('is closed by B as by Esc, and what is held is not pressed in the town', () => {
        open('<button>a</button>');
        const step = walker(), esc = vi.fn((e: KeyboardEvent) => { if (e.code === 'Escape') document.body.innerHTML = ''; });
        addEventListener('keydown', esc);
        step(pad(), 0, 0.016);
        down = [1]; step(pad(), 20, 0.016);
        expect([esc.mock.calls.length, screenNow(), playing.by]).toEqual([1, null, 'pad']);
        step(pad(), 40, 0.016);
        expect([taken.by, gamepad()]).toEqual(['', null]);
        down = [];
        expect(gamepad()).not.toBe(null);
        removeEventListener('keydown', esc);
    });
    it('moves a slider sideways, and writes in a field only when it is pressed', () => {
        const root = open('<input id="r" type="range" min="0" max="1" step="0.05" value="0.5"><input id="t" type="text">'), heard: number[] = [];
        const r = root.querySelector<HTMLInputElement>('#r')!, t = root.querySelector<HTMLInputElement>('#t')!;
        lay(r, 0, 0, 100, 10); lay(t, 0, 50, 100, 20);
        r.addEventListener('input', () => heard.push(Number(r.value)));
        const m = mover();
        m.begin(root, []); m.move(root, 'right', []); m.move(root, 'left', []); m.move(root, 'left', []);
        expect(heard.map((v) => Math.round(v * 100))).toEqual([55, 50, 45]);
        m.move(root, 'down', []);
        expect(document.activeElement).not.toBe(t);
        m.press(root, []);
        expect(document.activeElement).toBe(t);
        expect([m.leave(), m.leave()]).toEqual([true, false]);
    });
    it('that was drawn anew: one stays where one was', () => {
        const root = open('<button id="a"></button><button id="b"></button>');
        lay(root.querySelector('#a')!, 0, 0); lay(root.querySelector('#b')!, 0, 50);
        const m = mover(); m.begin(root, ['#b']);
        root.innerHTML = '<button id="c"></button><button id="d"></button>';
        lay(root.querySelector('#c')!, 0, 0); lay(root.querySelector('#d')!, 0, 52);
        m.stay(root);
        expect(document.activeElement?.id).toBe('d');
    });
});

it('one walks on beside the boards and the chat, whose buttons have the d-pad', () => {
    document.body.innerHTML = '<div class="hud"><section class="panel chat-panel"><button>a</button></section></div>';
    lay(document.querySelector('.panel')!, 0, 0); lay(document.querySelector('button')!, 0, 0);
    axes = [0, -1, 0, 0]; down = [12];
    walker()(pad(), 0, 0.016);
    expect([taken.by, gamepad()!.axes[1], gamepad()!.buttons.length]).toEqual(['buttons', -1, 0]);
});

it('the map: the stick moves it, A chooses under the cross, and then goes to the card\'s button', () => {
    document.body.innerHTML = '<div class="map"><button id="zoom">+</button></div>';
    const map = document.querySelector('.map')!, said: string[] = [];
    lay(map, 0, 0, 500, 500); lay(map.querySelector('#zoom')!, 400, 400);
    picture.by = { pan: (x, z) => said.push(`pan ${Math.sign(x)} ${Math.sign(z) || 0}`), zoom: (k) => said.push(k > 1 ? 'in' : 'out'), tap: () => {
        said.push('tap'); map.insertAdjacentHTML('beforeend', '<button class="map-go">dit</button>');
        const go = map.querySelector<HTMLElement>('.map-go')!; lay(go, 200, 300); go.addEventListener('click', () => said.push('dit'));
    } };
    const step = walker(); let t = 0; const at = (b: number[], a = [0, 0, 0, 0]) => { down = b; axes = a; step(pad(), t += 20, 0.02); };
    at([]); at([], [1, 0, 0, 0]); at([7]); at([0]);
    for (let i = 0; i < 8; i++) at([]);
    at([0]);
    expect(said).toEqual(['pan -1 0', 'in', 'tap', 'dit']);
    at([], [0, -1, 0, 0]); at([0]);   // moved on: A is the cross's again
    expect(said.slice(4)).toEqual(['pan 0 1', 'tap']);
    picture.by = null;
});

describe('a game\'s bar', () => {
    const open = (own = '') => { document.body.innerHTML = `<nav class="game-bar" ${own}><button class="gb-mic"></button><button class="gb-menu"></button><button class="gb-leave"></button></nav>`; const bar = document.querySelector('.game-bar')!; lay(bar, 0, 0, 200, 40); bar.querySelectorAll('button').forEach((b, i) => lay(b, i * 50, 0)); };
    it('is gone to with Start, and B or Start is back in the game, with no key pressed', () => {
        open();
        const step = walker(), key = vi.fn(); let t = 0;
        const press = (...b: number[]) => { down = b; step(pad(), t += 20, 0.016); step(pad(), t += 20, 0.016); down = []; step(pad(), t += 20, 0.016); gamepad(); };
        addEventListener('keydown', key);
        press(); expect(taken.by).toBe('');
        press(9); expect([taken.by, document.activeElement?.className]).toEqual(['all', 'gb-menu']);
        press(15); expect(document.activeElement?.className).toBe('gb-leave');
        press(1); expect(taken.by).toBe('');
        press(9); expect(taken.by).toBe('all');
        press(9); expect([taken.by, key.mock.calls.length]).toEqual(['', 0]);
        removeEventListener('keydown', key);
    });
    it('has the controller in the very frame Start goes down, so nothing held in the game is let go there', () => {
        open();
        const step = walker();
        step(pad(), 0, 0.016); gamepad();
        down = [7]; step(pad(), 20, 0.016); expect(gamepad()).not.toBe(null);
        down = [7, 9]; step(pad(), 40, 0.016);
        down = []; expect(gamepad()).toBe(null);
    });
    it('isn\'t, where Start is the game\'s own', () => {
        open('data-own-start=""');
        const step = walker();
        step(pad(), 0, 0.016); down = [9]; step(pad(), 20, 0.016); step(pad(), 40, 0.016);
        expect(taken.by).toBe('');
    });
});

it('what came up by itself hears nothing at once: one was playing', () => {
    document.body.innerHTML = '<div class="ct-end"><button class="ct-btn">Stäng</button></div>';
    const end = document.querySelector('.ct-end')!, b = document.querySelector('button')!, said = vi.fn(); lay(end, 0, 0); lay(b, 0, 0); b.addEventListener('click', said);
    const step = walker(), hit = (t: number) => { down = [0]; step(pad(), t, 0.016); down = []; step(pad(), t + 20, 0.016); };
    step(pad(), 0, 0.016); hit(200); expect(said).not.toHaveBeenCalled();
    hit(900); expect(said).toHaveBeenCalledTimes(1);
});

it('in the waiting room one begins on Starta, though the lobby is the same screen', () => {
    document.body.innerHTML = '<div class="gl"><button class="gl-main">Spela</button><button class="host">Ny match</button></div>';
    const gl = document.querySelector('.gl')!, put = () => gl.querySelectorAll('button').forEach((b, i) => lay(b, i * 100, 0)); lay(gl, 0, 0); put();
    const step = walker(); step(pad(), 0, 0.016);
    gl.innerHTML = '<i class="lb-me"></i><button class="lb-go">Starta</button><button class="wait">Vänta i stan</button>'; put();
    step(pad(), 20, 0.016); step(pad(), 40, 0.016);
    expect(document.activeElement!.className).toBe('lb-go');
});
