// `pnpm photos`: photo jobs (AGENTS.md section 34): photos builders took of the real town at
// elmhood.com/foto/, for an agent to build from.
//
//   pnpm photos list [--all] [--tile <id>]   the jobs there are to do, by tile (--all: the done ones too)
//   pnpm photos get <n>                      its photos and a brief, in data/photos/<n>/ (git-ignored)
//   pnpm photos compare <n>                  each photo beside the game from the same spot, in
//                                           data/photos/<n>/compare/; needs this checkout's `pnpm dev`
//                                           and `pnpm run server` running
//     --photo <k>              only the k:th (01-..., 02-...)
//     --stop <name>            only those of a round's stop ("Hål 3")
//     --pose x,z,bearing[,up]  stand there instead (with --photo): metres, degrees from north, degrees up
//     --fov <degrees>          what the camera sees along the long side (65)
//     --weather <w>            clear, cloudy (default), rain, winter ...
//   pnpm photos done <n> [--pr <number>]     it is built
//   pnpm photos open <n>                     it isn't, after all
//     --dev   this checkout's `pnpm dev` instead of elmhood.com
//
// The key: PHOTO_KEY in the environment or server/.env, this checkout's or the main one's
// (`bash deploy/cloudflare/set-up-photos.sh agent-key` makes one). Only for this tool, server to
// server: people get in as admins.
// The photos are private and the repository is public: they never leave data/photos/.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { tileId, tileOfWorld } from '../../packages/protocol/src/grid.ts';
import { PHOTOS_PATH, type JobReply, type JobsReply, type PhotoJob } from '../../packages/protocol/src/photos.ts';
import { CLAIMS_BRANCH, CLAIMS_REF, readClaim, runGit, tryGit } from './claims.ts';
import { claimOwner, parseWorktreeInfo, portsFor, WORKTREE_FILE } from './lanes.ts';
import { brief, isRound, photoFile, shown, type BriefBuilding } from './photosBrief.ts';
import { takePictures, type Shot } from './photosGame.ts';
import { LONG_FOV, momentOf, parsePose, viewOf } from './photosView.ts';

