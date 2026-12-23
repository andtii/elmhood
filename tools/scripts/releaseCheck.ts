// The live site after a deploy: is it the one that was built, and is it well? `pnpm release` runs this when a deploy is
// done, `pnpm release --check` alone, from any machine. It only reads: no player joins and nothing is written. One plain
// verdict, and for each fault what to do; it never puts anything right by itself. What it asks the site goes through
// `Site`, so the test asks a made-up one.
import type { Look } from './releaseLook.ts';
import { PLANES_LOOK } from '../../packages/protocol/src/planes.ts';
import { liveLine } from './releaseLive.ts';
import { notBuilt, type Built } from './releaseServer.ts';

export type Expected = {
  /** the commit that was deployed (or that the site said, when the check runs alone) */
  commit: string;
  /** the client's entry script as built, `assets/index-….js`; without it (alone) whatever the page names has to be there */
  bundle?: string;
  protocol: number;
  server: Built;
};

export type Site = {
  /** a page: its text (`error: …` when nothing answered), its status and headers; never from a cache */
  get(path: string): Promise<{ status: number; body: string; commit: string; type: string }>;
  /** the game server's first answer to a `hello` with this protocol and no token, or `error: …` */
  hello(protocol: number): Promise<string>;
  look(): Promise<Look>;
  sleep(ms: number): Promise<unknown>;
};

/** How often a thing that may still be on its way is asked for: the edge and the game server take a deploy in turn. */
export type Patience = { edge: number; server: number };
/** After a deploy: a minute and a half for the client, ten minutes for the game server. */
export const AFTER_DEPLOY: Patience = { edge: 9, server: 40 };
/** Alone: a site that has been up a while is right at once; two minutes, for one that is just being deployed. */
export const ALONE: Patience = { edge: 9, server: 8 };

export type Fault = { what: string; todo: string };
export type Verdict = { ok: boolean; faults: Fault[]; /** it is up, but not all it should be */ warnings: string[] };

const AGAIN = 'deploy again: pnpm release --again';
/** The way back there is: nothing rolls the site back by itself. */
export const GO_BACK = 'To go back to how it was: revert the pull request that did it (gh pr create from git revert <commit>), and pnpm release when it is merged.';

