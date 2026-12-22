// The server's tests, a share of them: CI runs them in jobs side by side (SERVER_SHARDS in ci-jobs.ts). `velt test`
// compiles each file to a program of its own, the whole server in it, and that took most of the time (some 7 s of a
// processor a file, 12 s for all the files in one). So the files are run in a few programs: each is a file written here
// that calls the tests of many (groupSource). A group that doesn't pass is run again file by file, so the report names the
// test, and says when each file passes by itself: then they share something, and that is a fault too.
//
//   node tools/scripts/server-tests.ts --shard 1/2      (all of them, a program each: `velt test` in server/)
import { spawn } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { opt } from './args.ts';

/** These count or keep something for the whole program (what the server has measured, warned of or fetched so far), and
 *  their tests are about that: each is a program of its own. */
export const ALONE: readonly string[] = ['protocol', 'steps', 'testplayers', 'trainkeep', 'trains'].map((n) => `tests/${n}.test.velt`);

/** The files that take longest to run (10 to 20 s each: they wait for the server's clock), dealt out first so no two are in one program. */
export const LONG: readonly string[] = ['map', 'chat', 'bikes', 'testplayers'].map((n) => `tests/${n}.test.velt`);

/** Of `files`, share `shard` ("2/3" is the second of three): every nth, the long ones first, so neighbours, which are often alike, part. */
export function shareOf(files: readonly string[], shard: string): string[] {
    const [, i, n] = /^(\d+)\/(\d+)$/.exec(shard)?.map(Number) ?? [];
    if (!i || !n || i > n) throw new Error(`--shard ${shard}: 1/3, 2/3 or 3/3 for three shares`);
    const rest = files.filter((f) => !LONG.includes(f)).sort();
    return [...LONG.filter((f) => files.includes(f)), ...rest].filter((_, k) => k % n === i - 1);
}

/** The server's test files, as `velt test` finds them: from server/. */
export const testFiles = (server: string) => readdirSync(server, { recursive: true, encoding: 'utf8' })
    .map((f) => f.replaceAll('\\', '/')).filter((f) => /\.test\.(velt|tsx?)$/.test(f) && !/(^|\/)(target|node_modules)\//.test(f));

/** The files as programs, `n` of them for those that can be together. */
export function groupsOf(files: readonly string[], n: number): string[][] {
    const together = files.filter((f) => !ALONE.includes(f));
    const groups = Array.from({ length: n }, (_, i) => together.filter((_, k) => k % n === i)).filter((g) => g.length);
    return [...groups, ...files.filter((f) => ALONE.includes(f)).map((f) => [f])];
}

/** The tests in a test file's text, as `velt test` finds them. */
export const testsIn = (text: string) => [...text.matchAll(/^export (async )?function (test_\w+)\(/gm)].map((m) => ({ name: m[2]!, wait: !!m[1] }));

/** A test file that runs all the tests of `files`, each under its file's name; `from` leads from it to server/. */
export function groupSource(files: readonly string[], read: (file: string) => string, from: string): { text: string; tests: number } {
    const imports: string[] = [], calls: string[] = [];
    for (const f of files) {
        const key = basename(f).replace(/\.test\.\w+$/, '').replace(/\W/g, '_');
        for (const { name, wait } of testsIn(read(f))) {
            imports.push(`import { ${name} as ${key}_${name} } from "${from}/${f.replace(/\.\w+$/, '')}";`);
            calls.push(`export ${wait ? 'async ' : ''}function test_${key}__${name.slice(5)}() {\n  ${wait ? 'await ' : ''}${key}_${name}();\n}`);
        }
    }
    return { text: `${imports.join('\n')}\n\n${calls.join('\n\n')}\n`, tests: calls.length };
}

/** Did `velt test` say that `n` tests passed and none failed? (Passed is only what says so: a file in which no test ran has not been tested.) */
export const allPassed = (out: string, n: number) => n > 0 && new RegExp(`test result: ok\\. ${n} passed; 0 failed`).test(out);

if (import.meta.main) {
    const server = resolve(import.meta.dirname, '..', '..', 'server'), read = (f: string) => readFileSync(join(server, f), 'utf8');
    const files = shareOf(testFiles(server), opt('shard') ?? ''), cores = availableParallelism(), failed: string[] = [];
    if (!files.length) throw new Error('no test files');
    const dir = 'target/test-groups';
    mkdirSync(join(server, dir), { recursive: true });

    /** Run one test file with `tests` tests in it: did it pass? */
    const run = (file: string, tests: number, what: string) => new Promise<boolean>((done) => {
        const t = Date.now(), out: Buffer[] = [];
        const p = spawn('velt', ['test', join(server, file)], { cwd: server, stdio: ['ignore', 'pipe', 'pipe'] });
        p.stdout.on('data', (b) => out.push(b)); p.stderr.on('data', (b) => out.push(b));
        const end = (ok: boolean, why = '') => {
            const text = Buffer.concat(out).toString(), good = ok && allPassed(text, tests);
            console.log(`== ${what}, ${((Date.now() - t) / 1000).toFixed(0)} s, ${good ? `${tests} tests ok` : 'FAILED'}${why}\n${text.trimEnd()}`);
            done(good);
        };
        p.on('error', (e) => end(false, `: ${e.message}`));
        p.on('close', (code, sig) => end(code === 0, sig ? `: ${sig}` : code ? `: exit ${code}` : ''));
    });
    const each = async <T>(todo: T[], fn: (t: T, i: number) => Promise<void>) => {
        let next = 0;
        await Promise.all(Array.from({ length: cores }, async () => { while (next < todo.length) { const i = next++; await fn(todo[i]!, i); } }));
    };
    const alone = (f: string) => run(f, testsIn(read(f)).length, f);

    const again: string[][] = [];
    await each(groupsOf(files, cores), async (g, i) => {
        if (g.length === 1) { if (!await alone(g[0]!)) failed.push(g[0]!); return; }
        const { text, tests } = groupSource(g, read, '../..'), file = `${dir}/group${i + 1}.test.velt`;
        writeFileSync(join(server, file), text);
        if (!await run(file, tests, `${g.length} files together (${g.map((f) => basename(f).split('.')[0]).join(', ')})`)) again.push(g);
    });
    if (again.length) console.log(`\n${again.length} group(s) did not pass: their files again, one by one`);
    for (const g of again) {
        const bad: string[] = [];
        await each(g, async (f) => { if (!await alone(f)) bad.push(f); });
        failed.push(...bad.length ? bad : [`(together only) ${g.join(' ')}: each passes by itself, so they share something or one is unsteady; the failing test is named above, where they ran together`]);
    }
    console.log(failed.length ? `\nFAILED: ${failed.join(', ')}` : `\n${files.length} files, all ok`);
    process.exit(failed.length ? 1 : 0);
}
