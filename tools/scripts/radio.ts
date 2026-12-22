// `pnpm radio`: the radio's content work (docs/design/radio.md, town/radio/README.md).
//
//   pnpm radio status                         songs to make per station, clips rendered, ads
//   pnpm radio clips [--station s] [--missing] every voice clip a station needs, with its text
//   pnpm radio say [--station s | --all] [--ads] [--only <key prefix>] [--dry-run] [--yes] [--limit n]
//                                             render missing or changed clips with ElevenLabs
//   pnpm radio add <file> --song <id>       a song you made in Suno: kept in data/radio/songs/, status → made,
//                                             its length and file name written into the song's .md
//   pnpm radio cover <image> --song <id>      a song's cover for the music player: a 600 px square JPEG in
//                                             town/radio/covers/ (committed), named in the song's .md
//   pnpm radio upload [--again]               the made songs to the R2 bucket elmhood.com plays them from
//   pnpm radio manifest                       town/radio/manifest.json: what the game plays (every clip
//                                             with its length, the songs that are made, the ads)
//   pnpm radio report [--station s] [--at <ISO time>] [--render]
//                                             what the DJ says now from SMHI's forecast; --render
//                                             renders those clips and stitches data/radio/report-<s>.mp3
//
// Clips go to town/radio/voice/<station>/<key>.mp3 (committed: small, and paid for) with an
// index.json of what each was rendered from; a clip is rendered again only when its text, voice or
// model changes. Song audio stays out of git: data/radio/songs/ here, R2 for elmhood.com.
// Key: ELEVENLABS_API_KEY, see eleven.ts.
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { elevenlabs } from './eleven.ts';
import { report, weatherAt, type Phrase } from '../../packages/protocol/src/radioTalk.ts';
import { REPORT_PAUSE } from '../../packages/protocol/src/radio.ts';
import { parseFrontmatter, fencedUnder, parseClipLines, songFrom, stationClips, clipHash, chars, variantKey, lyricsOf, wordsHash, fileHash, type Song } from './radioContent.ts';
import { flag, opt } from './args.ts';

const ROOT = resolve(import.meta.dirname, '..', '..');
const RADIO = join(ROOT, 'town', 'radio');
const OUT = join(ROOT, 'data', 'radio');
const CONFIRM_OVER = 1500;     // characters: ask for --yes above this

/** `dj: null`: a station with no DJ yet (no voice chosen): it plays its songs, nothing is voiced for it. */
type Station = { id: string; name: string; dj: { voice: string; model?: string; name: string } | null; talk?: { intro?: string[]; outro?: string[] }; ads?: boolean; places?: string[] };
type Config = { tts: { model: string; language: string; format: string }; voices: { ads: { voice: string } }; weather: { url: string };
    ads: { maxSecondsPerHour: number; sameAdGapMinutes: number }; audio: { loudnessLufs: number; truePeakDb: number } };

const config: Config = JSON.parse(readFileSync(join(RADIO, 'radio.json'), 'utf8'));
const args = process.argv.slice(2);
const cmd = args[0] ?? 'status';

const readIf = (p: string) => (existsSync(p) ? readFileSync(p, 'utf8') : '');
const stationIds = () => readdirSync(join(RADIO, 'stations')).filter((d) => existsSync(join(RADIO, 'stations', d, 'station.json'))).sort();
const station = (id: string): Station => JSON.parse(readFileSync(join(RADIO, 'stations', id, 'station.json'), 'utf8'));

function songs(id: string): Song[] {
    const dir = join(RADIO, 'stations', id, 'songs');
    if (!existsSync(dir)) return [];
    return readdirSync(dir).filter((f) => f.endsWith('.md')).sort()
        .map((f) => songFrom(readFileSync(join(dir, f), 'utf8'), join(dir, f))).filter((s): s is Song => !!s);
}

function clipsOf(id: string): Phrase[] {
    const st = station(id), talk = join(RADIO, 'stations', id, 'talk');
    if (!st.dj) return [];
    return stationClips({ phrases: readIf(join(talk, 'phrases.txt')), links: readIf(join(talk, 'links.txt')), talk: st.talk ?? {}, songs: songs(id) });
}

type Ad = { id: string; kind: string; text: string; meta: Record<string, unknown> };
function ads(): Ad[] {
    const out: Ad[] = [];
    for (const kind of ['parody', 'promo', 'real']) {
        const dir = join(RADIO, 'ads', kind);
        if (!existsSync(dir)) continue;
        for (const f of readdirSync(dir).filter((f) => f.endsWith('.md') && !f.startsWith('_') && f !== 'README.md').sort()) {
            const { meta, body } = parseFrontmatter(readFileSync(join(dir, f), 'utf8'));
            const text = fencedUnder(body, 'Script');
            if (kind === 'real' && (meta.approved !== 'true' || meta.audio !== 'script')) continue;
            if (text) out.push({ id: String(meta.id), kind, text, meta });
        }
    }
    return out;
}

