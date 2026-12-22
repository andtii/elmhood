// The server's tests, a share of them: CI runs them in jobs side by side (SERVER_SHARDS in ci-jobs.ts), since each file is
// compiled to a program of its own and that takes most of the time. `velt test` takes one file or all.
//
//   node tools/scripts/server-tests.ts --shard 1/2      (all of them: `velt test` in server/)
import { spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join, resolve } from 'node:path';
import { opt } from './args.ts';

/** Of `files`, share `shard` ("2/3" is the second of three): every nth, so neighbours, which are often alike, part. */
export function shareOf(files: readonly string[], shard: string): string[] {
    const [, i, n] = /^(\d+)\/(\d+)$/.exec(shard)?.map(Number) ?? [];
    if (!i || !n || i > n) throw new Error(`--shard ${shard}: 1/3, 2/3 or 3/3 for three shares`);
    return files.toSorted().filter((_, k) => k % n === i - 1);
}

/** The server's test files, as `velt test` finds them: from server/. */
export const testFiles = (server: string) => readdirSync(server, { recursive: true, encoding: 'utf8' })
    .map((f) => f.replaceAll('\\', '/')).filter((f) => /\.test\.(velt|tsx?)$/.test(f) && !/(^|\/)(target|node_modules)\//.test(f));

if (import.meta.main) {
    const server = resolve(import.meta.dirname, '..', '..', 'server');
    const files = shareOf(testFiles(server), opt('shard') ?? ''), todo = [...files], failed: string[] = [];
    if (!files.length) throw new Error('no test files');
    const one = (file: string) => new Promise<void>((done) => {
        const t = Date.now(), out: Buffer[] = [];
        const p = spawn('velt', ['test', join(server, file)], { cwd: server, stdio: ['ignore', 'pipe', 'pipe'] });
        p.stdout.on('data', (b) => out.push(b)); p.stderr.on('data', (b) => out.push(b));
        const end = (ok: boolean, why = '') => {
            // passed is only what says so: a file in which no test ran has not been tested
            if (!ok || !/test result: ok\. [1-9]\d* passed/.test(Buffer.concat(out).toString())) failed.push(file);
            console.log(`== ${file}, ${((Date.now() - t) / 1000).toFixed(0)} s${why}\n${Buffer.concat(out).toString().trimEnd()}`);
            done();
        };
        p.on('error', (e) => end(false, `: ${e.message}`));
        p.on('close', (code) => end(code === 0));
    });
    await Promise.all(Array.from({ length: availableParallelism() }, async () => { for (let f; (f = todo.shift());) await one(f); }));
    console.log(failed.length ? `\nFAILED: ${failed.join(', ')}` : `\n${files.length} files, all ok`);
    process.exit(failed.length ? 1 : 0);
}
