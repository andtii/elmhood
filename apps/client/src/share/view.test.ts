import { afterEach, expect, it, vi } from 'vitest';
import { me } from '../state.ts';
import { said } from '../hud/say.ts';
import { fromUrl } from '../search/index.ts';
import { shareView, viewLink } from './view.ts';

afterEach(() => { vi.unstubAllGlobals(); history.replaceState(null, '', '/'); said.line = ''; });

it('the link holds the place and the look, and nothing else of the address; opened, it goes there and looks that way', async () => {
    const writeText = vi.fn(async (_: string) => {});
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    history.replaceState(null, '', '/?probe=1&token=secret&at=x#y');
    me.position.set(-12.34, 150, 56.78); me.yaw = 1.234; me.pitch = 0.4;
    await shareView();
    const url = writeText.mock.calls[0]![0];
    expect(url).toBe(`${location.origin}/?pos=-12.3,56.8,1.23,0.40`);
    expect(said.line).toBe('Länken är kopierad');
    history.replaceState(null, '', url);
    expect(await fromUrl()).toMatchObject({ x: -12.3, z: 56.8, yaw: 1.23, pitch: 0.4 });
    // one from before: straight on, as ever
    history.replaceState(null, '', '/?pos=74,-60');
    const old = await fromUrl();
    expect(old).toMatchObject({ x: 74, z: -60, yaw: 0 });
    expect(old!.pitch).toBeUndefined();
    expect(viewLink('https://elmhood.com/', { x: 1, z: 2 })).toBe('https://elmhood.com/?pos=1.0,2.0');
});
