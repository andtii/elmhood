// The check of the live site after a deploy, against a made-up site: what is wrong is found, said once and with what to do.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { AFTER_DEPLOY, ALONE, checkSite, GO_BACK, verdictLines, type Expected, type Site } from './releaseCheck.ts';
import { serverBuild, serverInputs } from './serverBuild.ts';
import type { Look } from './releaseLook.ts';

const COMMIT = 'abc1234def5678abc1234def5678abc1234def56', BUILD = 'a1b2c3d4e5f6a7b8';
const want: Expected = { commit: COMMIT, bundle: 'assets/index-NEW1.js', protocol: 6, server: { build: BUILD, roads: { '': 11, dio: 22 } } };

type Made = { bundle: string; js: string; health: number; commit: string; build: string; roads: number; hello: string; trains: string; planes: string; look: Look };
const WELL: Made = {
  bundle: 'assets/index-NEW1.js', js: 'text/javascript', health: 200, commit: 'abc1234def56', build: BUILD, roads: 11,
  hello: '{"type":"error","code":"auth"}', trains: '{"source":"live"}', planes: '{}', look: { problems: [] },
};
/** A site that is `made(n)` once it has been waited for `n` times. */
function made(at: (waits: number) => Partial<Made>) {
  let waits = 0, waited = 0;
  const now = () => ({ ...WELL, ...at(waits) }), asked: string[] = [];
  const page = (status: number, body: string, type = 'application/json') => ({ status, body, type, commit: '' });
  const site: Site = {
    async get(path) {
      const m = now();
      asked.push(path);
      if (path === '/') return page(200, `<!doctype html><script type="module" src="/${m.bundle}"></script>`, 'text/html');
      if (path === `/${m.bundle}`) return m.js ? page(200, 'x', m.js) : page(404, 'nothing here', 'text/html');
      if (path === '/health') return { ...page(m.health, m.health === 200 ? JSON.stringify({ ok: true, build: m.build, roads: m.roads, areas: [{ key: 'dio', roads: 22 }] }) : 'game server is down'), commit: m.commit };
      return page(200, path === '/trains' ? m.trains : path === '/planes?look=1' ? m.planes : '{"source":"live"}');
    },
    hello: async () => now().hello,
    look: async () => now().look,
    sleep: async (ms) => { waits++; waited += ms; },
  };
  return { site, asked, minutes: () => waited / 60_000 };
}
async function check(at: (waits: number) => Partial<Made>, expected = want, patience = AFTER_DEPLOY) {
  const m = made(at), said: string[] = [], v = await checkSite(expected, m.site, (l) => said.push(l), patience);
  return { ...m, v, said, told: verdictLines(v, expected.commit).join('\n') };
}
const always = (m: Partial<Made>) => () => m;

test('all is well: one line says so, without waiting', async () => {
  const c = await check(always({}));
  assert.deepEqual([c.v.ok, c.v.faults, c.v.warnings, c.minutes()], [true, [], [], 0]);
  assert.equal(c.told, 'LIVE SITE OK: abc1234 is up and right');
  assert.ok(c.asked.length < 10, `${c.asked.length} requests`);
});

test('the client of before: waited for a while, then a fault that says what to do and how to go back', async () => {
  const c = await check(always({ bundle: 'assets/index-OLD9.js' }));
  assert.equal(c.v.ok, false);
  assert.match(c.told, /^LIVE SITE NOT OK: one fault with abc1234\n1\. the site serves another client than the one built: assets\/index-OLD9\.js, not assets\/index-NEW1\.js\n {3}What to do: .*pnpm release --again/);
  assert.ok(c.told.endsWith(GO_BACK));
  assert.ok(c.minutes() >= 1 && c.minutes() <= 2, `${c.minutes()} min`);
});

