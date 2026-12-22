// The keys a notice board shares with the rest of the game (R the hands, Enter the search, Esc the open
// panel): one press does one thing, whichever of them was drawn first.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'sigx';
import { NOTE_COLOURS, type Note } from '@elmhood/protocol';
import { HallHud } from './HallHud.tsx';
import { drag, hallUi, notes } from './notes.ts';
import { TownMap } from '../map/Map.tsx';
import { mapState, mapToggle } from '../map/store.ts';
import { Search, searchUi } from '../search/Search.tsx';
import { CalmWatch } from '../hud/Calm.tsx';
import { openPanel, panels } from '../hud/panels.ts';

const note: Note = { id: 'n1', board: 'b', text: 'hej', author: 'Ann', colour: NOTE_COLOURS[0], u: 0.2, v: 0.5, tilt: 0, mentions: [], at: 1 };
let root: HTMLElement;
const draw = (hallFirst: boolean) => {
    vi.stubGlobal('fetch', async () => new Response('{}', { status: 503 }));
    localStorage.setItem('elmhood:notes:mine', JSON.stringify(['n1']));
    notes.list = [note];
    root = document.body.appendChild(document.createElement('div'));
    render(hallFirst ? <div><HallHud /><TownMap /><Search /><CalmWatch /></div> : <div><CalmWatch /><Search /><TownMap /><HallHud /></div>, root);
};
const press = (code: string, more: KeyboardEventInit = {}) =>
    document.body.dispatchEvent(new KeyboardEvent('keydown', { code, key: code.startsWith('Key') ? code.slice(3).toLowerCase() : code, bubbles: true, cancelable: true, ...more }));
const lift = () => { hallUi.reading = 'n1'; press('KeyR'); drag.u = 0.7; };
const at = () => notes.list[0]!.u;

afterEach(() => {
    mapToggle.fn?.(false);
    render(null as never, root);
    root.remove();
    Object.assign(hallUi, { moving: '', reading: '', writing: false });
    openPanel('');
    vi.unstubAllGlobals();
});

describe.each([['the board', true], ['the others', false]])('%s drawn first', (_, hallFirst) => {
    it('R lifts your note and puts it down, and the hands hear nothing of it', () => {
        draw(hallFirst);
        const others = vi.fn();
        window.addEventListener('keydown', others);
        lift();
        expect(hallUi.moving).toBe('n1');
        press('KeyR', { repeat: true });            // still held: the note stays in the hand
        expect(hallUi.moving).toBe('n1');
        press('KeyR');
        expect([hallUi.moving, at()]).toEqual(['', 0.7]);
        expect(others).not.toHaveBeenCalled();
        press('KeyR');                              // no note in sight: R is the hands' again
        expect(others).toHaveBeenCalledOnce();
        window.removeEventListener('keydown', others);
    });

    it('M is the map, also in front of your own note', () => {
        draw(hallFirst);
        hallUi.reading = 'n1';
        press('KeyM');
        expect([hallUi.moving, mapState.open]).toEqual(['', true]);
        press('KeyM');
        expect(mapState.open).toBe(false);
        lift();
        press('KeyM');                              // not with the note in the hand
        expect([hallUi.moving, mapState.open]).toEqual(['n1', false]);
    });

    it('Enter puts it down, and the search stays shut, also while the key is held', () => {
        draw(hallFirst);
        lift();
        press('Enter');
        press('Enter', { repeat: true });
        expect([hallUi.moving, at(), searchUi.isOpen()]).toEqual(['', 0.7, false]);
    });

    it('Esc puts it back, and the open panel stays', () => {
        draw(hallFirst);
        openPanel('radio');
        lift();
        press('Escape');
        expect([hallUi.moving, at(), panels.open]).toEqual(['', 0.2, 'radio']);
    });

    it('the map, open in front of the board, has the keys to itself', () => {
        draw(hallFirst);
        mapToggle.fn!(true);
        hallUi.reading = 'n1';
        press('KeyR');
        expect([hallUi.moving, mapState.open]).toEqual(['', true]);
    });

    it('away from the boards each key does what it did', () => {
        draw(hallFirst);
        press('KeyM');
        expect(mapState.open).toBe(true);
        press('KeyM');
        openPanel('radio');
        press('Escape');
        expect([mapState.open, panels.open]).toEqual([false, '']);
        press('Enter');
        expect(searchUi.isOpen()).toBe(true);
    });
});