const ROOT = resolve(import.meta.dirname, '..', '..');
const TILES = join(ROOT, 'town', 'tiles');
const { values: o, positionals: [cmd = 'list', arg] } = parseArgs({
  allowPositionals: true,
  options: { all: { type: 'boolean', default: false }, dev: { type: 'boolean', default: false }, tile: { type: 'string' }, pr: { type: 'string' }, photo: { type: 'string' }, stop: { type: 'string' }, pose: { type: 'string' }, fov: { type: 'string' }, weather: { type: 'string', default: 'cloudy' } },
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
  return key ?? fail('no key: set PHOTO_KEY, or put PHOTO_KEY=... in server/.env (bash deploy/cloudflare/set-up-photos.sh agent-key)');
}

/** This checkout's `pnpm dev`. */
function devSite(): string {
  const f = join(ROOT, WORKTREE_FILE);
  return `http://localhost:${((existsSync(f) && parseWorktreeInfo(readFileSync(f, 'utf8'))) || portsFor(0)).clientPort}`;
}

const site = () => (o.dev ? devSite() : (process.env.ELMHOOD_URL ?? 'https://elmhood.com').replace(/\/$/, ''));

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

function tileAt(x: number, z: number): string {
  const t = tileOfWorld(x, z);
  return tileId(t.tx, t.ty);
}

function placeOf(j: PhotoJob): { tile: string; building: BriefBuilding | null } {
  return (j.building && findBuilding(j.building)) || { tile: tileAt(j.x, j.z), building: null };
}

/** The claims as they are now; without GitHub, as they last were. */
function fetchClaims() {
  if (!runGit(['fetch', '-q', 'origin', `+refs/heads/${CLAIMS_BRANCH}:${CLAIMS_REF}`], ROOT).ok) console.error('photos: GitHub doesn\'t answer, so who has claimed which tile may be out of date');
}

const ownerOf = (tile: string) => { const c = readClaim(`claims/${tile}.md`); return c ? claimOwner(c) : null; };

const jobNumber = () => (/^\d+$/.test(arg ?? '') ? Number(arg) : fail(`which job? pnpm photos ${cmd} <number>`));

async function list() {
  const { jobs } = (await (await call('/jobs')).json()) as JobsReply;
  fetchClaims();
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
  // a round goes through several tiles
  const walked = isRound(photos) ? photos.flatMap((p) => (p.x !== undefined && p.z !== undefined ? [tileAt(p.x, p.z)] : [])) : [];
  const ids = [...new Set(walked.length ? walked : [tile])].filter((t) => has(`town/tiles/${t}`));
  const refs = [`${own}/refs.md`, ...ids.map((t) => `town/tiles/${t}/refs.md`)].filter((p) => !p.startsWith('/') && has(p)).map((path) => ({ path, text: readFileSync(join(ROOT, path), 'utf8') }));
  // a tile's own refs.md is about many buildings: only when it names this one
  const about = refs.filter((r) => r.path.startsWith(`${own}/`) || !building || r.text.includes(building.id));
  fetchClaims();
  const text = brief({ job: reply.job, photos, dir, tile, building, detail: own && has(`${own}/building.tsx`) ? `${own}/building.tsx` : null, refs: about, claimed: ownerOf(tile),
    tiles: ids.map((t) => ({ id: t, claimed: ownerOf(t), files: readdirSync(join(TILES, t)).filter((f) => !f.endsWith('.gen.json')).sort() })) });
  writeFileSync(join(dir, 'brief.md'), text);
  console.log(text);
  console.log(`(this brief: ${join(dir, 'brief.md')})`);
}

async function compare() {
  const id = jobNumber(), only = o.photo === undefined ? null : Number(o.photo);
  const pose = o.pose === undefined ? undefined : parsePose(o.pose) ?? fail(`--pose x,z,bearing[,up], not ${o.pose}`);
  if (pose && only === null) fail('--pose is one photo\'s: say which with --photo <k>');
  const long = o.fov === undefined ? LONG_FOV : Number(o.fov);
  if (!(long > 10 && long < 130)) fail(`--fov: degrees, not ${o.fov}`);
  if (!await fetch(devSite()).then((r) => r.ok, () => false)) fail(`the game isn't running at ${devSite()}: start \`pnpm dev\` and \`pnpm run server\` in this checkout`);
  if (!await fetch(`${devSite()}/health`).then((r) => r.ok, () => false)) fail('the game server isn\'t running: start `pnpm run server` in this checkout');

  const reply = (await (await call(`/jobs/${id}`)).json()) as JobReply;
  const { building } = placeOf(reply.job), photos = shown(reply.photos);
  if (only !== null && !photos[only - 1]) fail(`photo job ${id} has ${photos.length} photos`);
  const dir = join(ROOT, 'data', 'photos', String(id), 'compare');
  mkdirSync(dir, { recursive: true });
  const shots: Shot[] = [];
  for (const [n, p] of photos.entries()) {
    if (only !== null && n !== only - 1) continue;
    if (o.stop !== undefined && p.stop?.toLowerCase() !== o.stop.toLowerCase()) continue;
    const name = photoFile(n, p, building), view = viewOf(p, building, { long, pose });
    if (!view) { console.log(`${name}: no telling where it was taken (try --photo ${n + 1} --pose x,z,bearing)`); continue; }
    const photo = Buffer.from(await (await call(`/jobs/${id}/${p.id}`)).arrayBuffer());
    shots.push({ photo, w: p.w, h: p.h, title: `${name}, ${view.from === 'the phone' ? `the phone's position, ± ${Math.round(p.acc ?? 0)} m` : `position ${view.from}`}`, view, ...momentOf(p.at), out: join(dir, name) });
  }
  if (!shots.length) { if (o.stop !== undefined) console.log(`no photos to compare at "${o.stop}"`); return; }
  await takePictures(devSite(), shots, o.weather, (s) => {
    const { x, z, yaw, pitch } = s.view, deg = (r: number) => Math.round((r * 180) / Math.PI);
    console.log(`${s.out}  (--pose ${x.toFixed(1)},${z.toFixed(1)},${(360 - deg(yaw)) % 360},${deg(pitch)})`);
  });
}

async function setState(state: 'open' | 'done') {
  const id = jobNumber(), pr = o.pr === undefined ? undefined : Number(o.pr.replace(/^#/, ''));
  if (pr !== undefined && !Number.isInteger(pr)) fail(`not a pull request number: ${o.pr}`);
  await call(`/jobs/${id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ state, pr }) });
  console.log(`photo job ${id}: ${state}`);
}

const commands: Record<string, () => Promise<void>> = { list, get, compare, done: () => setState('done'), open: () => setState('open') };
if (!commands[cmd]) fail('pnpm photos list [--all] [--tile <id>] | get <n> | compare <n> [--stop <name> | --photo <k> [--pose x,z,bearing[,up]]] | done <n> [--pr <number>] | open <n>');
await commands[cmd]!();
