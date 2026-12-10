import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defuse, issueBody, issueTitle, NOTE_LABEL, NOTE_MILESTONE, SYNC_BATCH, syncIssues, type IssueStore } from './noteIssues.ts';
import type { Note } from './notes.ts';

const note = (id: string, text: string, at = 1000): Note => ({
  id, board: 'vanthallen', text, author: 'Kim', colour: '#ffe873', u: 0.5, v: 0.5, tilt: 0, mentions: [], at,
});

const memStore = (): IssueStore & { map: Map<string, number>; ms?: number } => {
  const s = {
    map: new Map<string, number>(), ms: undefined as number | undefined,
    issues: async () => new Map(s.map),
    setIssue: async (id: string, n: number) => { s.map.set(id, n); },
    dropIssue: async (id: string) => { s.map.delete(id); },
    milestone: async () => s.ms,
    setMilestone: async (n: number) => { s.ms = n; },
  };
  return s;
};

/** A fake GitHub: records calls, numbers new issues from 100. */
function fakeGitHub(opts: { milestones?: { number: number; title: string }[]; failIssues?: boolean } = {}) {
  const calls: { method: string; path: string; body: any }[] = [];
  let next = 100;
  const f = (async (url: string, init: RequestInit) => {
    const path = url.replace('https://api.github.com/repos/o/r', '');
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ method: String(init.method), path, body });
    const ok = (j: unknown) => new Response(JSON.stringify(j), { status: 200 });
    if (path.startsWith('/milestones') && init.method === 'GET') return ok(opts.milestones ?? []);
    if (path === '/milestones') return ok({ number: 7 });
    if (path === '/issues') return opts.failIssues ? new Response('nope', { status: 503 }) : ok({ number: next++ });
    return ok({});
  }) as unknown as typeof fetch;
  return { calls, cfg: { token: 't', repo: 'o/r', fetch: f } };
}

test('a new note opens an issue in the milestone, with the label', async () => {
  const gh = fakeGitHub(), store = memStore();
  const r = await syncIssues([note('a', 'Idé: en kiosk vid stationen')], gh.cfg, store);
  assert.deepEqual(r.opened, [100]);
  assert.equal(store.map.get('a'), 100);
  const make = gh.calls.find((c) => c.path === '/milestones' && c.method === 'POST');
  assert.equal(make?.body.title, NOTE_MILESTONE);
  const issue = gh.calls.find((c) => c.path === '/issues')!;
  assert.equal(issue.body.milestone, 7);
  assert.deepEqual(issue.body.labels, [NOTE_LABEL]);
  assert.equal(issue.body.title, 'Lapp: Idé: en kiosk vid stationen');
});

test('an existing milestone is found by title and remembered', async () => {
  const gh = fakeGitHub({ milestones: [{ number: 3, title: NOTE_MILESTONE }] }), store = memStore();
  await syncIssues([note('a', 'x')], gh.cfg, store);
  assert.equal(store.ms, 3);
  assert.equal(gh.calls.some((c) => c.path === '/milestones' && c.method === 'POST'), false);
  await syncIssues([note('a', 'x'), note('b', 'y')], gh.cfg, store);
  assert.equal(gh.calls.filter((c) => c.path.startsWith('/milestones')).length, 1, 'looked up once');
});

test('a note taken down closes its issue; nothing happens twice', async () => {
  const gh = fakeGitHub({ milestones: [{ number: 3, title: NOTE_MILESTONE }] }), store = memStore();
  await syncIssues([note('a', 'x')], gh.cfg, store);
  const r = await syncIssues([], gh.cfg, store);
  assert.deepEqual(r.closed, [100]);
  assert.equal(store.map.size, 0);
  assert.ok(gh.calls.some((c) => c.method === 'PATCH' && c.path === '/issues/100' && c.body.state === 'closed'));
  const again = await syncIssues([], gh.cfg, store);
  assert.deepEqual(again, { opened: [], closed: [], errors: [] });
});

test('a failure is reported, not thrown, and retried on the next sync', async () => {
  const store = memStore();
  const bad = await syncIssues([note('a', 'x')], fakeGitHub({ failIssues: true }).cfg, store);
  assert.equal(bad.errors.length, 1);
  assert.equal(store.map.size, 0);
  const good = await syncIssues([note('a', 'x')], fakeGitHub().cfg, store);
  assert.deepEqual(good.opened, [100]);
});

test('at most SYNC_BATCH issues per sync, oldest notes first', async () => {
  const gh = fakeGitHub(), store = memStore();
  const many = Array.from({ length: SYNC_BATCH + 3 }, (_, i) => note(`n${i}`, `lapp ${i}`, 5000 - i));
  const r = await syncIssues(many, gh.cfg, store);
  assert.equal(r.opened.length, SYNC_BATCH);
  assert.ok(store.map.has(`n${SYNC_BATCH + 2}`), 'the oldest went first');
});

test('text from the game cannot ping GitHub users or link issues', () => {
  assert.equal(defuse('hej @andtii se #12'), 'hej @⁠andtii se #⁠12');
  const body = issueBody(note('a', 'rad ett\n@Kim kolla #3'));
  assert.ok(!/@Kim/.test(body) && !/#3/.test(body));
  assert.ok(body.startsWith('> rad ett\n> @'));
  assert.ok(body.includes('<!-- elmhood-note:a -->'));
  assert.ok([...issueTitle(note('a', 'x'.repeat(200)))].length <= 'Lapp: '.length + 71);
});
