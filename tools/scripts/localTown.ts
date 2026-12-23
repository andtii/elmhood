// The built client and the game server of this checkout, running on this machine for a browser to play: for the browser
// check and the browser round. Built, started, stopped again, their output kept.
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseWorktreeInfo, portsFor, WORKTREE_FILE } from './lanes.ts';

const ROOT = resolve(import.meta.dirname, '..', '..');
const wf = join(ROOT, WORKTREE_FILE);
/** This checkout's own, so two on one machine never meet (.worktree.json; 0 in the main checkout and CI). */
export const SLOT = ((existsSync(wf) && parseWorktreeInfo(readFileSync(wf, 'utf8'))) || portsFor(0)).slot;

/** What the chat's word filter stops here (the real list is never in the repo). */
export const BAD_WORD = 'blorf';

// Console messages that are not the game's fault, each with why it is allowed. Matched against
// the message text; keep this list short and explain every entry.
export const ALLOWED: { re: RegExp; why: string }[] = [
    // software WebGL (SwiftShader) on a runner without a GPU: Chromium reports slow readbacks
    { re: /GPU stall due to ReadPixels/, why: 'SwiftShader performance note, not an error' },
    { re: /WebGL: too many errors|GL_INVALID_OPERATION.*ReadPixels/, why: 'SwiftShader readback warning' },
    // the title screen fetches the game before it is asked for (title/), and WebKit tells when one isn't quick to press
    { re: /was preloaded using link preload but not used/, why: 'the game fetched ahead on the title screen' },
];

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Thrown by a wait's condition to stop waiting at once (a page error: waiting on can't help). */
export class Abort extends Error {}

/** Wait until `fn` returns a truthy value (checked every `every` ms), or throw `what` after `ms`. */
export async function until<T>(what: string, ms: number, fn: () => Promise<T> | T, every = 250): Promise<NonNullable<T>> {
    const end = Date.now() + ms;
    let last: unknown;
    for (;;) {
        try { const v = await fn(); if (v) return v as NonNullable<T>; } catch (e) { if (e instanceof Abort) throw e; last = e; }
        if (Date.now() > end) throw new Error(`timed out after ${ms / 1000} s waiting for ${what}${last ? ` (last error: ${String(last).slice(0, 300)})` : ''}`);
        await sleep(every);
    }
}

export class LocalTown {
    readonly client: string;
    /** The join key of this run (a fresh one each time). */
    readonly joinKey = randomBytes(24).toString('base64url');
    /** the game server running now */
    server: ChildProcess | null = null;
    private readonly bin = join(ROOT, 'server', 'target', 'velt', process.platform === 'win32' ? 'elmhood-server.exe' : 'elmhood-server');
    private readonly procs: ChildProcess[] = [];
    private readonly logs: (() => void)[] = [];
    private stopping = false;
    readonly ports: { client: number; server: number };
    private readonly out: string;
    private readonly log: (s: string) => void;
    private readonly slow: number;
    /** `slow`: every wait so many times as long. */
    constructor(ports: { client: number; server: number }, out: string, log: (s: string) => void, slow = 1) {
        this.ports = ports; this.out = out; this.log = log; this.slow = slow;
        this.client = `http://127.0.0.1:${ports.client}`;
    }

    private start(name: string, cmd: string, args: string[], cwd: string, env: Record<string, string> = {}): ChildProcess {
        // its own process group, so stopping it stops everything it started (pnpm -> vite)
        const p = spawn(cmd, args, { cwd, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'], detached: process.platform !== 'win32' });
        const lines: string[] = [];
        const keep = (b: Buffer) => { for (const l of b.toString().split('\n')) if (l.trim()) { lines.push(l); if (lines.length > 200) lines.shift(); } };
        p.stdout!.on('data', keep); p.stderr!.on('data', keep);
        p.on('exit', (code, sig) => { if (!this.stopping) this.log(`${name} exited (${code ?? sig}); its last lines:\n  ${lines.slice(-20).join('\n  ')}`); });
        this.procs.push(p);
        this.logs.push(() => writeFileSync(join(this.out, `${name}.log`), lines.join('\n') + '\n'));
        return p;
    }
    /** What they have said, into `out`. */
    writeLogs() { for (const w of this.logs) w(); }

    stop() {
        this.stopping = true;
        for (const p of this.procs) {
            if (p.exitCode != null || p.pid == null) continue;
            try {
                if (process.platform === 'win32') execFileSync('taskkill', ['/PID', String(p.pid), '/T', '/F'], { stdio: 'ignore' });
                else process.kill(-p.pid, 'SIGTERM');
            } catch { /* gone */ }
        }
    }

    /** `readable`: the client with its functions' names and source maps, for a profile (perf-read.ts). */
    async build(readable = false) {
        this.log('building the client (pnpm build) and the server (velt build)');
        const run = (cmd: string, args: string[], cwd: string, env: Record<string, string> = {}) => new Promise<void>((ok, fail) => {
            spawn(cmd, args, { cwd, stdio: ['ignore', 'ignore', 'inherit'], shell: process.platform === 'win32', env: { ...process.env, ...env } })
                .on('error', fail).on('exit', (code, sig) => (code === 0 ? ok() : fail(new Error(`${cmd} ${args.join(' ')} failed (${code ?? sig})`))));
        });
        // beside each other: the server's is one processor's work, and most of the client's too
        // (the town map's picture packed quickly, where CI has none kept: nobody downloads this one)
        const both = [run('pnpm', readable ? ['--filter', 'client', 'exec', 'vite', 'build', '--minify', 'false', '--sourcemap', 'true'] : ['build'], ROOT, { ELMHOOD_MAP_QUICK: '1' }), run('velt', ['build'], join(ROOT, 'server'))];
        // (both ended before one that failed is told of)
        for (const r of await Promise.allSettled(both)) if (r.status === 'rejected') throw r.reason;
    }

    startServer(name: string): ChildProcess {
        // the rush hour all day, so there are cars whatever the time
        return (this.server = this.start(name, this.bin, ['serve', '--port', String(this.ports.server), '--traffic-busy', '100', '--events', 'sample', '--planes', 'off'], join(ROOT, 'server'), { JOIN_KEY: this.joinKey, NAME_BLOCKLIST: BAD_WORD }));
    }

    async serve() {
        if (!existsSync(this.bin)) throw new Error(`no server binary at ${this.bin} (run without --no-build)`);
        // accounts on, as on elmhood.com: the preview's /api/join signs join tokens with this key
        // (apps/client/vite.config.ts, devAccounts) and the server checks them with it
        this.startServer('server');
        this.start('client', 'pnpm', ['--filter', 'client', 'exec', 'vite', 'preview', '--port', String(this.ports.client), '--strictPort', '--host', '127.0.0.1'], ROOT,
            // songs as silent stand-ins of their length: the real ones live in R2, not on the runner
            // (and Folkets Hus' programme from the saved page: its site is read once a week, by elmhood.com alone)
            { ELMHOOD_SERVER_PORT: String(this.ports.server), JOIN_KEY: this.joinKey, ELMHOOD_RADIO_STANDIN: '1', ELMHOOD_FOLK_STANDIN: '1', ELMHOOD_FOLKAN: join(ROOT, 'packages/protocol/src/folkan.fixture.html') });
        await until(`the server on :${this.ports.server}/health`, 60000 * this.slow, async () => (await fetch(`http://127.0.0.1:${this.ports.server}/health`)).ok, 300);
        await until(`the client on ${this.client}`, 60000 * this.slow, async () => (await fetch(this.client)).ok, 300);
        this.log(`server :${this.ports.server}, client ${this.client}`);
    }
}
