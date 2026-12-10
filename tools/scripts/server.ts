// `pnpm run server`: run the Velt game server on this checkout's server port (8080 in the main
// checkout, 8080 + slot in a worktree made by `pnpm wt new`, see .worktree.json).
// Extra arguments go to the server: `pnpm run server --host 0.0.0.0`. ELMHOOD_SERVER_PORT overrides.
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseWorktreeInfo, portsFor, WORKTREE_FILE } from './lanes.ts';

const ROOT = resolve(import.meta.dirname, '..', '..');
const f = join(ROOT, WORKTREE_FILE);
const info = (existsSync(f) && parseWorktreeInfo(readFileSync(f, 'utf8'))) || portsFor(0);
const port = process.env.ELMHOOD_SERVER_PORT ?? String(info.serverPort);
const extra = process.argv.slice(2).filter((a) => a !== '--');

console.log(`server: port ${port} (client dev server on :${info.clientPort} proxies /ws and /trains to it)`);
const child = spawn('velt', ['run', '--', 'serve', '--port', port, ...extra], { cwd: join(ROOT, 'server'), stdio: 'inherit' });
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(sig, () => child.kill(sig));
child.on('exit', (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
child.on('error', (e) => { console.error(`server: could not start velt: ${e.message}`); process.exit(1); });