// ---------- rendered clips ----------

type Index = Record<string, { hash: string; chars: number; at: string; dur?: number }>;
const dirOf = (group: string) => join(RADIO, 'voice', group);
const readIndex = (group: string): Index => { try { return JSON.parse(readFileSync(join(dirOf(group), 'index.json'), 'utf8')); } catch { return {}; } };
const writeIndex = (group: string, idx: Index) => { mkdirSync(dirOf(group), { recursive: true }); writeFileSync(join(dirOf(group), 'index.json'), JSON.stringify(idx, null, 1) + '\n'); };
const isFresh = (idx: Index, group: string, key: string, hash: string) => idx[key]?.hash === hash && existsSync(join(dirOf(group), `${key}.mp3`));

const tts = (voice: string, model: string, text: string) =>
    elevenlabs(`/v1/text-to-speech/${voice}?output_format=${config.tts.format}`, { text, model_id: model, language_code: config.tts.language });

type Job = { group: string; key: string; text: string; voice: string; model: string; hash: string };

function jobsFor(group: string, clips: Phrase[], voice: string, model: string): Job[] {
    const idx = readIndex(group), only = opt('only');
    return clips.filter((c) => !only || c.key.startsWith(only))
        .map((c) => ({ group, key: c.key, text: c.text, voice, model, hash: clipHash(voice, model, c.text) }))
        .filter((j) => !isFresh(idx, group, j.key, j.hash));
}

async function render(jobs: Job[]) {
    const limit = Number(opt('limit') ?? Infinity);
    jobs = jobs.slice(0, limit);
    const total = jobs.reduce((n, j) => n + chars(j.text), 0);
    console.log(`${jobs.length} clips to render, ${total} characters.`);
    if (!jobs.length || flag('dry-run')) { for (const j of jobs.slice(0, 40)) console.log(`  ${j.group}/${j.key}: ${j.text}`); return; }
    if (total > CONFIRM_OVER && !flag('yes')) { console.log(`Over ${CONFIRM_OVER} characters: run again with --yes to spend them (or --limit / --only).`); return; }
    const byGroup = new Map<string, Index>();
    let done = 0;
    for (const j of jobs) {
        const idx = byGroup.get(j.group) ?? readIndex(j.group);
        byGroup.set(j.group, idx);
        mkdirSync(dirOf(j.group), { recursive: true });
        writeFileSync(join(dirOf(j.group), `${j.key}.mp3`), await tts(j.voice, j.model, j.text));
        idx[j.key] = { hash: j.hash, chars: chars(j.text), at: new Date().toISOString(), dur: seconds(join(dirOf(j.group), `${j.key}.mp3`)) };
        writeIndex(j.group, idx);       // after every clip: a stopped run resumes where it was
        if (++done % 10 === 0 || done === jobs.length) console.log(`  ${done}/${jobs.length}`);
    }
    for (const [g, idx] of byGroup) writeIndex(g, idx);
}

/** An audio file's length in seconds, to the millisecond (ffprobe). */
function seconds(file: string): number {
    const out = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', file], { encoding: 'utf8' });
    const d = Number(out.trim());
    if (!(d > 0)) throw new Error(`no length for ${file}`);
    return Math.round(d * 1000) / 1000;
}

// ---------- commands ----------

async function status() {
    console.log('station        songs: todo made added   clips: rendered/needed');
    for (const id of stationIds()) {
        const ss = songs(id), count = (s: string) => ss.filter((x) => x.status === s).length;
        const clips = clipsOf(id), st = station(id), idx = readIndex(id);
        const fresh = clips.filter((c) => isFresh(idx, id, c.key, clipHash(st.dj!.voice, st.dj!.model ?? config.tts.model, c.text))).length;
        console.log(`${id.padEnd(14)} ${String(ss.length).padStart(5)}: ${String(count('todo')).padStart(4)} ${String(count('made')).padStart(4)} ${String(count('added')).padStart(5)}   ${String(fresh).padStart(6)}/${clips.length}`);
    }
    const a = ads(), idx = readIndex('ads');
    const fresh = a.filter((x) => isFresh(idx, 'ads', `ad.${x.id}`, clipHash(config.voices.ads.voice, config.tts.model, x.text))).length;
    console.log(`ads            ${a.length} (${a.filter((x) => x.kind === 'parody').length} parody, ${a.filter((x) => x.kind === 'promo').length} promo, ${a.filter((x) => x.kind === 'real').length} real)   rendered ${fresh}/${a.length}`);
}

