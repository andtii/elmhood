// `pnpm station`: the station's announcer (apps/client/src/ambience/clips, README.md beside it).
//
//   pnpm station status                  clips wanted, made, missing; characters left to voice
//   pnpm station say [--only <key prefix>] [--again] [--dry-run] [--yes]
//                                        voice the missing or changed phrases with ElevenLabs
//                                        (--again: the ones of --only once more, as another take)
//
// clips/phrases.txt has a line per clip: `key|words|what is said just before` (the last for the tone
// of voice, not spoken). The mp3s and index.json (what each was made from) are committed.
// Key: see eleven.ts.
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { elevenlabs } from './eleven.ts';

const CLIPS = resolve(import.meta.dirname, '..', '..', 'apps', 'client', 'src', 'ambience', 'clips');
const VOICE = '2z4pujvcLHrr5ilDhLnD';        // Karin (ElevenLabs Voice Library)
// steadier than v3 on words this short, and it takes in what comes before
const MODEL = 'eleven_multilingual_v2';
const SPEED = 0.85;                          // an announcer takes the time
const LEVEL = -20;                           // dB, the clips' mean
const CONFIRM_OVER = 1500;                  // characters: ask for --yes above this
const TRIM = 'silenceremove=start_periods=1:start_threshold=-48dB,areverse,silenceremove=start_periods=1:start_threshold=-48dB,areverse';

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const opt = (name: string) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };

/** `take`: which try it is, so that another one can be had of a clip that came out wrong */
type Index = Record<string, { hash: string; take: number }>;
const INDEX = join(CLIPS, 'index.json');
const index: Index = existsSync(INDEX) ? JSON.parse(readFileSync(INDEX, 'utf8')) : {};
const save = () => writeFileSync(INDEX, JSON.stringify(Object.fromEntries(Object.entries(index).sort(([a], [b]) => (a < b ? -1 : 1))), null, 1) + '\n');

const phrases = readFileSync(join(CLIPS, 'phrases.txt'), 'utf8').trim().split('\n').map((l) => {
    const [key = '', text = '', before = ''] = l.split('|');
    return { key, text, before, hash: createHash('sha1').update(`${VOICE}|${MODEL}|${SPEED}|${before}|${text}`).digest('hex').slice(0, 12) };
});
const file = (key: string) => join(CLIPS, `${key}.mp3`);
const wanted = () => phrases.filter((p) => index[p.key]?.hash !== p.hash || !existsSync(file(p.key)));
const chars = (ps: { text: string }[]) => ps.reduce((n, p) => n + [...p.text].length, 0);

/** Trimmed, level and small: a loudspeaker carries no more than this. (loudnorm can't measure clips this short.) */
function encode(raw: Buffer, out: string) {
    const tmp = join(tmpdir(), `station-${process.pid}.mp3`), part = `${tmp}.part.mp3`;
    writeFileSync(tmp, raw);
    try {
        const log = spawnSync('ffmpeg', ['-hide_banner', '-i', tmp, '-af', `${TRIM},volumedetect`, '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
        const gain = LEVEL - Number(/mean_volume: (-?[\d.]+) dB/.exec(log)?.[1] ?? LEVEL);
        execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', tmp, '-af', `${TRIM},volume=${gain.toFixed(2)}dB,alimiter=limit=0.8:level=false`, '-ac', '1', '-ar', '22050', '-b:a', '40k', part]);
        renameSync(part, out);
    } finally { rmSync(tmp, { force: true }); rmSync(part, { force: true }); }
}

async function say() {
    const only = opt('only') ?? '';
    const jobs = (flag('again') && only ? phrases : wanted()).filter((p) => p.key.startsWith(only));
    console.log(`${jobs.length} phrases to voice, ${chars(jobs)} characters.`);
    if (!jobs.length || flag('dry-run')) { for (const p of jobs) console.log(`  ${p.key}: ${p.text}`); return; }
    if (chars(jobs) > CONFIRM_OVER && !flag('yes')) { console.log(`Over ${CONFIRM_OVER} characters: run again with --yes to spend them (or --only).`); return; }
    for (const [i, p] of jobs.entries()) {
        const take = index[p.key]?.hash === p.hash ? index[p.key]!.take + 1 : 1;
        encode(await elevenlabs(`/v1/text-to-speech/${VOICE}?output_format=mp3_44100_128`, {
            text: p.text, model_id: MODEL, seed: take, ...(p.before ? { previous_text: p.before } : {}),
            voice_settings: { stability: 0.75, similarity_boost: 0.8, style: 0, use_speaker_boost: true, speed: SPEED },
        }), file(p.key));
        index[p.key] = { hash: p.hash, take };
        save();      // after every clip: a stopped run resumes where it was
        if ((i + 1) % 25 === 0 || i + 1 === jobs.length) console.log(`  ${i + 1}/${jobs.length}`);
    }
}

switch (args[0] ?? 'status') {
    case 'status': console.log(`${phrases.length - wanted().length}/${phrases.length} clips made, ${chars(wanted())} characters to go`); break;
    case 'say': await say(); break;
    default: console.log('pnpm station status | say  (see tools/scripts/station.ts)'); process.exitCode = 1;
}
