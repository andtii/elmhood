// A place's station (`places` in station.json): chosen only where a game says the player is (`atPlace`),
// and back to what played before it when they leave. Everywhere stations work as before.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RadioManifest, RadioStation } from '@elmhood/protocol';

const st = (id: string, places?: string[]): RadioStation =>
    ({ id, name: id, freq: '1', color: '#000', dj: '', ads: false, clock: ['song'], clips: {}, report: 0, songs: [], ...(places ? { places } : {}) });
const manifest: RadioManifest = { v: 1, ads: [], adSeconds: 0, adGap: 0, stations: [st('mockeln'), st('sport', ['paradisfjallet']), st('kallaren')] };

async function fresh(saved?: object) {
    vi.resetModules();
    localStorage.clear();
    if (saved) localStorage.setItem('elmhood:radio', JSON.stringify(saved));
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(manifest))));
    const s = await import('./store.ts');
    await s.loadManifest();
    return s;
}
const kept = () => JSON.parse(localStorage.getItem('elmhood:radio') ?? '{}');

describe('a station heard only at its places', () => {
    beforeEach(() => vi.unstubAllGlobals());

    it('is not offered in town: not in the list, Y passes it, a tap on it does nothing', async () => {
        const s = await fresh();
        expect(s.openStations().map((x) => x.id)).toEqual(['mockeln', 'kallaren']);
        const seen: string[] = [];
        for (let i = 0; i < 4; i++) { await s.nextStation(); seen.push(s.radio.station); }
        expect(seen).toEqual(['mockeln', 'kallaren', '', 'mockeln']);
        s.tune('sport');
        expect(s.radio.station).toBe('mockeln');
        expect(s.openById('sport')).toBeNull();
    });

    it('is offered at its place, first in the wheel, and leaving goes back to what played before', async () => {
        const s = await fresh();
        s.tune('kallaren');
        const leave = s.atPlace('paradisfjallet');
        expect(s.openStations().map((x) => x.id)).toEqual(['sport', 'mockeln', 'kallaren']);
        s.tune('sport');
        expect(s.radio.station).toBe('sport');
        expect(kept()).toMatchObject({ station: 'sport', before: 'kallaren' });
        leave();
        expect(s.radio.station).toBe('kallaren');
        expect(kept()).toMatchObject({ station: 'kallaren', before: '' });
        leave();   // once only
        expect(s.radio.station).toBe('kallaren');
    });

    it('from off, leaving turns it off again; another place leaves it playing', async () => {
        const s = await fresh();
        const a = s.atPlace('paradisfjallet'), b = s.atPlace('paradisfjallet');
        s.tune('sport');
        a();
        expect(s.radio.station).toBe('sport');   // still at the place (another holder)
        b();
        expect(s.radio.station).toBe('');
    });

    it('a saved choice of it, away from the place, gives way at load to what was on before', async () => {
        expect((await fresh({ station: 'sport', before: 'mockeln' })).radio.station).toBe('mockeln');
        expect((await fresh({ station: 'sport' })).radio.station).toBe('');
        expect((await fresh({ station: 'kallaren' })).radio.station).toBe('kallaren');
        expect((await fresh({ station: 'gone' })).radio.station).toBe('');
    });

    it('choosing an everywhere station at the place forgets the one before', async () => {
        const s = await fresh();
        s.tune('kallaren');
        const leave = s.atPlace('paradisfjallet');
        s.tune('sport');
        s.tune('mockeln');
        leave();
        expect(s.radio.station).toBe('mockeln');
    });

    it('comes on again by itself when the player is back, until they choose another or turn it off there', async () => {
        const s = await fresh();
        const back = async () => { const l = s.atPlace('paradisfjallet'); await s.loadManifest(); await Promise.resolve(); return l; };
        (await back())();
        expect(s.radio.station).toBe('');            // never chosen: never by itself
        let leave = await back();
        s.tune('sport'); leave();
        expect(s.radio.station).toBe('');
        s.tune('kallaren');                          // another in town meanwhile
        leave = await back();
        expect(s.radio.station).toBe('sport');
        leave();
        expect(s.radio.station).toBe('kallaren');
        leave = await back();
        s.tune(''); leave();                         // turned off at the place
        leave = await back();
        expect(s.radio.station).toBe('');
        leave();
    });

    it('is there with a board or a BMX, for a while after it is left, and nowhere else', async () => {
        const s = await fresh(), { boardUi } = await import('../skateboard/ui.ts'), { boardRadio, AFTER } = await import('../skateboard/radio.ts');
        vi.useFakeTimers();
        const tick = () => vi.advanceTimersByTimeAsync(0), stop = boardRadio();
        await tick(); expect(s.radio.here).toEqual([]);
        boardUi.kind = 'long'; boardUi.riding = true; await tick(); expect(s.radio.here).toEqual(['skate']);
        boardUi.riding = false; await tick(); await vi.advanceTimersByTimeAsync(AFTER - 100); expect(s.radio.here).toEqual(['skate']);
        boardUi.kind = 'bmx'; boardUi.riding = true; await tick(); expect(s.radio.here).toEqual(['bmx']);
        await vi.advanceTimersByTimeAsync(AFTER * 2); expect(s.radio.here).toEqual(['bmx']);
        boardUi.riding = false; boardUi.carrying = true; await tick(); await vi.advanceTimersByTimeAsync(AFTER * 2); expect(s.radio.here).toEqual(['bmx']);
        boardUi.carrying = false; await tick(); await vi.advanceTimersByTimeAsync(AFTER + 1); expect(s.radio.here).toEqual([]);
        stop(); vi.useRealTimers();
    });
});
