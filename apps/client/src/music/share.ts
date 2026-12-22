// A link to a song (`/?song=<id>`): made to be shared or copied from the music player, and read when
// the page opens with one. It holds the song's id and nothing about who shared it, and the player's
// own device sends it, if they choose to: the game posts nothing anywhere. Tested in share.test.ts.
import { TOUCH } from '../device.ts';
import { copy } from '../copy.ts';
import type { Track } from './library.ts';

/** The link to song `id` at `origin`. */
export const songLink = (origin: string, id: string) => `${origin}/?song=${encodeURIComponent(id)}`;

/** The song a page's address asks for ('' none), and the address without it. */
export function songIn(href: string): { id: string; rest: string } {
    const url = new URL(href), id = url.searchParams.get('song') ?? '';
    url.searchParams.delete('song');
    return { id: id.slice(0, 100), rest: url.toString() };
}

/** Hands the song's link to the device's own share sheet on a phone or a tablet (`sheet`), else puts it
 *  on the clipboard. What to say of it: '' when the sheet did it, or was closed. */
export async function shareSong(t: Track, sheet = TOUCH && !!navigator.share): Promise<string> {
    const url = songLink(location.origin, t.id);
    if (sheet) {
        try { await navigator.share({ title: t.title, text: `Lyssna på ${t.title} med ${t.artist} i Elmhood`, url }); return ''; }
        catch (e) { if ((e as Error).name === 'AbortError') return ''; }
    }
    return (await copy(url)) ? 'Länken till låten är kopierad' : 'Det gick inte att kopiera länken';
}
