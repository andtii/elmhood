// The alarm (.github/workflows/site-alarm.yml): checks the live site with `pnpm release --check`, and once more five minutes
// later when something is wrong, so neither a deploy under way nor a hiccup of the network's is told of. The run fails, which
// is what GitHub mails about, when an outage begins and every six hours of it; between those it says so and is green. What it
// remembers from run to run is one small file, which the workflow keeps in its cache: lost, it costs one mail more.
//
//   node tools/scripts/siteAlarm.ts <file>        ELMHOOD_URL and the rest as for `pnpm release --check`
//   --wait <s>                                    between the two checks (300)
import { spawnSync } from 'node:child_process';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { parseArgs } from 'node:util';

/** When the owner was last told of the outage that is on (ms), or null: the site was well. */
export type Told = number | null;
/** An outage that goes on is told of again after so long. */
export const AGAIN_MS = 6 * 3600_000;

/** What a run does with what it found: tell (fail) or not, and what the next one should know. */
export function alarm(told: Told, well: boolean, now: number): { tell: boolean; told: Told } {
  if (well) return { tell: false, told: null };
  // (runs don't come on the minute: one a little early tells too, else it would wait for the next)
  const tell = told === null || now - told > AGAIN_MS - 5 * 60_000;
  return { tell, told: tell ? now : told };
}

/** The file as the last run left it; anything else than that is as if there were none. */
export function toldIn(text: string): Told {
  try {
    const t = (JSON.parse(text) as { told?: unknown } | null)?.told;
    return typeof t === 'number' && Number.isFinite(t) ? t : null;
  } catch { return null; }
}

async function main() {
  const { values: o, positionals: [file] } = parseArgs({ allowPositionals: true, options: { wait: { type: 'string', default: '300' } } });
  if (!file) throw new Error('usage: node tools/scripts/siteAlarm.ts <file>');
  // (a site that takes the connection and says nothing is as bad: no check gets more than nine minutes, a wrong one takes six)
  const check = () => spawnSync(process.execPath, [...process.execArgv, 'tools/scripts/release.ts', '--check'], { stdio: 'inherit', timeout: 9 * 60_000 }).status === 0;
  let well = check();
  if (!well) {
    console.log(`\nchecking again in ${o.wait} s, before anybody is told\n`);
    await sleep(Number(o.wait) * 1000);
    well = check();
  }
  let before: Told = null;
  try { before = toldIn(readFileSync(file, 'utf8')); } catch { /* none yet */ }
  const { tell, told } = alarm(before, well, Date.now());
  if (told !== before) {
    writeFileSync(file, `${JSON.stringify({ told })}\n`);
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'changed=true\n');
  }
  if (well) console.log(before === null ? '\nall is well' : '\nthe site is well again');
  else if (tell) {
    console.log('::error::elmhood.com is not well (twice in a row): the check above says what is wrong and what to do');
    process.exitCode = 1;
  } else console.log(`::warning::elmhood.com is still not well; told of at ${new Date(told!).toISOString()}`);
}

if (import.meta.main) await main();
