import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { lineKey, manifestOf, sfxJobs, voiceJobs, type Folk } from './folkContent.ts';

const FOLK = join(resolve(import.meta.dirname, '..', '..'), 'town', 'folk');
const folk: Folk = JSON.parse(readFileSync(join(FOLK, 'folk.json'), 'utf8'));

const tiny: Folk = {
    tts: { model: 'm', language: 'sv', format: 'mp3' }, share: 0.5, min: 2,
    voices: [{ id: 'a', voice: 'A', name: 'A', sex: 'f', age: 'mid' }, { id: 'b', voice: 'B', name: 'B', sex: 'm', age: 'old' }],
    lines: { hej: { lines: ['Hej!', 'Tjena!', 'Hallå!', 'Morrn!', 'Hejsan!', 'Tja!'] }, oj: { lines: ['Oj!'] } },
    sfx: { bark: { prompt: 'a dog', seconds: 1, n: 3 }, crowd: { prompt: 'people', seconds: 20, n: 1, loop: true } },
};

test('each voice says about its share of each category, at least min, the same every time', () => {
    const jobs = voiceJobs(tiny);
    for (const v of ['a', 'b']) {
        const hej = jobs.filter((j) => j.voice.id === v && j.cat === 'hej');
        assert.ok(hej.length >= 2 && hej.length <= 6, `${v}: ${hej.length}`);
        assert.equal(jobs.filter((j) => j.voice.id === v && j.cat === 'oj').length, 1); // only one line there
    }
    assert.deepEqual(voiceJobs(tiny).map((j) => j.voice.id + j.key), jobs.map((j) => j.voice.id + j.key));
    // the voices don't all say the same lines
    const of = (v: string) => jobs.filter((j) => j.voice.id === v && j.cat === 'hej').map((j) => j.key).join();
    assert.notEqual(of('a'), of('b'));
});

test('a line keeps its key when others are added', () => {
    const before = voiceJobs(tiny).find((j) => j.text === 'Oj!')!.key;
    const more = { ...tiny, lines: { ...tiny.lines, oj: { lines: ['Aj!', 'Oj!'] } } };
    assert.equal(lineKey('oj', 'Oj!'), before);
    assert.ok(voiceJobs(more).some((j) => j.key === before));
});

test('sounds: n takes each, loops marked', () => {
    const s = sfxJobs(tiny);
    assert.deepEqual(s.map((j) => j.key), ['bark-1', 'bark-2', 'bark-3', 'crowd-1']);
    assert.deepEqual(s.map((j) => j.loop), [false, false, false, true]);
});

test('the manifest lists only the clips that exist', () => {
    const m = manifestOf(tiny, (p) => (p.includes('/a/') || p === 'sfx/crowd-1.mp3' ? 1.234 : null));
    assert.deepEqual(m.voices.map((v) => v.id), ['a']);
    assert.ok(Object.values(m.voices[0]!.lines).flat().every(([, d]) => d === 1.23));
    assert.deepEqual(m.sfx, { crowd: [['crowd-1', 1.23]] });
    assert.deepEqual(m.loops, ['crowd']);
});

test('folk.json: every voice and category is well formed, and nothing about holidays', () => {
    const ids = new Set(folk.voices.map((v) => v.id));
    assert.equal(ids.size, folk.voices.length);
    for (const v of folk.voices) assert.match(v.voice, /^[A-Za-z0-9]{20}$/);
    const words = JSON.stringify(folk.lines).toLowerCase() + JSON.stringify(folk.sfx).toLowerCase();
    for (const bad of ['jul', 'tomte', 'nyår', 'midsommar', 'påsk', 'christmas', 'santa', 'new year', 'easter', 'birthday', 'födelsedag', 'lucia', 'halloween'])
        assert.ok(!new RegExp(`\\b${bad}`).test(words), `"${bad}" in folk.json`);
    for (const [cat, c] of Object.entries(folk.lines)) assert.ok(c.lines.length > 0, cat);
});

test('town/folk/manifest.json matches the clips that are made, and they are all in R2', () => {
    const path = join(FOLK, 'manifest.json');
    if (!existsSync(path)) return;
    // the clips are git-ignored (R2): the index says what was made, and how long each is
    type Index = Record<string, { hash: string; dur: number; up?: string }>;
    const indexes = new Map<string, Index>();
    const index = (dir: string): Index => {
        if (!indexes.has(dir)) { try { indexes.set(dir, JSON.parse(readFileSync(join(FOLK, dir, 'index.json'), 'utf8'))); } catch { indexes.set(dir, {}); } }
        return indexes.get(dir)!;
    };
    const entry = (p: string) => { const dir = p.slice(0, p.lastIndexOf('/')); return index(dir)[p.slice(dir.length + 1, -4)]; };
    const want = manifestOf(folk, (p) => entry(p)?.dur ?? null);
    const man = JSON.parse(readFileSync(path, 'utf8')) as typeof want;
    assert.deepEqual(man, want, 'run pnpm folk manifest');
    const clips = [...man.voices.flatMap((v) => Object.values(v.lines).flat().map(([k]) => `voice/${v.id}/${k}.mp3`)),
        ...Object.values(man.sfx).flat().map(([k]) => `sfx/${k}.mp3`)];
    const notUp = clips.filter((p) => entry(p)!.up !== entry(p)!.hash);
    assert.deepEqual(notUp.slice(0, 10), [], `${notUp.length} clips the manifest plays are not in R2: pnpm folk upload`);
    // where the clips are on this computer (the one that made them), every one the manifest plays is there
    const here = clips.filter((p) => existsSync(join(FOLK, p)));
    if (here.length) assert.deepEqual(clips.filter((p) => !existsSync(join(FOLK, p))).slice(0, 10), [], 'clips missing on this computer');
});
