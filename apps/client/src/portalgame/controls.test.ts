// @vitest-environment happy-dom
import { expect, it } from 'vitest';
import { listen } from './controls.ts';

it('keeps the keys pressed in the game from the town, but lets it hear one let go: W is down as one walks in', () => {
    const town = new Set<string>(), key = (type: string, code: string) => document.body.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
    addEventListener('keydown', (e) => { town.add(e.code); });
    addEventListener('keyup', (e) => { town.delete(e.code); });
    key('keydown', 'KeyW');
    const game = listen<'ahead', never>({ hold: { KeyW: 'ahead' }, press: {}, pad: [], on: () => {} });
    key('keyup', 'KeyW');
    expect([...town]).toEqual([]);
    key('keydown', 'KeyW');
    expect([...game.held]).toEqual(['ahead']);
    expect([...town]).toEqual([]);
    key('keyup', 'KeyW');
    expect([...game.held]).toEqual([]);
    game.close();
});
