// What the townsfolk can say and the sounds around them: town/folk/manifest.json (written by
// `pnpm folk manifest`), served at /folk/. Fetched once, the first time somebody is near enough to hear.

export type FolkManifest = {
    v: 1;
    voices: { id: string; sex: 'f' | 'm'; age: 'young' | 'mid' | 'old'; lines: Record<string, [string, number][]> }[];
    sfx: Record<string, [string, number][]>;
    loops: string[];
};

export const folk = { manifest: null as FolkManifest | null, failed: false };
let loading: Promise<FolkManifest | null> | null = null;

export function loadFolk(): Promise<FolkManifest | null> {
    loading ??= fetch('/folk/manifest.json').then((r) => (r.ok ? r.json() : null)).then((m: FolkManifest | null) => {
        if (m?.v !== 1) { folk.failed = true; return null; }
        folk.manifest = m;
        return m;
    }).catch(() => { folk.failed = true; return null; });
    return loading;
}

/** The last clip each voice and category gave: not the same one twice running. */
const lastOf = new Map<string, string>();

function pick(list: [string, number][] | undefined, key: string, r: () => number): [string, number] | null {
    if (!list?.length) return null;
    let i = Math.floor(r() * list.length);
    if (list.length > 1 && list[i]![0] === lastOf.get(key)) i = (i + 1) % list.length;
    lastOf.set(key, list[i]![0]);
    return list[i]!;
}

/** A line in `cat` for voice `v` (an index; any voice that has the category if this one doesn't): its url and length. */
export function line(m: FolkManifest, v: number, cat: string, r: () => number = Math.random): { url: string; dur: number } | null {
    for (let k = 0; k < m.voices.length; k++) {
        const voice = m.voices[(v + k) % m.voices.length]!, got = pick(voice.lines[cat], `${voice.id}|${cat}`, r);
        if (got) return { url: `/folk/voice/${voice.id}/${got[0]}.mp3`, dur: got[1] };
    }
    return null;
}

/** A take of sound `cat`. */
export function sound(m: FolkManifest, cat: string, r: () => number = Math.random): { url: string; dur: number } | null {
    const got = pick(m.sfx[cat], cat, r);
    return got ? { url: `/folk/sfx/${got[0]}.mp3`, dur: got[1] } : null;
}

/** The loop `cat`, take `n` (wrapped): the same take for the same thing while it lasts. */
export function loopOf(m: FolkManifest, cat: string, n: number): string | null {
    const list = m.sfx[cat];
    return list?.length ? `/folk/sfx/${list[n % list.length]![0]}.mp3` : null;
}