function clips() {
    for (const id of opt('station') ? [opt('station')!] : stationIds()) {
        const st = station(id), model = st.dj?.model ?? config.tts.model, idx = readIndex(id);
        const list = clipsOf(id).filter((c) => !flag('missing') || !isFresh(idx, id, c.key, clipHash(st.dj!.voice, model, c.text)));
        console.log(`# ${st.name}: ${list.length} clips, ${list.reduce((n, c) => n + chars(c.text), 0)} characters`);
        for (const c of list) console.log(`${c.key} | ${c.text}`);
    }
}

async function say() {
    const jobs: Job[] = [];
    const ids = opt('station') ? [opt('station')!] : flag('all') ? stationIds() : [];
    for (const id of ids) {
        const st = station(id);
        if (!st.dj) { console.log(`${id}: no DJ yet, nothing to voice`); continue; }
        jobs.push(...jobsFor(id, clipsOf(id), st.dj.voice, st.dj.model ?? config.tts.model));
    }
    if (flag('ads')) jobs.push(...jobsFor('ads', ads().map((a) => ({ key: `ad.${a.id}`, text: a.text })), config.voices.ads.voice, config.tts.model));
    if (!ids.length && !flag('ads')) { console.log('Say which: --station <id>, --all, and/or --ads.'); return; }
    await render(jobs);
}

async function reportCmd() {
    const id = opt('station') ?? 'mockeln', st = station(id);
    if (!st.dj) { console.log(`${id}: no DJ yet, so no report`); return; }
    const dj = st.dj, model = dj.model ?? config.tts.model;
    const at = opt('at') ? Date.parse(opt('at')!) : Date.now();
    const res = await fetch(config.weather.url);
    const w = res.ok ? weatherAt(await res.json(), at) : null;
    console.log(w ? `SMHI: ${w.temp} °C, symbol ${w.symbol}, wind ${w.wind} m/s` : `SMHI: no forecast (${res.status}); time only`);
    const byKey = new Map(clipsOf(id).map((c) => [c.key, c.text]));
    // the station's variant: the same pick for everyone in the same hour (the client does the same)
    const pick = (key: string) => {
        let n = 1;
        while (byKey.has(variantKey(key, n + 1))) n++;
        const v = 1 + (Math.floor(at / 3_600_000) % n);
        return variantKey(key, v);
    };
    const said = report(at, w).map((p) => ({ key: pick(p.key), text: byKey.get(pick(p.key)) ?? p.text }));
    for (const p of said) console.log(`  ${p.key.padEnd(22)} ${p.text}`);
    if (!flag('render')) return;
    await render(jobsFor(id, said, dj.voice, model));
    const files = said.map((p) => join(dirOf(id), `${p.key}.mp3`));
    const out = join(OUT, `report-${id}.mp3`);
    // the clips with 0.3 s between them, at the radio's loudness
    const inputs = files.flatMap((f) => ['-i', f]);
    const parts = files.map((_, i) => `[${i}]aresample=44100,apad=pad_dur=0.3[a${i}]`).join(';');
    const concat = files.map((_, i) => `[a${i}]`).join('') + `concat=n=${files.length}:v=0:a=1,loudnorm=I=-16:TP=-1.5[out]`;
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...inputs, '-filter_complex', `${parts};${concat}`, '-map', '[out]', '-c:a', 'libmp3lame', '-b:a', '160k', out]);
    console.log(`→ ${out}`);
}

/** A song from Suno (mp3 or wav): at the radio's loudness, mp3 192 kb/s without tags, named
 *  `<id>-<hash of the audio>.mp3` (a new mix is a new name: browsers cache songs for a year). */