test('the edge and the game server may take a while', async () => {
  const c = await check((n) => (n < 3 ? { bundle: 'assets/index-OLD9.js', commit: '1111111aaaaa', build: 'old' } : n < 12 ? { build: 'old', health: n < 8 ? 503 : 200 } : {}));
  assert.deepEqual([c.v.ok, c.v.faults], [true, []]);
  assert.equal(c.said.filter((l) => l.includes('waiting for it')).length, 1);
});

test('/health down', async () => {
  const c = await check(always({ health: 503 }));
  assert.match(c.told, /\/health is down \(503: game server is down\)\n {3}What to do: .*wrangler tail/);
  assert.ok(c.minutes() >= 9 && c.minutes() <= 11, `${c.minutes()} min`);
});

test('old roads, an old server, another commit: each is told as what it is', async () => {
  assert.match((await check(always({ roads: 12 }))).told, /not the one that was built: it drives on other roads than the client in almhult.*\n.*#990/);
  assert.match((await check(always({ build: 'ffff0000ffff0000' }))).told, /it runs build ffff0000ffff, not a1b2c3d4e5f6/);
  assert.match((await check(always({ commit: '9999999aaaaa' }))).told, /the site says it is 9999999, not abc1234/);
  assert.match((await check(always({ commit: '' }))).told, /the site says it is no commit/);
});

test('nobody new gets in, a path goes astray, the entry file is gone, the page is broken', async () => {
  assert.match((await check(always({ hello: 'protocol 7 required' }))).told, /does not take the client's protocol 6 \(protocol 7 required\)/);
  assert.match((await check(always({ planes: '<!doctype html>' }))).told, /\/planes: NOT the game server/);
  assert.match((await check(always({ js: '' }))).told, /asks for assets\/index-NEW1\.js, which is not there \(404/);
  assert.match((await check(always({ look: { problems: ['uncaught: x is not a function'] } }))).told, /in a browser: uncaught: x is not a function/);
});

test('made-up trains and no browser are warnings: the release is still right', async () => {
  const c = await check(always({ trains: '{"source":"sample","note":"no key"}', look: { none: 'no browser here' } }));
  assert.equal(c.v.ok, true);
  assert.match(c.told, /^!!! WARNING: the trains on the live site are NOT the real ones.*\n!!! WARNING: the start page was not looked at.*\nLIVE SITE OK/);
});

test('alone it knows no built name: whatever client the site has must be whole; and it gives up sooner', async () => {
  const { bundle: _, ...alone } = want;
  assert.equal((await check(always({ bundle: 'assets/index-ANY.js' }), alone, ALONE)).v.ok, true);
  const c = await check(always({ health: 503, js: '' }), alone, ALONE);
  assert.match(c.told, /^LIVE SITE NOT OK: 2 faults/);
  assert.ok(c.minutes() < 4, `${c.minutes()} min`);
});

test("the server's build is worked out from git as build.sh does", () => {
  const root = join(import.meta.dirname, '../..'), sh = readFileSync(join(root, 'deploy/cloudflare/build.sh'), 'utf8');
  // build.sh's own lines, run on the files of HEAD
  const lines = sh.split('\n'), of = (re: RegExp) => lines.find((l) => re.test(l)) ?? assert.fail(`build.sh has no line ${re}`);
  const script = ['set -e', of(/^games=/), of(/^areas=/), of(/^busareas=/), of(/^inputs=/), "git rev-parse $(printf 'HEAD:%s ' $inputs) | (shasum 2>/dev/null || sha1sum) | cut -c1-40"].join('\n');
  assert.equal(serverBuild(root, 'HEAD'), execFileSync('bash', ['-c', script], { cwd: root, encoding: 'utf8', env: { ...process.env, root } }).trim());
  assert.match(sh, /build="\$\(echo "\$build" \| shasum \| cut -c1-40\)"/);
  assert.throws(() => serverInputs('inputs="server $new"', []), /\$new/);
  assert.throws(() => serverInputs('', []), /no `inputs/);
});
