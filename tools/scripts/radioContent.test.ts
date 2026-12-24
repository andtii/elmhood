import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseFrontmatter, fencedUnder, parseClipLines, songFrom, stationClips, variantKey, fill, clipHash, lyricsOf, wordsHash, fileHash } from './radioContent.ts';
import { allTalkPhrases } from '../../packages/protocol/src/radioTalk.ts';

const ROOT = resolve(import.meta.dirname, '..', '..');
const RADIO = join(ROOT, 'town', 'radio');

test('frontmatter: values, lists, quotes, comments', () => {
    const { meta, body } = parseFrontmatter('---\nid: a-1\ntitle: "Hej # du"\ntags: [summer, party]  # moods\nempty:\n---\n# Body\n');
    assert.deepEqual(meta, { id: 'a-1', title: 'Hej # du', tags: ['summer', 'party'], empty: '' });
    assert.equal(body, '# Body\n');
    assert.deepEqual(parseFrontmatter('no frontmatter').meta, {});
});

test('the fenced block under a heading', () => {
    const md = '## Style (paste)\n\n```\nrock, pop\n```\n\n## Lyrics\n\n```\n[Verse]\nla la\n```\n';
    assert.equal(fencedUnder(md, 'Style'), 'rock, pop');
    assert.equal(fencedUnder(md, 'lyrics'), '[Verse]\nla la');
    assert.equal(fencedUnder(md, 'Notes'), null);
    assert.equal(fencedUnder('## Style\n\nno block\n## Lyrics\n```\nx\n```', 'Style'), null);
});

test('lyrics for the music player: no Suno tags, one blank line between sections, none for an instrumental', () => {
    const md = (lyrics: string) => `---\nid: x-01\ntitle: X\n---\n## Style\n\n\`\`\`\nfolk\n\`\`\`\n\n## Lyrics (paste)\n\n\`\`\`\n${lyrics}\n\`\`\`\n`;
    assert.equal(lyricsOf(md('[Intro: saxophone]\n\n[Verse 1]\nDet var juni\nVi cyklade ner [softly]\n\n\n[Chorus]\n(oh-oh)\nSommarnatt\n[Outro]')),
        'Det var juni\nVi cyklade ner\n\nSommarnatt');
    assert.equal(lyricsOf(md('[Instrumental]\n[Intro]\n[Outro]')), null);
    assert.equal(lyricsOf('---\nid: a\ntitle: A\n---\nno lyrics here'), null);
});

test('a song\'s album, cover and other stations', () => {
    const s = songFrom('---\nid: a-01\ntitle: A\nalso: [pendel]\nalbum: Natt\ncover: a-01-12ab.jpg\n---\n', 'a.md')!;
    assert.deepEqual([s.also, s.album, s.cover], [['pendel'], 'Natt', 'a-01-12ab.jpg']);
    assert.deepEqual(songFrom('---\nid: a-01\ntitle: A\n---\n', 'a.md')!.also, []);
});

test('clip lines: key | text, comments, variants', () => {
    const m = parseClipLines('# hej\nsky.fog | Dimma!\n\nsky.fog | Dimmigt.\nbad line\nlink.01 |   \nident.01 | Möckeln FM!');
    assert.deepEqual([...m], [['sky.fog', ['Dimma!', 'Dimmigt.']], ['ident.01', ['Möckeln FM!']]]);
});

test('a station needs every live-talk clip, its links, and intros and outros for planned songs', () => {
    const songs = [
        { id: 's-01', title: 'Låt', artist: 'Bandet', station: 's', status: 'made', tags: [], file: '' },
        { id: 's-02', title: 'Inte än', artist: 'X', station: 's', status: 'todo', tags: [], file: '' },
        { id: 's-03', title: 'Kanske', artist: 'Y', station: 's', status: 'idea', tags: [], file: '' },
    ];
    const clips = stationClips({
        phrases: 'sky.fog | Dimma över sjön.\nsky.fog | Tät dimma.\n',
        links: 'ident.01 | Möckeln FM!\nlink.01 | Hej hej.\nother.01 | ignored',
        talk: { intro: ['Här är {artist} med {title}!'], outro: ['Det var {artist}.', '{title}!'] },
        songs,
    });
    const byKey = new Map(clips.map((c) => [c.key, c.text]));
    assert.equal(byKey.get('sky.fog'), 'Dimma över sjön.');
    assert.equal(byKey.get('sky.fog~2'), 'Tät dimma.');
    assert.equal(byKey.get('temp.p05'), 'Just nu är det plus fem grader i Älmhult.');
    assert.equal(byKey.get('ident.01'), 'Möckeln FM!');
    assert.equal(byKey.has('other.01'), false);
    assert.equal(byKey.get('song.s-01.intro'), 'Här är Bandet med Låt!');
    assert.equal(byKey.get('song.s-01.outro~2'), 'Låt!');
    assert.equal(byKey.get('song.s-02.intro'), 'Här är X med Inte än!');
    assert.equal([...byKey.keys()].some((k) => k.startsWith('song.s-03')), false);
    assert.equal(new Set(clips.map((c) => c.key)).size, clips.length, 'unique keys');
    assert.ok(clips.length >= allTalkPhrases().length + 2);
});

