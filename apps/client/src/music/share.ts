// A link to a song (`/?song=<id>`): made to be shared or copied from the music player, and read when
// the page opens with one. It holds the song's id and nothing about who shared it, and the player's
// own device sends it, if they choose to: the game posts nothing anywhere. Tested in share.test.ts.
import { shareLink } from '../share/link.ts';
import type { Track } from './library.ts';

/** The link to song `id` at `origin`. */
export const songLink = (origin: string, id: string) => `${origin}/?song=${encodeURIComponent(id)}`;

/** The song a page's address asks for ('' none), and the address without it. */
export function songIn(href: string): { id: string; rest: string } {
    const url = new URL(href), id = url.searchParams.get('song') ?? '';
    url.searchParams.delete('song');
    return { id: id.slice(0, 100), rest: url.toString() };
}

/** What to say of it (share/link.ts). */
export const shareSong = (t: Track, sheet?: boolean): Promise<string> =>
    shareLink({ title: t.title, text: `Lyssna på ${t.title} med ${t.artist} i Elmhood`, url: songLink(location.origin, t.id) }, 'Länken till låten är kopierad', sheet);