function add() {
    const file = args[1], id = opt('song');
    if (!file || !existsSync(file) || !id) { console.log('pnpm radio add <file> --song <id>'); process.exit(1); }
    const song = stationIds().flatMap(songs).find((s) => s.id === id);
    if (!song) { console.log(`no song with id ${id} in town/radio/stations/*/songs/`); process.exit(1); }
    const dir = join(OUT, 'songs');
    mkdirSync(dir, { recursive: true });
    const tmp = join(dir, `${id}.tmp.mp3`);
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', file, '-map', '0:a:0', '-map_metadata', '-1',
        '-af', `loudnorm=I=${config.audio.loudnessLufs}:TP=${config.audio.truePeakDb}`, '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '192k', '-id3v2_version', '0', tmp]);
    const hash = createHash('sha256').update(readFileSync(tmp)).digest('hex').slice(0, 10);
    const to = join(dir, `${id}-${hash}.mp3`);
    renameSync(tmp, to);
    const dur = seconds(to), audio = basename(to);
    let md = readFileSync(song.file, 'utf8');
    if (song.status === 'todo' || song.status === 'idea') md = md.replace(/^status:\s*\w+/m, 'status: made');
    // the length and file go in the frontmatter, so the manifest can be made where the audio isn't
    for (const [k, v] of [['duration', String(dur)], ['audio', audio]] as const) md = setMeta(md, k, v);
    writeFileSync(song.file, md);
    console.log(`${song.title} (${song.artist}) → ${to}; ${dur} s, status: made.\nNext: pnpm radio upload, pnpm radio manifest, and commit (its DJ intro and outro are voiced already; pnpm radio status shows any missing).`);
}

/** Writes `key: value` into a song's frontmatter (after `status:` when it is new). */
function setMeta(md: string, k: string, v: string): string {
    const re = new RegExp(`^${k}:.*$`, 'm');
    return re.test(md) ? md.replace(re, `${k}: ${v}`) : md.replace(/^status:.*$/m, (l) => `${l}\n${k}: ${v}`);
}

/** A cover for the music player (any picture ffmpeg reads): the middle square, 600 × 600, a JPEG
 *  of about 50 KB in town/radio/covers/<id>-<hash>.jpg (a new picture is a new name: cached for a
 *  year), named in the song's .md; the one it replaces is removed. */
function cover() {
    const file = args[1], id = opt('song');
    if (!file || !existsSync(file) || !id) { console.log('pnpm radio cover <image> --song <id>'); process.exit(1); }
    const song = stationIds().flatMap(songs).find((s) => s.id === id);
    if (!song) { console.log(`no song with id ${id} in town/radio/stations/*/songs/`); process.exit(1); }
    const dir = join(RADIO, 'covers');
    mkdirSync(dir, { recursive: true });
    const tmp = join(dir, `${id}.tmp.jpg`);
    execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', file, '-frames:v', '1', '-map_metadata', '-1',
        '-vf', "crop='min(iw,ih)':'min(iw,ih)',scale=600:600:flags=lanczos", '-q:v', '5', tmp]);
    const hash = createHash('sha256').update(readFileSync(tmp)).digest('hex').slice(0, 10);
    const name = `${id}-${hash}.jpg`;
    renameSync(tmp, join(dir, name));
    if (song.cover && song.cover !== name && existsSync(join(dir, song.cover))) unlinkSync(join(dir, song.cover));
    writeFileSync(song.file, setMeta(readFileSync(song.file, 'utf8'), 'cover', name));
    console.log(`${song.title} (${song.artist}) → town/radio/covers/${name}, ${Math.round(statSync(join(dir, name)).size / 1024)} KB.\nNext: pnpm radio manifest, and commit the cover, the .md and the manifest.`);
}