test('helpers', () => {
    assert.equal(variantKey('a', 1), 'a');
    assert.equal(variantKey('a', 3), 'a~3');
    assert.equal(fill('{artist} – {title}', { artist: 'A', title: 'T' }), 'A – T');
    assert.equal(clipHash('v', 'm', 'x'), clipHash('v', 'm', 'x'));
    assert.notEqual(clipHash('v', 'm', 'x'), clipHash('w', 'm', 'x'));
});

// The content in town/radio itself: every file reads, ids are unique and match their station.
test('town/radio: stations, songs, ads and talk files are well-formed', () => {
    if (!existsSync(RADIO)) return;
    const ids = new Set<string>(), talkKeys = new Set(allTalkPhrases().map((p) => p.key));
    const stationsDir = join(RADIO, 'stations');
    for (const st of readdirSync(stationsDir)) {
        const station = JSON.parse(readFileSync(join(stationsDir, st, 'station.json'), 'utf8'));
        assert.equal(station.id, st, `${st}/station.json id`);
        // `dj: null`: no DJ yet (nothing is voiced for the station); a DJ needs an ElevenLabs voice id
        if (station.dj !== null) assert.match(station.dj.voice, /^[A-Za-z0-9]{20}$/, `${st}: DJ voice id`);
        assert.ok(Array.isArray(station.clock) && station.clock.length > 0, `${st}: clock`);
        // `places`: a station heard only at those places (a game's id, as it calls `atPlace`)
        if (station.places !== undefined) assert.ok(Array.isArray(station.places) && station.places.length > 0
            && station.places.every((p: unknown) => typeof p === 'string' && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(p)), `${st}: places`);
        for (const item of station.clock) assert.match(item, /^(ident|report|song|link|ads:\d)$/, `${st}: clock item ${item}`);
        const songsDir = join(stationsDir, st, 'songs');
        for (const f of existsSync(songsDir) ? readdirSync(songsDir).filter((f) => f.endsWith('.md')) : []) {
            const md = readFileSync(join(songsDir, f), 'utf8');
            const song = songFrom(md, f);
            assert.ok(song, `${st}/songs/${f}: frontmatter id and title`);
            assert.ok(!ids.has(song.id), `duplicate song id ${song.id}`);
            ids.add(song.id);
            assert.equal(song.station, st, `${f}: station`);
            assert.match(song.status, /^(idea|todo|made|added)$/, `${f}: status`);
            const { body } = parseFrontmatter(md);
            const style = fencedUnder(body, 'Style');
            assert.ok(style, `${f}: a Style block`);
            assert.ok(style.length <= 200, `${f}: Style is ${style.length} characters (Suno takes 200 on every model)`);
            assert.ok(fencedUnder(body, 'Lyrics'), `${f}: a Lyrics block`);
        }
        for (const t of ['phrases.txt', 'links.txt']) {
            const p = join(stationsDir, st, 'talk', t);
            if (!existsSync(p)) continue;
            for (const [k] of parseClipLines(readFileSync(p, 'utf8'))) {
                assert.doesNotMatch(k, /^(time|temp)\./, `${st}/${t}: ${k} must stay the default`);
                if (t === 'phrases.txt') assert.ok(talkKeys.has(k), `${st}/${t}: ${k} is not a live-talk clip (radioTalk.ts)`);
                else assert.match(k, /^(ident|link)\.\d+$/, `${st}/${t}: ${k}`);
            }
        }
    }
    for (const kind of ['parody', 'promo', 'real']) {
        const dir = join(RADIO, 'ads', kind);
        for (const f of existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.md') && !f.startsWith('_') && f !== 'README.md') : []) {
            const { meta, body } = parseFrontmatter(readFileSync(join(dir, f), 'utf8'));
            assert.equal(meta.kind, kind, `ads/${kind}/${f}: kind`);
            assert.equal(`${meta.id}.md`, f, `ads/${kind}/${f}: id matches the file name`);
            if (kind !== 'real' || meta.audio === 'script') assert.ok(fencedUnder(body, 'Script'), `ads/${kind}/${f}: a Script block`);
        }
    }
});

