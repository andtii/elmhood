// `pnpm claim`: take (or release) ownership of a tile or a core area (see AGENTS.md).
//
//   node tools/scripts/claim.ts <tileId|core:<area>> [--agent <name>] [--release] [--force]
//
// Writes claims/<tileId>.md or claims/core-<area>.md. Creation uses the `wx` flag, so an
// existing claim is never overwritten. Commit just that file to main before starting work.
//
// Prefer `pnpm wt new <lane> --agent <name>` (tools/scripts/worktree.ts): it claims on main
// without touching any checkout and creates the lane's worktree in one step.
import { writeFileSync, readFileSync, existsSync, unlinkSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { userInfo } from 'node:os';
import { TILE_ID_RE, NAME_RE } from './scope.ts';

const ROOT = resolve(import.meta.dirname, '..', '..');
const CLAIMS = join(ROOT, 'claims');

type Target = { kind: 'tile' | 'core'; name: string; file: string; branch: string; scope: string; worktree: string };

function die(msg: string): never {
  console.error(`claim: ${msg}`);
  process.exit(1);
}

function usage(): never {
  die('usage: node tools/scripts/claim.ts <tileId|core:<area>> [--agent <name>] [--release] [--force]\n' +
    '  e.g. pnpm claim +0_+0 --agent alice     pnpm claim core:client --agent bob');
}

function parseTarget(arg: string): Target {
  if (arg.startsWith('core:')) {
    const area = arg.slice(5);
    if (!NAME_RE.test(area)) die(`bad core area "${area}" (lowercase letters, digits, - . _)`);
    return {
      kind: 'core', name: area, file: join(CLAIMS, `core-${area}.md`), branch: `core/${area}`,
      scope: 'apps/, server/, packages/, tools/ (this area only)', worktree: `../elmhood-core-${area}`,
    };
  }
  if (!TILE_ID_RE.test(arg)) die(`bad tile id "${arg}" (expected e.g. +0_+0 or -2_+3)`);
  if (!existsSync(join(ROOT, 'town', 'tiles', arg, 'tile.gen.json')))
    die(`town/tiles/${arg}/tile.gen.json not found - not a generated tile (run \`pnpm build-tile ${arg}\` first?)`);
  return {
    kind: 'tile', name: arg, file: join(CLAIMS, `${arg}.md`), branch: `tile/${arg}`,
    scope: `town/tiles/${arg}/ (non-.gen files)`, worktree: `../elmhood-${arg}`,
  };
}

function ownerOf(file: string): string {
  try {
    return /^- owner:\s*(.+)$/m.exec(readFileSync(file, 'utf8'))?.[1]?.trim() ?? 'unknown';
  } catch { return 'unknown'; }
}

function main() {
  const args = process.argv.slice(2);
  let agent: string | undefined, release = false, force = false;
  const pos: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--agent') { agent = args[++i]; if (!agent) usage(); }
    else if (a.startsWith('--agent=')) agent = a.slice(8);
    else if (a === '--release') release = true;
    else if (a === '--force') force = true;
    else if (a === '-h' || a === '--help') usage();
    else if (a.startsWith('--')) die(`unknown option ${a}`);
    else pos.push(a);
  }
  if (pos.length !== 1) usage();
  const t = parseTarget(pos[0]);
  const rel = `claims/${t.file.slice(CLAIMS.length + 1)}`;

  if (release) {
    if (!existsSync(t.file)) die(`${rel} does not exist - nothing to release`);
    const owner = ownerOf(t.file);
    if (agent && owner !== agent && !force) die(`${rel} is owned by "${owner}", not "${agent}" (use --force to release anyway)`);
    unlinkSync(t.file);
    console.log(`Released ${rel} (owner was ${owner}). Commit the deletion to main:`);
    console.log(`  git commit -m "release ${pos[0]}" -- ${rel} && git push origin main`);
    return;
  }

  const owner = agent ?? process.env.AGENT_NAME ?? userInfo().username;
  const body = [
    `# Claim: ${t.kind} ${t.name}`,
    '',
    `- owner: ${owner}`,
    `- branch: ${t.branch}`,
    `- claimed: ${new Date().toISOString()}`,
    `- scope: ${t.scope}`,
    '',
    'Notes:',
    '',
  ].join('\n');

  mkdirSync(CLAIMS, { recursive: true });
  try {
    writeFileSync(t.file, body, { flag: 'wx' });
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'EEXIST')
      die(`${rel} already exists - ${t.kind} ${t.name} is claimed by "${ownerOf(t.file)}". Pick another one.`);
    throw e;
  }

  console.log(`Claimed ${t.kind} ${t.name} for ${owner}: ${rel}`);
  console.log(`(Easier: delete this file again and run \`pnpm wt new ${pos[0]} --agent ${owner}\`, which claims and makes the worktree.)`);
  console.log('\nNext:');
  console.log(`  1. Commit only the claim to main and push it (if the push is rejected, pull: someone may have claimed it first):`);
  console.log(`       git add ${rel} && git commit -m "claim ${pos[0]}" -- ${rel} && git push origin main`);
  console.log(`  2. Work in your own worktree:`);
  console.log(`       git worktree add ${t.worktree} -b ${t.branch}`);
  console.log(`  3. Before pushing: pnpm check:scope`);
}

main();
