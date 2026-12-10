// `pnpm folk`: the townsfolk's voices and sounds (town/folk/README.md).
//
//   pnpm folk status                       clips and sounds wanted, made, missing; characters left to voice
//   pnpm folk say [--voice id] [--only <category prefix>] [--dry-run] [--yes] [--limit n]
//                                          voice the missing or changed lines with ElevenLabs
//   pnpm folk say --redo <file>            voice again the clips listed in <file> (`<voice>/<key>` a line),
//                                          for takes that came out wrong
//   pnpm folk sfx [--only <key prefix>] [--dry-run] [--limit n]
//                                          make the missing or changed sounds with ElevenLabs
//   pnpm folk upload                       the clips not yet in R2 to the bucket elmhood.com serves them
//                                          from (folk/ in elmhood-radio); needs `wrangler login`
//   pnpm folk manifest                     town/folk/manifest.json: what the game plays, with lengths
//
// Clips go to town/folk/voice/<voice>/<key>.mp3 and town/folk/sfx/<key>.mp3, which git ignores (too
// many): they live in R2, and on the computer that made them. Each folder has an index.json, which
// is committed: what each clip was made from, its length, and whether that take is in R2 (`up`).
// A clip is made again only when its words, voice, model or prompt change. Voices are mono 24 kHz 48 kbit/s, trimmed and
// levelled; loops keep their length (they were made to loop) and are only turned up or down.
// Key: ELEVENLABS_API_KEY in the environment or server/.env (git-ignored). Where a network proxy
// adds the key itself (a Claude cloud session), ELEVENLABS_API_KEY=proxy-injected and
// NODE_USE_ENV_PROXY=1 (Node's fetch ignores HTTPS_PROXY without it).
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { chars, manifestOf, sfxJobs, voiceJobs, type Folk, type SfxJob, type VoiceJob } from './folkContent.ts';

const ROOT = resolve(import.meta.dirname, '..', '..');
const FOLK = join(ROOT, 'town', 'folk');
const CONFIRM_OVER = 1500;     // characters: ask for --yes above this
const AT_ONCE = 4;             // requests in flight

const folk: Folk = JSON.parse(readFileSync(join(FOLK, 'folk.json'), 'utf8'));
const args = process.argv.slice(2);
const cmd = args[0] ?? 'status';
const flag = (name: string) => args.includes(`--${name}`);
const opt = (name: string) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };

/** `up`: the hash of the take that is in R2 (`pnpm folk upload`); a take made since isn't up yet */
type Index = Record<string, { hash: string; chars?: number; dur: number; up?: string }>;
const readIndex = (dir: string): Index => { try { return JSON.parse(readFileSync(join(FOLK, dir, 'index.json'), 'utf8')); } catch { return {}; } };
const writeIndex = (dir: string, idx: Index) => {
    mkdirSync(join(FOLK, dir), { recursive: true });
    const sorted = Object.fromEntries(Object.entries(idx).sort(([a], [b]) => (a < b ? -1 : 1)));
    writeFileSync(join(FOLK, dir, 'index.json'), JSON.stringify(sorted, null, 1) + '\n');
};
/** made from these words or this prompt: on this computer, or in R2 (made elsewhere) */
const fresh = (idx: Index, dir: string, key: string, hash: string) =>
    idx[key]?.hash === hash && (existsSync(join(FOLK, dir, `${key}.mp3`)) || idx[key]!.up === hash);

function apiKey(): string {
    const v = process.env.ELEVENLABS_API_KEY?.trim();
    if (v) return v;
    const env = join(ROOT, 'server', '.env');
    if (existsSync(env)) for (const line of readFileSync(env, 'utf8').split('\n')) {
        const m = /^\s*ELEVENLABS_API_KEY\s*=\s*"?([^"\s]*)"?/.exec(line);
        if (m?.[1]) return m[1];
    }
    throw new Error('no ElevenLabs key: set ELEVENLABS_API_KEY or put it in server/.env');
}

async function post(path: string, body: unknown): Promise<Buffer> {
    for (let attempt = 1; ; attempt++) {
        const res = await fetch(`https://api.elevenlabs.io${path}`, {
            method: 'POST',
            headers: { 'xi-api-key': apiKey(), 'content-type': 'application/json', accept: 'audio/mpeg' },
            body: JSON.stringify(body),
        });
        if (res.ok) return Buffer.from(await res.arrayBuffer());
        const text = await res.text();
        // busy or a hiccup: wait and try again; out of credits: stop
        if ((res.status === 429 || res.status >= 500) && !/quota/i.test(text) && attempt < 8) { await new Promise((r) => setTimeout(r, 3000 * attempt)); continue; }
        throw new Error(`ElevenLabs ${res.status}: ${text.slice(0, 300)}`);
    }
}

const seconds = (file: string) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' }).trim());
const TRIM = 'silenceremove=start_periods=1:start_threshold=-48dB,areverse,silenceremove=start_periods=1:start_threshold=-48dB,areverse';