test('fileHash: the same bytes, the same name; other bytes, another', () => {
    const a = fileHash(new TextEncoder().encode('ett')), b = fileHash(new TextEncoder().encode('två'));
    assert.match(a, /^[0-9a-f]{10}$/);
    assert.equal(a, fileHash(new TextEncoder().encode('ett')));
    assert.notEqual(a, b);
});

test('town/radio/manifest.json matches the rendered clips (run `pnpm radio manifest` after rendering)', () => {
    const m = JSON.parse(readFileSync(join(RADIO, 'manifest.json'), 'utf8'));
    // a station with no DJ yet has no voice folder
    const mp3s = (group: string) => !existsSync(join(RADIO, 'voice', group)) ? [] : readdirSync(join(RADIO, 'voice', group)).filter((f) => f.endsWith('.mp3')).map((f) => f.slice(0, -4)).sort();
    const ids = readdirSync(join(RADIO, 'stations')).filter((d) => existsSync(join(RADIO, 'stations', d, 'station.json'))).sort();
    assert.deepEqual(m.stations.map((s: { id: string }) => s.id), ids);
    for (const st of m.stations) {
        assert.deepEqual(Object.keys(st.clips).sort(), mp3s(st.id), `${st.id}: clips in the manifest vs town/radio/voice/${st.id}/`);
        // every clip's address carries its content hash: a clip rendered again without a new manifest
        // would be served under its old name, which browsers keep for good
        for (const k of Object.keys(st.clips)) assert.equal(st.hashes?.[k], fileHash(readFileSync(join(RADIO, 'voice', st.id, `${k}.mp3`))), `${st.id}/${k}: hash in the manifest`);
        for (const [k, d] of Object.entries(st.clips)) assert.ok((d as number) > 0.2 && (d as number) < 60, `${st.id}/${k}: ${d} s`);
        if (Object.keys(st.clips).length) assert.ok(st.report > 5 && st.report < 40, `${st.id}: report slot ${st.report} s`);
        else assert.equal(st.report, 0, `${st.id}: no clips, so no report`);
        const json = JSON.parse(readFileSync(join(RADIO, 'stations', st.id, 'station.json'), 'utf8'));
        assert.deepEqual([st.name, st.clock], [json.name, json.clock], `${st.id}: station.json changed since the manifest`);
    }
    assert.deepEqual(m.ads.map((a: { id: string }) => `ad.${a.id}`).sort(), mp3s('ads'));
    // the music player's covers: every one the manifest names is committed, and none is left over
    const covers = m.stations.flatMap((st: { songs: { cover?: string }[] }) => st.songs.map((s) => s.cover).filter(Boolean)).sort();
    const dir = join(RADIO, 'covers');
    assert.deepEqual(covers, existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.jpg')).sort() : [], 'covers in the manifest vs town/radio/covers/');
    // the hash of each song's words names their file (cached for good): it must be of the words as they are now
    const mds = new Map<string, string>();
    for (const st of ids) {
        const d = join(RADIO, 'stations', st, 'songs');
        for (const f of existsSync(d) ? readdirSync(d).filter((x) => x.endsWith('.md')) : []) {
            const md = readFileSync(join(d, f), 'utf8'), s = songFrom(md, f);
            if (s) mds.set(s.id, md);
        }
    }
    for (const st of m.stations) for (const s of st.songs as { id: string; words?: string }[]) {
        const w = mds.has(s.id) ? lyricsOf(mds.get(s.id)!) : null;
        assert.equal(s.words, w ? wordsHash(w) : undefined, `${s.id}: its words changed since the manifest`);
    }
    for (const a of m.ads) assert.equal(a.hash, fileHash(readFileSync(join(RADIO, 'voice', 'ads', `ad.${a.id}.mp3`))), `ad.${a.id}: hash in the manifest`);
});
