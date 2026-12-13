// The radio's content files (town/radio/, see its README.md) read into plain data, and the list of
// voice clips each station needs. Pure, tested (radioContent.test.ts); `pnpm radio` does the I/O.
import { createHash } from 'node:crypto';
import { allTalkPhrases, type Phrase } from '../../packages/protocol/src/radioTalk.ts';

export type Meta = Record<string, string | string[]>;

/** The `---` frontmatter of a Markdown file: `key: value`, `key: [a, b]`, quotes and `# comments`. */
export function parseFrontmatter(md: string): { meta: Meta; body: string } {
    const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(md);
    if (!m) return { meta: {}, body: md };
    const meta: Meta = {};
    for (const raw of m[1].split(/\r?\n/)) {
        const line = stripComment(raw).trim();
        const kv = /^([A-Za-z_][\w-]*)\s*:\s*(.*)$/.exec(line);
        if (!kv) continue;
        const v = kv[2].trim();
        meta[kv[1]] = v.startsWith('[') && v.endsWith(']')
            ? v.slice(1, -1).split(',').map((s) => unquote(s.trim())).filter(Boolean)
            : unquote(v);
    }
    return { meta, body: md.slice(m[0].length) };
}

/** Drop a ` # comment` that is outside quotes. */
function stripComment(s: string): string {
    let q = '';
    for (let i = 0; i < s.length; i++) {
        const c = s[i];
        if (q) { if (c === q) q = ''; continue; }
        if (c === '"' || c === "'") q = c;
        else if (c === '#' && (i === 0 || /\s/.test(s[i - 1]))) return s.slice(0, i);
    }
    return s;
}

const unquote = (s: string) => (/^(["']).*\1$/.test(s) ? s.slice(1, -1) : s);

/** The first fenced code block under the `## ` heading that starts with `heading`, or null. */
export function fencedUnder(body: string, heading: string): string | null {
    const lines = body.split(/\r?\n/);
    const at = lines.findIndex((l) => l.startsWith('## ') && l.slice(3).trim().toLowerCase().startsWith(heading.toLowerCase()));
    if (at < 0) return null;
    for (let i = at + 1; i < lines.length && !lines[i].startsWith('## '); i++) {
        if (!lines[i].startsWith('```')) continue;
        const end = lines.findIndex((l, j) => j > i && l.startsWith('```'));
        return end < 0 ? null : lines.slice(i + 1, end).join('\n').trim();
    }
    return null;
}

/** `key | text` lines (`#` comments, blank lines ignored). A repeated key is a variant. */
export function parseClipLines(txt: string): Map<string, string[]> {
    const out = new Map<string, string[]>();
    for (const raw of txt.split(/\r?\n/)) {
        const line = raw.trim();
        if (!line || line.startsWith('#')) continue;
        const bar = line.indexOf('|');
        if (bar < 0) continue;
        const key = line.slice(0, bar).trim(), text = line.slice(bar + 1).trim();
        if (!/^[a-z0-9_.-]+$/i.test(key) || !text) continue;
        out.set(key, [...(out.get(key) ?? []), text]);
    }
    return out;
}

/** `file` is the .md; `audio` (under data/radio/songs/) and `duration` (s) are written by `pnpm radio add`. */
export type Song = {
    id: string; title: string; artist: string; station: string; status: string; tags: string[]; file: string;
    /** the other stations that play it too */
    also: string[];
    audio?: string; duration?: number;
    /** the music player's: the album it is on, and its cover under town/radio/covers/ (`pnpm radio cover`) */
    album?: string; cover?: string;
};

export function songFrom(md: string, file: string): Song | null {
    const { meta } = parseFrontmatter(md);
    const s = (k: string) => (typeof meta[k] === 'string' ? (meta[k] as string) : '');
    if (!s('id') || !s('title')) return null;
    return { id: s('id'), title: s('title'), artist: s('artist'), station: s('station'), status: s('status') || 'todo',
        tags: Array.isArray(meta.tags) ? meta.tags : [], file, also: Array.isArray(meta.also) ? meta.also : [],
        ...(s('audio') ? { audio: s('audio') } : {}), ...(Number(s('duration')) > 0 ? { duration: Number(s('duration')) } : {}),
        ...(s('album') ? { album: s('album') } : {}), ...(s('cover') ? { cover: s('cover') } : {}) };
}

/**
 * A song's words as the music player shows them, from its `## Lyrics` block: Suno's `[Verse]`,
 * `[Chorus: …]` and `(stage directions)` lines left out, one blank line between sections. Null for
 * an instrumental (nothing left to sing).
 */
/** The hash in a song's words' file name (`/radio/lyrics/<id>-<hash>.txt`): new words, a new name. */
export const wordsHash = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 10);

export function lyricsOf(md: string): string | null {
    const block = fencedUnder(parseFrontmatter(md).body, 'Lyrics');
    if (!block) return null;
    const out: string[] = [];
    for (const raw of block.split(/\r?\n/)) {
        const line = raw.trim();
        if (!line || /^\[[^\]]*\]$/.test(line) || /^\([^)]*\)$/.test(line)) {
            if (out.length && out[out.length - 1] !== '') out.push('');
            continue;
        }
        out.push(line.replace(/\s*\[[^\]]*\]\s*/g, ' ').trim());
    }
    while (out.length && out[out.length - 1] === '') out.pop();
    return out.some((l) => /\p{L}/u.test(l)) ? out.join('\n') : null;
}

