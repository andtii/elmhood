import { describe, expect, it } from 'vitest';
import type { RadioManifest, RadioSong } from '@elmhood/protocol';
import { clock, coverStyle, fold, listSub, playlists, search, shade, tracksOf } from './library.ts';
import { emptyQueue, enqueue, next, nextRepeat, playList, playNext, prev, prune, setShuffle, shuffled, upcoming, type Queue } from './queue.ts';

const song = (id: string, title: string, artist: string, extra: Partial<RadioSong> = {}): RadioSong =>
    ({ id, title, artist, dur: 200, file: `${id}.mp3`, tags: [], ...extra });
const station = (id: string, name: string, color: string, songs: RadioSong[]) =>
    ({ id, name, freq: '1', color, dj: 'X', ads: false, clock: [], clips: {}, report: 10, songs });
const manifest: RadioManifest = {
    v: 1, ads: [], adSeconds: 0, adGap: 0,
    stations: [
        station('mockeln', 'Möckeln FM', '#C9503A', [
            song('m-1', 'Sommarnatt vid Möckeln', 'Kvällsbandet', { tags: ['summer', 'party'] }),
            song('m-2', 'Sista tåget till Malmö', 'Linnea Vass', { tags: ['night', 'slow'], also: ['kallaren'], album: 'Perrongen' }),
            song('m-3', 'Tvåsteg', 'Kvällsbandet', { tags: ['party'], dur: 3700 }),
        ]),
        station('kallaren', 'Källaren', '#7E5BC9', [song('k-1', 'Betongen', 'Spår Tre', { tags: ['night'], album: 'Perrongen' })]),
        station('pendel', 'Pendel 104', '#3D8AC9', []),
    ],
} as unknown as RadioManifest;

