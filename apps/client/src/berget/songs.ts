// Paradisfjället's own radio channel: the songs it plays, in an order of chance for each player, round and round. The files lie
// where the radio's songs lie: data/radio/songs/ in dev (never committed), the R2 bucket on elmhood.com
// (`pnpm radio upload`), both at /radio/songs/. To change the music, change this list.
export type Song = { file: string; title: string; artist: string };
export const CHANNEL = 'Radio Paradisfjället';
/** For now one song of Källaren's, to test with: the mountain's own come later. */
export const SONGS: Song[] = [
    { file: 'kallaren-15-4cf84cef98.mp3', title: 'DG4', artist: 'Trinet' },
];
