// ElevenLabs, for the tools that make the game's voices and sounds (`pnpm radio`, `folk`, `station`).
// Key: ELEVENLABS_API_KEY in the environment or server/.env (git-ignored). Where a network proxy
// adds the key itself (a Claude cloud session), ELEVENLABS_API_KEY=proxy-injected and
// NODE_USE_ENV_PROXY=1 (Node's fetch ignores HTTPS_PROXY without it).
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

function apiKey(): string {
    const v = process.env.ELEVENLABS_API_KEY?.trim();
    if (v) return v;
    const env = join(resolve(import.meta.dirname, '..', '..'), 'server', '.env');
    if (existsSync(env)) for (const line of readFileSync(env, 'utf8').split('\n')) {
        const m = /^\s*ELEVENLABS_API_KEY\s*=\s*"?([^"\s]*)"?/.exec(line);
        if (m?.[1]) return m[1];
    }
    throw new Error('no ElevenLabs key: set ELEVENLABS_API_KEY or put it in server/.env');
}

/** Asks ElevenLabs for audio (mp3); tries again when it is busy, stops when out of credits. */
export async function elevenlabs(path: string, body: unknown): Promise<Buffer> {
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
