// The music of a game with a station of its own: the songs of the radio station that names the game among its
// `places` (town/radio/stations/<id>/station.json; today Sport), in an order of chance for each player, round and
// round. Another sport gets the same music by its place's name in that list and `startMusic('<place>')`.
// Small and without the game, so the portal has it ready: it starts on the very press that opens the game (a
// browser lets a page sound only from a press), while the rest loads. Fetch the manifest ahead (`loadManifest`).
import { songSrc, stationAt, type RadioSong as Song, type RadioStation } from '@elmhood/protocol';
import { ambienceBus } from '../ambience/bus.ts';
import { shuffled } from '../music/queue.ts';
import { Deck, unlockDecks } from '../radio/deck.ts';
import { loadManifest, radio } from '../radio/store.ts';
import { load, save } from '../storage.ts';

const KEY = 'elmhood:fjallet-volym';
export type Music = { /** the station's name and number, '' until it is known */ channel(): string; song(): Song | null; next(): void; volume: number; setVolume(v: number): void; /** lower while `on`, or to a share of itself (0..1) */ duck(on: boolean | number): void; playing(): boolean; stop(): void };

/** The songs in an order of chance, each player's own; the one just heard (`last`) isn't first, so none plays twice running. */
export function mixed(songs: readonly Song[], last: Song | null, seed: number): Song[] {
    const out = shuffled(songs, seed); if (out.length > 1 && out[0] === last) out.push(out.shift()!); return out;
}

/** `kept`: where how loud it is is kept, a game's own key when it has a volume of its own. */
export function startMusic(place: string, kept = KEY): Music {
    let station: RadioStation | null = null, songs: readonly Song[] = [];
    // the radio's own song player: it asks again for a file that didn't come, and plays at the next press when refused
    const { ac, direct } = ambienceBus(), out = ac.createGain(), deck = new Deck(ac, out), el = deck.el, mix = (last: Song | null) => mixed(songs, last, Math.floor(Math.random() * 2 ** 32)); let list: Song[] = [], i = 0, volume = Math.min(1, Math.max(0, Number(load(kept) ?? 0.7) || 0)), low = 1, level = volume, over = false, bad = 0, raf = 0;
    // out by the town's sound switch, which the bar's button turns (games/GameBar.tsx)
    out.gain.value = volume; out.connect(direct); if (ac.state !== 'running') void ac.resume();
    const put = () => { const s = list[i]; if (s) { deck.load(songSrc(s.file)); deck.play(); } };
    const next = () => { if (!deck.src || !list.length) return; if (++i >= list.length) { list = mix(list[i - 1]!); i = 0; } put(); };
    el.addEventListener('ended', next);
    el.addEventListener('playing', () => { bad = 0; });
    // a file that isn't there: the next one, but not round and round for ever
    el.addEventListener('error', () => { if (!over && deck.src && songs.length > 1 && ++bad <= songs.length) next(); });
    // paused by the device (a call): on at the next press
    el.addEventListener('pause', () => { if (!over && !el.ended) deck.refused = true; });
    const ease = () => { if (over) return; raf = requestAnimationFrame(ease); level += (volume * low - level) * 0.08; out.gain.value = Math.min(1, Math.max(0, level)); };
    // the list of stations is here since the portal was near; if not, the press unlocks the deck and the song comes with it
    const begin = () => { station = over || !radio.manifest ? null : stationAt(radio.manifest.stations, place); if (station) { songs = station.songs; list = mix(null); put(); } };
    if (radio.manifest) begin(); else void loadManifest().then(begin);
    ease(); const settle = unlockDecks([deck]);
    return {
        channel: () => (station ? `${station.name} ${station.freq}` : ''), song: () => list[i] ?? null, next, get volume() { return volume; }, setVolume(v) { volume = v; save(kept, String(v)); }, duck(on) { low = typeof on === 'number' ? on : on ? 0.35 : 1; }, playing: () => !el.paused,
        stop() { over = true; cancelAnimationFrame(raf); settle(); deck.dispose(); out.disconnect(); },
    };
}
