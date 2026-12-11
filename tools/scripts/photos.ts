// `pnpm photos`: photo jobs (AGENTS.md section 34): photos builders took of the real town at
// elmhood.com/foto/, for an agent to build from.
//
//   pnpm photos list [--all] [--tile <id>]   the jobs there are to do, by tile (--all: the done ones too)
//   pnpm photos get <n>                      its photos and a brief, in data/photos/<n>/ (git-ignored)
//   pnpm photos done <n> [--pr <number>]     it is built
//   pnpm photos open <n>                     it isn't, after all
//     --dev   this checkout's `pnpm dev` instead of elmhood.com
//
// The key: PHOTO_KEY in the environment or server/.env, this checkout's or the main one's
// (`bash deploy/cloudflare/set-up-photos.sh invite agents` makes one).
// The photos are private and the repository is public: they never leave data/photos/.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { tileId, tileOfWorld } from '../../packages/protocol/src/grid.ts';
import { PHOTOS_PATH, type JobReply, type JobsReply, type PhotoJob } from '../../packages/protocol/src/photos.ts';
import { fetchShared, readClaim, tryGit } from './claims.ts';
import { claimOwner, parseWorktreeInfo, portsFor, WORKTREE_FILE } from './lanes.ts';
import { brief, photoFile, shown, type BriefBuilding } from './photosBrief.ts';

const ROOT = resolve(import.meta.dirname, '..', '..');
const TILES = join(ROOT, 'town', 'tiles');
const { values: o, positionals: [cmd = 'list', arg] } = parseArgs({
  allowPositionals: true,
  options: { all: { type: 'boolean', default: false }, dev: { type: 'boolean', default: false }, tile: { type: 'string' }, pr: { type: 'string' } },
});

function fail(msg: string): never {
  console.error(`photos: ${msg}`);
  process.exit(1);
}

function photoKey(): string {
  if (o.dev) return 'the-dev-servers-key';
  const common = tryGit(['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: ROOT });
  const text = [ROOT, ...(common ? [dirname(common)] : [])].map((d) => join(d, 'server', '.env')).filter((f) => existsSync(f)).map((f) => readFileSync(f, 'utf8')).join('\n');
  const key = process.env.PHOTO_KEY?.trim() || /^\s*PHOTO_KEY\s*=\s*["']?([A-Za-z0-9_-]+)/m.exec(text)?.[1];
  return key ?? fail('no key: set PHOTO_KEY, or put PHOTO_KEY=... in server/.env (bash deploy/cloudflare/set-up-photos.sh invite agents)');
}

function site(): string {
  if (!o.dev) return (process.env.ELMHOOD_URL ?? 'https://elmhood.com').replace(/\/$/, '');
  const f = join(ROOT, WORKTREE_FILE);
  return `http://localhost:${((existsSync(f) && parseWorktreeInfo(readFileSync(f, 'utf8'))) || portsFor(0)).clientPort}`;
}

async function call(path: string, init: RequestInit = {}): Promise<Response> {
  const r = await fetch(site() + PHOTOS_PATH + path, { ...init, headers: { authorization: `Bearer ${photoKey()}`, ...init.headers } }).catch((e) => fail(`${site()} doesn't answer (${(e as Error).message})`));
  if (!r.ok) fail(`${r.status}: ${((await r.json().catch(() => null)) as { error?: string } | null)?.error ?? r.statusText}`);
  return r;
}

/** Every building's tile: town/tiles/<id>/tile.gen.json lists it. */
function findBuilding(id: string): { tile: string; building: BriefBuilding } | null {
  for (const tile of readdirSync(TILES)) {
    const f = join(TILES, tile, 'tile.gen.json');
    if (!existsSync(f)) continue;
    const text = readFileSync(f, 'utf8');
    if (!text.includes(`"id":"${id}"`)) continue;
    const building = (JSON.parse(text) as { buildings: BriefBuilding[] }).buildings.find((b) => b.id === id);
    if (building) return { tile, building };
  }
  return null;
}

function placeOf(j: PhotoJob): { tile: string; building: BriefBuilding | null } {
  const t = tileOfWorld(j.x, j.z);
  return (j.building && findBuilding(j.building)) || { tile: tileId(t.tx, t.ty), building: null };
}

const ownerOf = (tile: string) => { const c = readClaim(`claims/${tile}.md`); return c ? claimOwner(c) : null; };

const jobNumber = () => (/^\d+$/.test(arg ?? '') ? Number(arg) : fail(`which job? pnpm photos ${cmd} <number>`));

async function list() {
  const { jobs } = (await (await call('/jobs')).json()) as JobsReply;
  fetchShared();
  const byTile = new Map<string, PhotoJob[]>();
  for (const j of jobs) {
    if (j.state === 'done' && !o.all) continue;
    const { tile } = placeOf(j);
    if (!o.tile || o.tile === tile) byTile.set(tile, [...(byTile.get(tile) ?? []), j]);
  }
  if (!byTile.size) console.log('no photo jobs to do');
  for (const [tile, js] of byTile) {
    const owner = ownerOf(tile);
    console.log(`tile ${tile}${owner ? ` (claimed by ${owner})` : ''}`);
    for (const j of js) console.log(`  ${String(j.id).padStart(4)}  ${j.label}${j.building ? ` (${j.building})` : ''}, ${j.photos} photo${j.photos === 1 ? '' : 's'}${j.state === 'done' ? `, done${j.pr ? ` in #${j.pr}` : ''}` : ''}${j.note ? `: ${j.note.split('\n')[0]}` : ''}`);
  }
}

async function get() {
  const id = jobNumber();
  const reply = (await (await call(`/jobs/${id}`)).json()) as JobReply;
  const { tile, building } = placeOf(reply.job), photos = shown(reply.photos);
  const dir = join(ROOT, 'data', 'photos', String(id));
  // what an earlier `get` brought may have other names now
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  for (const [n, p] of photos.entries()) writeFileSync(join(dir, photoFile(n, p, building)), Buffer.from(await (await call(`/jobs/${id}/${p.id}`)).arrayBuffer()));

  const own = building ? `town/tiles/${tile}/buildings/${building.id}` : '', has = (p: string) => existsSync(join(ROOT, p));
  const refs = [`${own}/refs.md`, `town/tiles/${tile}/refs.md`].filter((p) => !p.startsWith('/') && has(p)).map((path) => ({ path, text: readFileSync(join(ROOT, path), 'utf8') }));
  // a tile's own refs.md is about many buildings: only when it names this one
  const about = refs.filter((r) => r.path.startsWith(`${own}/`) || !building || r.text.includes(building.id));
  fetchShared();
  const text = brief({ job: reply.job, photos, dir, tile, building, detail: own && has(`${own}/building.tsx`) ? `${own}/building.tsx` : null, refs: about, claimed: ownerOf(tile) });
  writeFileSync(join(dir, 'brief.md'), text);
  console.log(text);
  console.log(`(this brief: ${join(dir, 'brief.md')})`);
}

async function setState(state: 'open' | 'done') {
  const id = jobNumber(), pr = o.pr === undefined ? undefined : Number(o.pr.replace(/^#/, ''));
  if (pr !== undefined && !Number.isInteger(pr)) fail(`not a pull request number: ${o.pr}`);
  await call(`/jobs/${id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ state, pr }) });
  console.log(`photo job ${id}: ${state}`);
}

const commands: Record<string, () => Promise<void>> = { list, get, done: () => setState('done'), open: () => setState('open') };
if (!commands[cmd]) fail('pnpm photos list [--all] [--tile <id>] | get <n> | done <n> [--pr <number>] | open <n>');
await commands[cmd]!();