/** Re-encode `raw` small and level into `out`: trimmed and normalised, or (a loop) only turned to the target. */
function encode(raw: Buffer, out: string, kind: 'voice' | 'sfx' | 'loop') {
    const tmp = join(tmpdir(), `folk-${process.pid}-${Math.random().toString(36).slice(2)}.mp3`);
    writeFileSync(tmp, raw);
    const part = `${out}.part.mp3`;
    try {
        let af: string;
        if (kind === 'loop') {
            // measured first, then one gain for the whole loop: a gain that changes over time would break the seam
            af = 'anull';
            const log = spawnSync('ffmpeg', ['-hide_banner', '-i', tmp, '-af', 'loudnorm=I=-22:TP=-2:print_format=json', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
            const i = Number(/"input_i"\s*:\s*"(-?[\d.]+)"/.exec(log)?.[1]);
            if (Number.isFinite(i)) af = `volume=${Math.min(12, -22 - i).toFixed(2)}dB`;
        } else af = `${TRIM},loudnorm=I=${kind === 'voice' ? -18 : -20}:TP=-2`;
        const rate = kind === 'voice' ? ['-ar', '24000', '-b:a', '48k'] : ['-ar', '32000', '-b:a', '64k'];
        execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', tmp, '-af', af, '-ac', '1', ...rate, part]);
        renameSync(part, out);
    } finally { rmSync(tmp, { force: true }); rmSync(part, { force: true }); }
}

/** Runs `work` over `items`, AT_ONCE at a time; stops at the first error after the ones in flight finish. */
async function pool<T>(items: T[], work: (t: T) => Promise<void>) {
    let next = 0, failed: unknown = null;
    const lane = async () => { while (!failed && next < items.length) { const t = items[next++]!; try { await work(t); } catch (e) { failed = e; } } };
    await Promise.all(Array.from({ length: AT_ONCE }, lane));
    if (failed) throw failed;
}

function missingVoice(): VoiceJob[] {
    const redo = opt('redo');
    if (redo) {
        const want = new Set(readFileSync(redo, 'utf8').split('\n').map((l) => l.trim()).filter(Boolean));
        return voiceJobs(folk).filter((j) => want.has(`${j.voice.id}/${j.key}`));
    }
    const only = opt('only'), voice = opt('voice'), idx = new Map<string, Index>();
    return voiceJobs(folk).filter((j) => (!only || j.cat.startsWith(only)) && (!voice || j.voice.id === voice)).filter((j) => {
        const dir = `voice/${j.voice.id}`;
        if (!idx.has(dir)) idx.set(dir, readIndex(dir));
        return !fresh(idx.get(dir)!, dir, j.key, j.hash);
    });
}

function missingSfx(): SfxJob[] {
    const only = opt('only'), idx = readIndex('sfx');
    return sfxJobs(folk).filter((j) => (!only || j.key.startsWith(only)) && !fresh(idx, 'sfx', j.key, j.hash));
}

async function say() {
    const jobs = missingVoice().slice(0, Number(opt('limit') ?? Infinity));
    const total = jobs.reduce((n, j) => n + chars(j.text), 0);
    console.log(`${jobs.length} lines to voice, ${total} characters.`);
    if (!jobs.length || flag('dry-run')) { for (const j of jobs.slice(0, 40)) console.log(`  ${j.voice.id}/${j.key}: ${j.text}`); return; }
    if (total > CONFIRM_OVER && !flag('yes')) { console.log(`Over ${CONFIRM_OVER} characters: run again with --yes to spend them (or --limit / --only / --voice).`); return; }
    const idx = new Map<string, Index>();
    let done = 0;
    await pool(jobs, async (j) => {
        const dir = `voice/${j.voice.id}`, out = join(FOLK, dir, `${j.key}.mp3`);
        mkdirSync(join(FOLK, dir), { recursive: true });
        const raw = await post(`/v1/text-to-speech/${j.voice.voice}?output_format=${folk.tts.format}`, { text: j.text, model_id: folk.tts.model, language_code: folk.tts.language });
        encode(raw, out, 'voice');
        if (!idx.has(dir)) idx.set(dir, readIndex(dir));
        const i = idx.get(dir)!;
        i[j.key] = { hash: j.hash, chars: chars(j.text), dur: seconds(out) };
        writeIndex(dir, i);      // after every clip: a stopped run resumes where it was
        if (++done % 25 === 0 || done === jobs.length) console.log(`  ${done}/${jobs.length}`);
    });
}

async function sfx() {
    const jobs = missingSfx().slice(0, Number(opt('limit') ?? Infinity));
    console.log(`${jobs.length} sounds to make, ${jobs.reduce((n, j) => n + j.seconds, 0).toFixed(0)} s.`);
    if (!jobs.length || flag('dry-run')) { for (const j of jobs) console.log(`  ${j.key} (${j.seconds} s${j.loop ? ', loop' : ''}): ${j.prompt}`); return; }
    const idx = readIndex('sfx');
    let done = 0;
    await pool(jobs, async (j) => {
        const out = join(FOLK, 'sfx', `${j.key}.mp3`);
        mkdirSync(join(FOLK, 'sfx'), { recursive: true });
        const raw = await post('/v1/sound-generation?output_format=mp3_44100_128', { text: j.prompt, duration_seconds: j.seconds, loop: j.loop, prompt_influence: 0.5 });
        encode(raw, out, j.loop ? 'loop' : 'sfx');
        idx[j.key] = { hash: j.hash, dur: seconds(out) };
        writeIndex('sfx', idx);
        console.log(`  ${++done}/${jobs.length} ${j.key}`);
    });
}

function manifest() {
    const idx = new Map<string, Index>();
    const m = manifestOf(folk, (path) => {
        const dir = path.slice(0, path.lastIndexOf('/')), key = path.slice(dir.length + 1, -4);
        if (!idx.has(dir)) idx.set(dir, readIndex(dir));
        const e = idx.get(dir)![key];
        return e ? e.dur : null;
    });
    writeFileSync(join(FOLK, 'manifest.json'), JSON.stringify(m) + '\n');
    const lines = m.voices.reduce((n, v) => n + Object.values(v.lines).reduce((k, l) => k + l.length, 0), 0);
    console.log(`town/folk/manifest.json: ${m.voices.length} voices, ${lines} lines, ${Object.values(m.sfx).reduce((n, l) => n + l.length, 0)} sounds (${m.loops.length} loops).`);
}

/** Every clip whose take isn't in R2 yet goes up, in batches (each recorded in its index as it lands). */
function upload() {
    const BUCKET = 'elmhood-radio', BATCH = 250;
    const dirs = ['sfx', ...folk.voices.map((v) => `voice/${v.id}`)];
    const todo: { dir: string; key: string }[] = [];
    let missing = 0;
    for (const dir of dirs) for (const [key, e] of Object.entries(readIndex(dir))) {
        if (e.up === e.hash && !flag('again')) continue;
        if (!existsSync(join(FOLK, dir, `${key}.mp3`))) { console.log(`  ${dir}/${key}.mp3 isn't on this computer (made elsewhere: upload it there)`); missing++; continue; }
        todo.push({ dir, key });
    }
    console.log(`${todo.length} clips to upload to r2://${BUCKET}/folk/.`);
    if (flag('dry-run')) return;
    const list = join(tmpdir(), `folk-upload-${process.pid}.json`);
    for (let i = 0; i < todo.length; i += BATCH) {
        const batch = todo.slice(i, i + BATCH);
        writeFileSync(list, JSON.stringify(batch.map((c) => ({ key: `folk/${c.dir}/${c.key}.mp3`, file: join(FOLK, c.dir, `${c.key}.mp3`) }))));
        try {
            execFileSync('pnpm', ['exec', 'wrangler', 'r2', 'bulk', 'put', BUCKET, `--filename=${list}`, '--remote', '--concurrency=16',
                '--content-type=audio/mpeg', '--cache-control=public, max-age=86400'],
                { cwd: join(ROOT, 'deploy', 'cloudflare'), stdio: ['ignore', 'ignore', 'inherit'] });
        } finally { rmSync(list, { force: true }); }
        for (const dir of new Set(batch.map((c) => c.dir))) {
            const idx = readIndex(dir);
            for (const c of batch) if (c.dir === dir) idx[c.key]!.up = idx[c.key]!.hash;
            writeIndex(dir, idx);
        }
        console.log(`  ${Math.min(i + BATCH, todo.length)}/${todo.length}`);
    }
    console.log(`${todo.length} uploaded${missing ? `, ${missing} not on this computer` : ''}. Commit the index.json files.`);
}

function status() {
    const all = voiceJobs(folk), want = missingVoice(), sounds = sfxJobs(folk), soundsWanted = missingSfx();
    console.log(`voices: ${folk.voices.length}, categories: ${Object.keys(folk.lines).length}, lines: ${Object.values(folk.lines).reduce((n, c) => n + c.lines.length, 0)}`);
    console.log(`clips: ${all.length - want.length}/${all.length} voiced, ${want.reduce((n, j) => n + chars(j.text), 0)} characters to go`);
    console.log(`sounds: ${sounds.length - soundsWanted.length}/${sounds.length} made`);
    const notUp = ['sfx', ...folk.voices.map((v) => `voice/${v.id}`)].reduce((n, d) => n + Object.values(readIndex(d)).filter((e) => e.up !== e.hash).length, 0);
    console.log(`in R2: ${notUp ? `${notUp} clips not uploaded yet (pnpm folk upload)` : 'all'}`);
}

switch (cmd) {
    case 'status': status(); break;
    case 'say': await say(); break;
    case 'sfx': await sfx(); break;
    case 'manifest': manifest(); break;
    case 'upload': upload(); break;
    default: console.log('pnpm folk status | say | sfx | upload | manifest  (see tools/scripts/folk.ts)'); process.exitCode = 1;
}
