// The game server in a Linux container with the limits of a Cloudflare one, for `pnpm load --cores`
// (load.ts): what matters there is how little processor it has, which a Mac or PC doesn't show.
// Needs Docker. The container has a name of its own and is gone afterwards; no image is built: the
// server and town/ are read from this checkout.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

// as deploy/cloudflare/Dockerfile
const IMAGE = 'gcr.io/distroless/cc-debian12:nonroot';

/** Builds this checkout's server for Linux on this computer's processor: the file. */
export function buildLinuxServer(root: string): string {
    const out = join(root, 'server/target/load-linux/elmhood-server');
    mkdirSync(join(out, '..'), { recursive: true });
    execFileSync('velt', ['build', '--release', '--target', `${process.arch === 'arm64' ? 'aarch64' : 'x86_64'}-unknown-linux-gnu`, '-o', out], { cwd: join(root, 'server'), stdio: ['ignore', 'ignore', 'inherit'] });
    return out;
}

/** The settings (`ENV`) the live container has, by its Dockerfile. */
export const liveEnv = (dockerfile: string) => [...dockerfile.matchAll(/^ENV (\w+)=(\S+)$/gm)].map((m): [name: string, value: string] => [m[1]!, m[2]!]);

/** Starts it on `port` of this computer alone; `stop` removes it. */
export async function startBox(o: { root: string; server: string; port: number; key: string; cores: number; memory: number }): Promise<{ stop(): void }> {
    const name = `elmhood-load-${o.port}`, docker = (...a: string[]) => execFileSync('docker', a, { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, JOIN_KEY: o.key } }).toString();
    const stop = () => { try { docker('rm', '-f', name); } catch { /* not there */ } };
    stop();
    // up to a whole core on one processor, as the live one shows: spread over this computer's, parts of so small a
    // share lie unused on one while a thread on another waits for the next 100 ms
    // one set here goes before the live one's: VELT_RESCUE=1 pnpm load ...
    const env = liveEnv(readFileSync(join(o.root, 'deploy/cloudflare/Dockerfile'), 'utf8')).flatMap(([k, v]) => ['-e', `${k}=${process.env[k] ?? v}`]);
    const pin = o.cores <= 1 ? ['--cpuset-cpus', '0'] : [];
    docker('run', '-d', '--name', name, '--cpus', String(o.cores), ...pin, '--memory', `${o.memory}m`, '--memory-swap', `${o.memory}m`, '-p', `127.0.0.1:${o.port}:8080`, '-e', 'JOIN_KEY', ...env,
        '-v', `${resolve(o.server)}:/app/elmhood-server:ro`, '-v', `${join(o.root, 'town')}:/app/town:ro`, '-w', '/app', '--entrypoint', '/app/elmhood-server', IMAGE, 'serve', '--host', '0.0.0.0', '--port', '8080', '--town', '/app/town');
    for (let i = 0; i < 120; i++) {
        try { if ((await fetch(`http://127.0.0.1:${o.port}/health`, { signal: AbortSignal.timeout(2000) })).ok) return { stop }; } catch { /* not yet */ }
        await new Promise((r) => setTimeout(r, 500));
    }
    const said = (() => { try { return docker('logs', '--tail', '5', name); } catch { return ''; } })();
    stop();
    throw new Error(`the server in the container never answered\n${said}`);
}
