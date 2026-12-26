// What "Lyssningar" lists: each counted song with its name, artist and station from the radio's
// manifest, the most played first. A song the manifest no longer has is listed by its id.
import { ranked, type PlayCount, type RadioManifest } from '@elmhood/protocol';

export type PlayRow = PlayCount & { title: string; artist: string; station: string };

export function playRows(counts: PlayCount[], manifest: RadioManifest | null): PlayRow[] {
    const names = new Map<string, { title: string; artist: string; station: string }>();
    for (const st of manifest?.stations ?? []) for (const s of st.songs) if (!names.has(s.id)) names.set(s.id, { title: s.title, artist: s.artist, station: st.name });
    return ranked(counts).map((c) => ({ ...c, ...(names.get(c.song) ?? { title: c.song, artist: '', station: '' }) }));
}