const same = (a: string, b: string) => a !== '' && b !== '' && (a.startsWith(b) || b.startsWith(a));
const entry = (html: string) => /assets\/index-[^"]*\.js/.exec(html)?.[0] ?? '';

export async function checkSite(want: Expected, site: Site, say: (line: string) => void, patience: Patience): Promise<Verdict> {
  const faults: Fault[] = [], warnings: string[] = [];
  const wrong = (what: string, todo: string) => { faults.push({ what, todo }); say(`  NOT OK  ${what}`); };
  const right = (line: string) => say(`  ok      ${line}`);
  /** Asks until `fine` or `tries` is up, `every` ms apart. */
  const until = async <T>(tries: number, every: number, ask: () => Promise<T>, fine: (x: T) => boolean): Promise<T> => {
    for (let i = 1; ; i++) {
      const x = await ask();
      if (fine(x) || i >= tries) return x;
      await site.sleep(every);
    }
  };

  // the client
  const page = await until(patience.edge, 10_000, () => site.get('/'), (p) => (want.bundle ? entry(p.body) === want.bundle : entry(p.body) !== ''));
  const live = entry(page.body);
  if (!live) wrong(`the start page is not the game (${page.status}: ${page.body.trim().slice(0, 60)})`, `look at Cloudflare's status, then ${AGAIN}`);
  else if (want.bundle && live !== want.bundle) wrong(`the site serves another client than the one built: ${live}, not ${want.bundle}`, AGAIN);
  else {
    const js = await until(patience.edge, 10_000, () => site.get(`/${live}`), (p) => p.status === 200 && /javascript/.test(p.type));
    if (js.status === 200 && /javascript/.test(js.type)) right(`client: ${live}`);
    else wrong(`the start page asks for ${live}, which is not there (${js.status} ${js.type})`, AGAIN);
  }

  // the Worker, and the game server behind it: that it answers, which commit it is, and that it is the server that was
  // built, with the client's roads (issue #990)
  const why = (h: { status: number; body: string; commit: string }) =>
    h.status !== 200 ? `/health is down (${h.status}: ${h.body.trim().slice(0, 80)})`
      : !same(h.commit, want.commit) ? `the site says it is ${h.commit.slice(0, 7) || 'no commit'}, not ${want.commit.slice(0, 7)}`
        : notBuilt(h.body, want.server);
  let told = false;
  const health = await until(patience.server, 15_000, () => site.get('/health'), (h) => {
    if (why(h) && !told) { told = true; if (patience.server > 1) say(`  (${why(h)}; waiting for it, ${Math.round((patience.server * 15) / 60)} min at most)`); }
    return !why(h);
  });
  const bad = why(health), roads = Object.keys(want.server.roads).length;
  if (!bad) right(`game server: commit ${want.commit.slice(0, 7)}, build ${want.server.build.slice(0, 12)}${roads ? `, ${roads} road graphs the same as the client's` : ''}`);
  else if (health.status !== 200) wrong(bad, `the game server doesn't start or doesn't answer: its log is under Workers & Pages in Cloudflare's dashboard (or npx wrangler tail); then ${AGAIN}`);
  else if (!same(health.commit, want.commit)) wrong(bad, AGAIN);
  else wrong(`the game server is not the one that was built: ${bad}`, `${AGAIN}; if it stays, see issue #990`);

  // it must speak the client's protocol, or new players are turned away
  const speaks = (r: string) => r !== '' && !r.startsWith('error:') && !/protocol \d+ required/.test(r);
  const reply = await until(health.status === 200 ? patience.server : 1, 15_000, () => site.hello(want.protocol), speaks);
  if (speaks(reply)) right(`protocol ${want.protocol}: the game server takes it`);
  else wrong(`the game server does not take the client's protocol ${want.protocol} (${reply.slice(0, 80) || 'no answer'}): nobody new gets in`, AGAIN);

  // its plain paths reach it, and the trains and buses are the real ones (one that has just started has to ask for them)
  for (const path of ['/trains', '/planes', '/buses', '/events']) {
    const l = await until(7, 10_000, async () => liveLine(path, (await site.get(path === '/planes' ? path + PLANES_LOOK : path)).body), (x) => !(x.routed && x.starting));
    if (l.routed) right(l.line);
    else wrong(l.line, `the path doesn't reach the game server: see "A new game server HTTP path" in AGENTS.md section 15, or if all of them fail, ${AGAIN}`);
    if (l.warning) warnings.push(l.warning);
  }

  // and as a visitor sees it
  // (twice when something is wrong: a file may still be on its way to the edge)
  const look = await until(2, 20_000, () => site.look(), (l) => 'none' in l || !l.problems.length);
  if ('none' in look) warnings.push(`the start page was not looked at in a browser: ${look.none}`);
  else if (look.problems.length) wrong(`the start page in a browser: ${look.problems.slice(0, 5).join('; ')}`, `open the site and look; the browser check passed before the merge, so it is something with the live files or the API: ${AGAIN}`);
  else right('the start page in a browser: the title screen shows, nothing wrong in the console');

  return { ok: faults.length === 0, faults, warnings };
}

/** The verdict as it is told, last. */
export function verdictLines(v: Verdict, commit: string): string[] {
  const s = commit.slice(0, 7);
  return [
    ...v.warnings.map((w) => `!!! WARNING: ${w}`),
    ...(v.ok ? [`LIVE SITE OK: ${s} is up and right`] : [
      `LIVE SITE NOT OK: ${v.faults.length === 1 ? 'one fault' : `${v.faults.length} faults`} with ${s}`,
      ...v.faults.map((f, i) => `${i + 1}. ${f.what}\n   What to do: ${f.todo}`),
      GO_BACK,
    ]),
  ];
}
