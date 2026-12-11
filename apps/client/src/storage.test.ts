import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { load, loadJson, save, saveJson } from './storage.ts';

beforeEach(() => { localStorage.clear(); vi.resetModules(); });
afterEach(() => { vi.unstubAllGlobals(); });

const refused = () => { throw new DOMException('The operation is insecure.', 'SecurityError'); };
/** A browser that refuses localStorage: as a property that throws, or as methods that do. */
const block = () => vi.stubGlobal('localStorage', { getItem: refused, setItem: refused, removeItem: refused });

test('what is saved is in localStorage, as it is', () => {
    save('elmhood:name', 'Ann');
    expect(localStorage.getItem('elmhood:name')).toBe('Ann');
    expect(load('elmhood:name')).toBe('Ann');
    save('elmhood:name', null);
    expect(load('elmhood:name')).toBe(null);
    saveJson('elmhood:radio', { station: 'x' });
    expect(localStorage.getItem('elmhood:radio')).toBe('{"station":"x"}');
    expect(loadJson('elmhood:radio')).toEqual({ station: 'x' });
});

test('JSON that is missing or broken reads as null', () => {
    expect(loadJson('elmhood:radio')).toBe(null);
    localStorage.setItem('elmhood:radio', '{"stat');
    expect(loadJson('elmhood:radio')).toBe(null);
});

test('without localStorage things are remembered until the page is closed', () => {
    block();
    expect(load('a')).toBe(null);
    save('a', '1');
    expect(load('a')).toBe('1');
    save('a', null);
    expect(load('a')).toBe(null);
});

test('a full localStorage: the new value counts, also over an old one', () => {
    const real = localStorage;
    real.setItem('b', 'old');
    vi.stubGlobal('localStorage', { getItem: (k: string) => real.getItem(k), setItem: refused, removeItem: refused });
    save('b', 'new');
    expect(load('b')).toBe('new');
    save('b', null);
    expect(load('b')).toBe(null);
});

test('the game loads without localStorage: the name, the place, the HUD, the look and the notes', async () => {
    block();
    const { hud, savePosition, resetPosition } = await import('./state.ts');
    expect(hud.name).toBe('');
    savePosition();
    resetPosition();
    const { view, setCalm } = await import('./hud/view.ts');
    expect(view.calmOn).toBe(true);
    setCalm(false);
    const { savedLook, saveLook, DEFAULT_LOOK } = await import('./kuller/look.ts');
    saveLook(DEFAULT_LOOK);
    expect(savedLook()).toEqual(DEFAULT_LOOK);
    // one token for the whole visit, or your own notes wouldn't be yours
    const { myToken, isMine } = await import('./hall/notes.ts');
    expect(myToken()).toBe(myToken());
    expect(isMine('x')).toBe(false);
});