/** "Det var {artist} med {title}!" filled in. */
export const fill = (pattern: string, song: Pick<Song, 'artist' | 'title'>) =>
    pattern.replaceAll('{artist}', song.artist).replaceAll('{title}', song.title);

/** The file name of variant `n` (1-based) of `key` when there are `count` variants: "sky.fog", "sky.fog~2". */
export const variantKey = (key: string, n: number) => (n === 1 ? key : `${key}~${n}`);

export type StationTalk = { intro?: string[]; outro?: string[] };

/**
 * Every voice clip one station needs, in a stable order: live talk (the station's phrases.txt
 * over the defaults), idents and links, and an intro and outro for every planned song (not ideas):
 * they need only its title and artist, so they are voiced before the song is made.
 */
export function stationClips(opts: { phrases: string; links: string; talk: StationTalk; songs: Song[] }): Phrase[] {
    const out: Phrase[] = [];
    const over = parseClipLines(opts.phrases);
    for (const p of allTalkPhrases()) {
        const texts = over.get(p.key) ?? [p.text];
        texts.forEach((text, i) => out.push({ key: variantKey(p.key, i + 1), text }));
    }
    for (const [key, texts] of parseClipLines(opts.links)) {
        if (!/^(ident|link)\./.test(key)) continue;
        texts.forEach((text, i) => out.push({ key: variantKey(key, i + 1), text }));
    }
    for (const song of opts.songs) {
        if (song.status === 'idea') continue;
        for (const [part, pats] of [['intro', opts.talk.intro ?? []], ['outro', opts.talk.outro ?? []]] as const) {
            pats.forEach((pat, i) => out.push({ key: variantKey(`song.${song.id}.${part}`, i + 1), text: fill(pat, song) }));
        }
    }
    return out;
}

/** Changes when the words, the voice or the model change: then the clip is rendered again. */
export const clipHash = (voice: string, model: string, text: string) =>
    createHash('sha256').update(`${voice}\n${model}\n${text}`).digest('hex').slice(0, 16);

/** A clip's content hash, for its address (/radio/clips/<group>/<key>.<hash>.mp3): the same bytes
 *  always give the same name, so a release changes the address only of clips whose audio changed. */
export const fileHash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex').slice(0, 10);

/** Characters a text costs at ElevenLabs (audio tags count too). */
export const chars = (text: string) => [...text].length;