describe('the library', () => {
    const tracks = tracksOf(manifest, false);

    it("has the songs of a place's station (`places`) only for an admin, and never a list of the station", () => {
        const m = { ...manifest, stations: [...manifest.stations, { ...station('sport', 'Sport', '#E8622C', [song('s-1', 'Fart', 'X')]), places: ['paradisfjallet'] }] };
        const all = tracksOf(m, false);
        expect(playlists(m, all, []).find((l) => l.id === 'all')!.tracks.map((t) => t.id)).toEqual(['m-1', 'm-2', 'm-3', 'k-1']);
        expect(playlists(m, all, ['s-1']).find((l) => l.id === 'liked')!.tracks).toEqual([]);
        expect(playlists(m, all, []).some((l) => l.id === 'artist:X')).toBe(false);
        expect(search(m, all, 'fart')).toEqual([]);
        const ts = tracksOf(m, true), ls = playlists(m, ts, []);
        expect(ls.find((l) => l.id === 'all')!.tracks.map((t) => t.id)).toEqual(['m-1', 'm-2', 'm-3', 'k-1', 's-1']);
        expect(ls.some((l) => l.id === 'station:sport' || l.name === 'Sport')).toBe(false);
        expect(search(m, ts, 'fart').map((t) => t.id)).toEqual(['s-1']);
    });

    it('has every song once, with the stations that play it', () => {
        expect(tracks.map((t) => t.id)).toEqual(['m-1', 'm-2', 'm-3', 'k-1']);
        expect(tracks[1].stations).toEqual(['mockeln', 'kallaren']);
        expect(tracks[3].color).toBe('#7E5BC9');
    });

    it('makes playlists of stations, moods, artists and albums, and none of one song or none', () => {
        const ls = playlists(manifest, tracks, ['k-1', 'gone']);
        const byId = new Map(ls.map((l) => [l.id, l.tracks.map((t) => t.id)]));
        expect(byId.get('all')).toEqual(['m-1', 'm-2', 'm-3', 'k-1']);
        expect(byId.get('liked')).toEqual(['k-1']);
        expect(byId.get('station:kallaren')).toEqual(['m-2', 'k-1']);
        expect(byId.has('station:pendel')).toBe(false);
        expect(byId.get('mood:party')).toEqual(['m-1', 'm-3']);
        expect(byId.get('mood:night')).toEqual(['m-2', 'k-1']);
        expect(byId.has('mood:summer')).toBe(false);
        expect(byId.get('artist:Kvällsbandet')).toEqual(['m-1', 'm-3']);
        expect(byId.get('album:Perrongen')).toEqual(['m-2', 'k-1']);
        expect(ls.find((l) => l.id === 'liked')!.sub).toBe('1 låt · 3 min');
        expect(playlists(manifest, tracks, []).find((l) => l.id === 'liked')!.tracks).toEqual([]);
    });

    it('says how long a list is', () => {
        expect(listSub(tracks)).toBe('4 låtar · 1 h 12 min');
        expect(listSub(tracks.slice(0, 2))).toBe('2 låtar · 7 min');
        expect(clock(227.9)).toBe('3:47');
        expect(clock(-1)).toBe('0:00');
    });

    it('finds songs without accents, by title first, every word', () => {
        expect(fold('  Sista  TÅGET Malmö ')).toBe('sista taget malmo');
        expect(search(manifest, tracks, 'malmo').map((t) => t.id)).toEqual(['m-2']);
        expect(search(manifest, tracks, 'kvallsbandet').map((t) => t.id)).toEqual(['m-1', 'm-3']);
        expect(search(manifest, tracks, 'källaren').map((t) => t.id)).toEqual(['m-2', 'k-1']);
        expect(search(manifest, tracks, 'natt').map((t) => t.id)).toEqual(['m-1', 'm-2', 'k-1']);
        expect(search(manifest, tracks, 'spår').map((t) => t.id)).toEqual(['k-1']);
        expect(search(manifest, tracks, 't').map((t) => t.id)).toEqual(['m-3', 'm-1', 'm-2', 'k-1']);
        expect(search(manifest, tracks, 'fest två').map((t) => t.id)).toEqual(['m-3']);
        expect(search(manifest, tracks, '  ')).toEqual([]);
    });

    it('draws a steady cover for a song without a picture', () => {
        expect(coverStyle('m-1', '#C9503A')).toBe(coverStyle('m-1', '#C9503A'));
        expect(new Set(['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((x) => coverStyle(x, '#336699').split('(')[0])).size).toBeGreaterThan(2);
        expect(shade('#808080', -0.5)).toBe('#404040');
        expect(shade('#000000', 1)).toBe('#ffffff');
    });
});

describe('the queue', () => {
    const ids = ['a', 'b', 'c', 'd'];
    const walk = (q: Queue | null, n: number) => {
        const out: (string | null)[] = [];
        for (let i = 0; i < n && q; i++) { q = next(q, true); out.push(q?.current ?? null); }
        return out;
    };

    it('plays a list from a song, then stops at its end', () => {
        const q = playList(emptyQueue(), 'all', ids, 'b');
        expect(q.current).toBe('b');
        expect(walk(q, 3)).toEqual(['c', 'd', null]);
    });

    it('repeats the list, or one song when it ends by itself (but next skips on)', () => {
        const q = { ...playList(emptyQueue(), 'all', ids, 'c'), repeat: 'all' as const };
        expect(walk(q, 3)).toEqual(['d', 'a', 'b']);
        const one = { ...q, repeat: 'one' as const };
        expect(next(one, true)!.current).toBe('c');
        expect(next(one, false)!.current).toBe('d');
        expect(nextRepeat('off')).toBe('all');
        expect(nextRepeat('all')).toBe('one');
        expect(nextRepeat('one')).toBe('off');
    });

    it('shuffles every song once, the chosen one first, and the same for the same seed', () => {
        const q = playList({ ...emptyQueue(), shuffle: true }, 'all', ids, 'c', 7);
        expect(q.order[0]).toBe('c');
        expect([...q.order].sort()).toEqual(ids);
        expect(playList({ ...emptyQueue(), shuffle: true }, 'all', ids, 'c', 7).order).toEqual(q.order);
        expect(shuffled(ids, 3)).toEqual(shuffled(ids, 3));
        expect([...shuffled(ids, 3)].sort()).toEqual(ids);
    });

    it('turning shuffle on keeps the song playing and shuffles the rest after it; off puts the list back in order', () => {
        const q = playList(emptyQueue(), 'all', ids, 'b');
        const on = setShuffle(q, true, 5);
        expect(on.order[0]).toBe('b');
        expect(on.at).toBe(0);
        const off = setShuffle(on, false);
        expect(off.order).toEqual(ids);
        expect(off.order[off.at]).toBe('b');
    });

    it('plays queued songs before the list goes on, "play next" before the queue', () => {
        let q = playList(emptyQueue(), 'all', ids, 'a');
        q = enqueue(q, 'x');
        q = enqueue(q, 'y');
        q = playNext(q, 'z');
        expect(upcoming(q, 5)).toEqual({ queued: ['z', 'x', 'y'], list: ['b', 'c'] });
        expect(walk(q, 5)).toEqual(['z', 'x', 'y', 'b', 'c']);
    });

    it('goes back a song, or starts this one again a few seconds in', () => {
        const q = playList(emptyQueue(), 'all', ids, 'c');
        expect(prev(q, 1)!.current).toBe('b');
        expect(prev(q, 10)).toBeNull();
        expect(prev(playList(emptyQueue(), 'all', ids, 'a'), 0)).toBeNull();
        expect(prev({ ...playList(emptyQueue(), 'all', ids, 'a'), repeat: 'all' }, 0)!.current).toBe('d');
        // from a queued song back to the list's song it came after
        const queued = next(enqueue(q, 'x'), false)!;
        expect(queued.current).toBe('x');
        expect(prev(queued, 0)!.current).toBe('c');
    });

    it('drops songs the library no longer has', () => {
        const q = enqueue(playList(emptyQueue(), 'all', ids, 'c'), 'gone');
        const p = prune(q, (id) => id !== 'b' && id !== 'gone');
        expect(p.order).toEqual(['a', 'c', 'd']);
        expect(p.order[p.at]).toBe('c');
        expect(p.upNext).toEqual([]);
        expect(p.current).toBe('c');
    });
});