/** town/radio/manifest.json: the stations, every rendered clip and its length, the songs that are made, the ads. */
function manifest() {
    const lengths = (group: string) => {
        const idx = readIndex(group), out: Record<string, number> = {};
        let changed = false;
        for (const key of Object.keys(idx).sort()) {
            const f = join(dirOf(group), `${key}.mp3`);
            if (!existsSync(f)) continue;
            if (!(idx[key].dur! > 0)) { idx[key].dur = seconds(f); changed = true; }
            out[key] = idx[key].dur!;
        }
        if (changed) writeIndex(group, idx);
        return out;
    };
    /** each clip's content hash: the address the build serves it under (cached for good) */
    const hashes = (group: string, clips: Record<string, number>) =>
        Object.fromEntries(Object.keys(clips).map((k) => [k, fileHash(readFileSync(join(dirOf(group), `${k}.mp3`)))]));
    const max = (clips: Record<string, number>, prefix: string) =>
        Math.max(0, ...Object.entries(clips).filter(([k]) => k.startsWith(prefix)).map(([, d]) => d));
    const stations = stationIds().map((id) => {
        const st = JSON.parse(readFileSync(join(RADIO, 'stations', id, 'station.json'), 'utf8'));
        const clips = lengths(id);
        // the longest report this DJ can say: one of each kind of sentence, with the pauses between
        const parts = ['greet.', 'time.', 'temp.', 'sky.', 'wind.'].map((p) => max(clips, p)).filter((d) => d > 0);
        const report = Math.ceil((parts.reduce((a, b) => a + b, 0) + REPORT_PAUSE * (parts.length - 1)) * 2) / 2;
        const made = songs(id).filter((s) => s.status !== 'todo' && s.status !== 'idea');
        const playable = made.filter((s) => s.duration! > 0 && s.audio);
        for (const s of made) if (!playable.includes(s)) console.log(`  ${s.id}: status ${s.status} but no duration/audio in its .md: run pnpm radio add again`);
        const words = (s: Song) => { const w = lyricsOf(readFileSync(s.file, 'utf8')); return w ? { words: wordsHash(w) } : {}; };
        return {
            id, name: st.name, freq: st.freq, color: st.color, dj: st.dj?.name ?? '', ads: st.ads !== false, clock: st.clock,
            clips, hashes: hashes(id, clips), report, songs: playable.map((s) => ({ id: s.id, title: s.title, artist: s.artist, dur: s.duration!, file: s.audio!, tags: s.tags,
                ...(s.also.length ? { also: s.also } : {}), ...(s.album ? { album: s.album } : {}),
                ...(s.cover && existsSync(join(RADIO, 'covers', s.cover)) ? { cover: s.cover } : {}), ...words(s) })),
            ...(st.places?.length ? { places: st.places } : {}),
        };
    });
    const adLen = lengths('ads'), adHash = hashes('ads', adLen);
    const num = (v: unknown) => (typeof v === 'string' && v.trim() && Number.isFinite(Number(v)) ? Number(v) : undefined);
    const list = (v: unknown) => (Array.isArray(v) ? v.map(String) : undefined);
    const str = (v: unknown) => (typeof v === 'string' && v ? v : undefined);
    const adList = ads().filter((a) => adLen[`ad.${a.id}`] > 0).map((a) => ({
        id: a.id, kind: a.kind, dur: adLen[`ad.${a.id}`],
        advertiser: str(a.meta.advertiser), link: str(a.meta.link)?.startsWith('https://') ? str(a.meta.link) : undefined,
        from: str(a.meta.from), to: str(a.meta.to), stations: list(a.meta.stations), dayparts: list(a.meta.dayparts),
        maxPerHour: num(a.meta.maxPerHour), weight: num(a.meta.weight), hash: adHash[`ad.${a.id}`],
    }));
    const out = { v: 1, stations, ads: adList, adSeconds: config.ads.maxSecondsPerHour, adGap: config.ads.sameAdGapMinutes * 60 };
    writeFileSync(join(RADIO, 'manifest.json'), JSON.stringify(out) + '\n');
    for (const st of stations) console.log(`${st.id.padEnd(14)} ${Object.keys(st.clips).length} clips, ${st.songs.length} songs, report ${st.report} s`);
    console.log(`ads            ${adList.length}\n→ town/radio/manifest.json`);
}

/** The made songs' files to the R2 bucket elmhood.com plays them from (/radio/songs/*: the
 *  Worker), each once: data/radio/uploaded.json remembers what went up. Needs `wrangler login`. */
function upload() {
    const BUCKET = 'elmhood-radio', log = join(OUT, 'uploaded.json');
    const done: Record<string, string> = existsSync(log) ? JSON.parse(readFileSync(log, 'utf8')) : {};
    let sent = 0, missing = 0;
    for (const s of stationIds().flatMap(songs)) {
        if (!s.audio || s.status === 'todo' || s.status === 'idea') continue;
        if (done[s.audio] && !flag('again')) continue;
        const f = join(OUT, 'songs', s.audio);
        if (!existsSync(f)) { console.log(`  ${s.id}: ${s.audio} isn't on this computer (pnpm radio add it here)`); missing++; continue; }
        console.log(`  ${s.id}: ${s.audio} → r2://${BUCKET}/songs/`);
        execFileSync('pnpm', ['exec', 'wrangler', 'r2', 'object', 'put', `${BUCKET}/songs/${s.audio}`, `--file=${f}`,
            '--content-type=audio/mpeg', '--cache-control=public, max-age=31536000, immutable', '--remote'],
            { cwd: join(ROOT, 'deploy', 'cloudflare'), stdio: 'inherit' });
        done[s.audio] = new Date().toISOString();
        writeFileSync(log, JSON.stringify(done, null, 1) + '\n');
        sent++;
    }
    console.log(`${sent} uploaded${missing ? `, ${missing} not on this computer` : ''}.`);
}

const commands: Record<string, () => unknown> = { status, clips, say, add, cover, report: reportCmd, manifest, upload };
if (!commands[cmd]) {
    console.log('pnpm radio status | clips | say | add | cover | report | manifest | upload   (see the top of tools/scripts/radio.ts)');
    process.exit(1);
}
await commands[cmd]();
