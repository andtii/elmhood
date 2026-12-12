// `pnpm claim`: take (or release) ownership of a tile or a core area (see AGENTS.md).
//
//   node tools/scripts/claim.ts <tileId|core:<area>> [--agent <name>] [--release] [--force]
//   node tools/scripts/claim.ts <lane> --wish 217 | --what "Minigolf"   what it is for, on Byggs nu in the game
//   node tools/scripts/claim.ts --list
//
// The claim is committed straight to origin's `claims` branch (tools/scripts/claims.ts); nothing
// in your checkout changes. Usually you want `pnpm wt new <lane> --agent <name>` instead, which
// claims and creates the lane's worktree in one step.
import { userInfo } from 'node:os';
import { parseClaimFor, parseLane } from './lanes.ts';
import { addNote, claim, die, fetchShared, listClaims, readClaim, release, setClaimFor } from './claims.ts';

function usage(): never {
  die('claim', 'usage: pnpm claim <tileId|core:<area>> [--agent <name>] [--release | --note <text>] [--wish <issue>] [--what <text>] [--force]\n' +
    '       pnpm claim --list\n' +
    '  e.g. pnpm claim +0_+0 --agent alice     pnpm claim core:client --agent bob');
}

function main() {
  const args = process.argv.slice(2);
  let agent: string | undefined, note: string | undefined, wish: string | undefined, what: string | undefined, rel = false, force = false, list = false;
  const pos: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--agent') { agent = args[++i]; if (!agent) usage(); }
    else if (a.startsWith('--agent=')) agent = a.slice(8);
    else if (a === '--release') rel = true;
    else if (a === '--note') { note = args[++i]; if (!note) usage(); }
    else if (a.startsWith('--note=')) note = a.slice(7);
    else if (a === '--wish') { wish = args[++i]; if (!wish) usage(); }
    else if (a.startsWith('--wish=')) wish = a.slice(7);
    else if (a === '--what') { what = args[++i]; if (!what) usage(); }
    else if (a.startsWith('--what=')) what = a.slice(7);
    else if (a === '--force') force = true;
    else if (a === '--list') list = true;
    else if (a === '-h' || a === '--help') usage();
    else if (a === '--') continue;
    else if (a.startsWith('--')) die('claim', `unknown option ${a}`);
    else pos.push(a);
  }
  if (list) {
    fetchShared();
    for (const [f, owner] of listClaims()) console.log(`${f.replace(/^claims\//, '').replace(/\.md$/, '').padEnd(24)} ${owner}`);
    return;
  }
  if (pos.length !== 1) usage();
  const lane = parseLane(pos[0]);
  if (typeof lane === 'string') die('claim', lane);
  if (!lane.claim) die('claim', `${lane.kind} lanes have no claims`);
  if (rel && note) usage();
  const made = parseClaimFor(wish, what);
  if (typeof made === 'string') die('claim', made);
  if (note) addNote(lane, agent ?? process.env.AGENT_NAME ?? null, note, force);
  else if (rel) release(lane, agent ?? process.env.AGENT_NAME ?? null, force);
  else {
    const owner = agent ?? process.env.AGENT_NAME ?? null;
    fetchShared();
    // a lane that is yours already: the next thing you make in it
    if ((made.wish || made.what) && readClaim(lane.claim)) setClaimFor(lane, owner, made, force);
    else claim(lane, owner ?? userInfo().username, made);
  }
}

main();
