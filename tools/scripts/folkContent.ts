// The townsfolk's voices and sounds (town/folk/folk.json): which voice says which line, the clip
// keys, and the manifest the game reads. Pure, tested (folkContent.test.ts); run by folk.ts.
import { createHash } from 'node:crypto';

export type FolkVoice = { id: string; voice: string; name: string; sex: 'f' | 'm'; age: 'young' | 'mid' | 'old' };
export type FolkLines = { about?: string; lines: string[] };
export type FolkSfx = { prompt: string; seconds: number; n: number; loop?: boolean };
export type Folk = {
    tts: { model: string; language: string; format: string };
    /** share of a category's lines each voice says, at least `min` */
    share: number; min: number;
    voices: FolkVoice[];
    lines: Record<string, FolkLines>;
    sfx: Record<string, FolkSfx>;
};

/** A clip of one voice: `voice/<voice>/<key>.mp3`. */
export type VoiceJob = { voice: FolkVoice; cat: string; key: string; text: string; hash: string };
/** A sound: `sfx/<key>.mp3`. */
export type SfxJob = { cat: string; key: string; prompt: string; seconds: number; loop: boolean; hash: string };

const sha = (s: string) => createHash('sha1').update(s).digest('hex');
/** A line's key: its category and a short hash of its words, so a new line doesn't rename the others. */
export const lineKey = (cat: string, text: string) => `${cat}.${sha(text).slice(0, 6)}`;
/** 0..1 that stays the same for `s`. */
export const unit = (s: string) => parseInt(sha(s).slice(0, 8), 16) / 0x1_0000_0000;
export const chars = (s: string) => [...s].length;

/** Every clip each voice says: of each category about `share` of the lines, at least `min`. */
export function voiceJobs(f: Folk): VoiceJob[] {
    const out: VoiceJob[] = [];
    for (const v of f.voices) {
        for (const [cat, { lines }] of Object.entries(f.lines)) {
            const ranked = [...new Set(lines)].map((text) => ({ text, u: unit(`${v.id}|${cat}|${text}`) })).sort((a, b) => a.u - b.u);
            const take = Math.min(ranked.length, Math.max(f.min, ranked.filter((r) => r.u < f.share).length));
            for (const { text } of ranked.slice(0, take)) out.push({ voice: v, cat, key: lineKey(cat, text), text, hash: sha(`${v.voice}|${f.tts.model}|${text}`).slice(0, 12) });
        }
    }
    return out;
}

/** Every sound: `n` takes of each. */
export function sfxJobs(f: Folk): SfxJob[] {
    const out: SfxJob[] = [];
    for (const [cat, s] of Object.entries(f.sfx)) {
        for (let i = 1; i <= s.n; i++) out.push({ cat, key: `${cat}-${i}`, prompt: s.prompt, seconds: s.seconds, loop: !!s.loop, hash: sha(`${s.prompt}|${s.seconds}|${!!s.loop}|${i}`).slice(0, 12) });
    }
    return out;
}

/** What the game reads (apps/client/src/folksound/manifest.ts): clips by voice and category, with lengths. */
export type FolkManifest = {
    v: 1;
    voices: { id: string; sex: 'f' | 'm'; age: 'young' | 'mid' | 'old'; lines: Record<string, [string, number][]> }[];
    sfx: Record<string, [string, number][]>;
    loops: string[];
};

/** The manifest from the clips that exist: `dur(path)` is a clip's length in seconds, or null when it is missing. */
export function manifestOf(f: Folk, dur: (path: string) => number | null): FolkManifest {
    const byVoice = new Map<string, Record<string, [string, number][]>>();
    for (const j of voiceJobs(f)) {
        const d = dur(`voice/${j.voice.id}/${j.key}.mp3`);
        if (d === null) continue;
        let lines = byVoice.get(j.voice.id);
        if (!lines) byVoice.set(j.voice.id, lines = {});
        (lines[j.cat] ??= []).push([j.key, round(d)]);
    }
    const sfx: Record<string, [string, number][]> = {};
    for (const j of sfxJobs(f)) {
        const d = dur(`sfx/${j.key}.mp3`);
        if (d !== null) (sfx[j.cat] ??= []).push([j.key, round(d)]);
    }
    return {
        v: 1,
        voices: f.voices.filter((v) => byVoice.has(v.id)).map((v) => ({ id: v.id, sex: v.sex, age: v.age, lines: byVoice.get(v.id)! })),
        sfx,
        loops: Object.keys(f.sfx).filter((k) => f.sfx[k]!.loop && sfx[k]),
    };
}

const round = (d: number) => Math.round(d * 100) / 100;
