import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLAIN, SESSION_COOKIE, type Role } from './accounts.ts';
import { memoryAdminStore, photoAdmin, STAFF_SECONDS } from './admin.ts';
import { sha256Hex } from './jointoken.ts';
import { nameKey } from './names.ts';
import type { Via } from './signin.ts';
import { cleanJob, cleanMeta, handlePhotos, memoryPhotoStore, metaHeader, PHOTO, type JobReply, type JobsReply, type NewJob, type PhotoJob } from './photos.ts';

const KEY = 'the-agents-key-0123456789';
const store = async () => memoryPhotoStore(undefined, undefined, { [await sha256Hex(KEY)]: 'Anna' });
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const META = JSON.stringify({ at: 1000, w: 3000, h: 2000, side: 2, src: 'camera', x: 10, z: -20, acc: 6, bearing: 40 });
const JOB: NewJob = { key: 'abcdefgh1', building: 'w1408876888', x: 117, z: -37, label: 'S:a Torggatan 3', note: 'ny färg' };
const req = (method: string, path: string, body?: BodyInit, headers: Record<string, string> = {}, key = KEY) =>
  new Request(`https://elmhood.com/api/photos${path}`, { method, body, headers: { ...(key ? { authorization: `Bearer ${key}` } : {}), ...headers } });
const newJob = async (s: Awaited<ReturnType<typeof store>>, j: Partial<NewJob> = {}) =>
  ((await (await handlePhotos(req('POST', '/jobs', JSON.stringify({ ...JOB, ...j })), s, 5000)).json()) as { job: PhotoJob }).job;
const putPhoto = (s: Awaited<ReturnType<typeof store>>, path: string, body: BodyInit = JPEG, meta = META) =>
  handlePhotos(req('PUT', path, body, { 'x-photo': meta }), s);

test('nothing is answered without a key or a session', async () => {
  const s = await store();
  const j = await newJob(s);
  await putPhoto(s, `/jobs/${j.id}/photo0001`);
  const calls: [string, string][] = [['GET', '/jobs'], ['GET', `/jobs/${j.id}`], ['GET', `/jobs/${j.id}/photo0001`], ['DELETE', `/jobs/${j.id}`], ['POST', '/jobs']];
  for (const [method, path] of calls) for (const key of ['', 'not-the-right-key-at-all', 'x']) {
    const r = await handlePhotos(req(method, path, undefined, {}, key), s);
    assert.equal(r.status, 401, `${method} ${path} with "${key}"`);
  }
  assert.equal(s.rows.photos.length, 1);
});

test('not set up: says so', async () => {
  assert.equal((await handlePhotos(req('GET', '/jobs'), null)).status, 503);
});

test('a job: made, listed, read with its photos, marked done', async () => {
  const s = await store();
  const j = await newJob(s);
  assert.deepEqual([j.id, j.by, j.at, j.state, j.photos], [1, 'Anna', 5000, 'open', 0]);
  assert.equal((await putPhoto(s, '/jobs/1/photo0001')).status, 200);
  const got = (await (await handlePhotos(req('GET', '/jobs/1'), s)).json()) as JobReply;
  assert.equal(got.job.photos, 1);
  const { id, side, bearing, by, bytes } = got.photos[0]!;
  assert.deepEqual([id, side, bearing, by, bytes], ['photo0001', 2, 40, 'Anna', JPEG.length]);
  assert.equal((await handlePhotos(req('PATCH', '/jobs/1', JSON.stringify({ state: 'done', pr: 160 })), s)).status, 200);
  await newJob(s, { key: 'abcdefgh2' });
  const list = (await (await handlePhotos(req('GET', '/jobs'), s)).json()) as JobsReply;
  assert.equal(list.me, 'Anna');
  assert.deepEqual(list.jobs.map((x) => [x.id, x.state, x.pr]), [[2, 'open', undefined], [1, 'done', 160]]);
});

test('a round: the photo says which stop it is from, in Swedish', () => {
  const header = metaHeader({ at: 1, w: 2, h: 3, side: null, src: 'camera', stop: 'Hål 3', what: 'Korg' });
  assert.match(header, /^[\x20-\x7e]+$/);
  const m = cleanMeta(header)!;
  assert.deepEqual([m.stop, m.what], ['Hål 3', 'Korg']);
  const odd = cleanMeta(JSON.stringify({ at: 1, w: 2, h: 3, stop: `a\n\tb${'x'.repeat(90)}`, what: 7 }))!;
  assert.equal(odd.stop, `a b${'x'.repeat(37)}`);
  assert.ok(!('what' in odd));
});

test('a retry makes neither a second job nor a second photo', async () => {
  const s = await store();
  assert.equal((await newJob(s)).id, (await newJob(s)).id);
  await putPhoto(s, '/jobs/1/photo0001');
  assert.equal((await putPhoto(s, '/jobs/1/photo0001')).status, 200);
  assert.equal(s.rows.photos.length, 1);
  await newJob(s, { key: 'abcdefgh2' });
  assert.equal((await putPhoto(s, '/jobs/2/photo0001')).status, 409);
});

test('a photo comes back as it was sent, and no cache may keep it', async () => {
  const s = await store();
  await newJob(s);
  await putPhoto(s, '/jobs/1/photo0001');
  const r = await handlePhotos(req('GET', '/jobs/1/photo0001'), s);
  assert.deepEqual(new Uint8Array(await r.arrayBuffer()), JPEG);
  assert.equal(r.headers.get('content-type'), 'image/jpeg');
  assert.match(r.headers.get('cache-control')!, /private, no-store/);
});

test('only JPEGs, not too large, with their facts', async () => {
  const s = await store();
  await newJob(s);
  assert.equal((await putPhoto(s, '/jobs/1/photo0001', '<html>')).status, 415);
  const big = new Uint8Array(PHOTO.maxBytes + 1);
  big.set(JPEG);
  assert.equal((await putPhoto(s, '/jobs/1/photo0001', big)).status, 413);
  assert.equal((await putPhoto(s, '/jobs/1/photo0001', JPEG, 'nonsense')).status, 400);
  assert.equal((await putPhoto(s, '/jobs/9/photo0001')).status, 404);
  assert.equal(s.rows.photos.length, 0);
});

test('deleting a job takes its photos with it', async () => {
  const s = await store();
  await newJob(s);
  await putPhoto(s, '/jobs/1/photo0001');
  await putPhoto(s, '/jobs/1/photo0002');
  await handlePhotos(req('DELETE', '/jobs/1/photo0001'), s);
  assert.deepEqual(s.rows.photos.map((p) => p.id), ['photo0002']);
  await handlePhotos(req('DELETE', '/jobs/1'), s);
  assert.deepEqual([s.rows.jobs.length, s.rows.photos.length], [0, 0]);
  assert.equal((await handlePhotos(req('GET', '/jobs/1/photo0002'), s)).status, 404);
});

test('what comes in is cleaned', () => {
  assert.equal(cleanJob({ ...JOB, building: '../../etc' }), null);
  assert.equal(cleanJob({ ...JOB, x: 'east' }), null);
  assert.equal(cleanJob({ ...JOB, key: '' }), null);
  assert.equal(cleanJob({ ...JOB, building: undefined })!.building, null);
  assert.equal(cleanJob({ ...JOB, note: `a\u0007b\n${'x'.repeat(5000)}` })!.note.length, PHOTO.maxNote);
  assert.equal(cleanJob({ ...JOB, label: ' ' })!.label, 'Plats utan namn');
  assert.deepEqual(cleanMeta('{"at":1,"w":2,"h":3,"side":7,"bearing":400,"x":1}'), { at: 1, w: 2, h: 3, side: null, src: 'camera' });
  assert.equal(cleanMeta('null'), null);
  assert.equal(cleanMeta(null), null);
});

// ---------------------------------------------------------------- who gets in: admins, and the agents' key

/** A town's accounts with an admin, a moderator and a plain account, each with a session. */
async function people() {
  const accounts = memoryAdminStore();
  const now = 1_800_000_000;
  const person = async (name: string, kind: 'guest' | 'account', role: Role, via: Via) => {
    const id = `id-${name}`;
    await accounts.create({ id, pid: `p_${name}`, kind, name, nameKey: nameKey(name), look: '', ...PLAIN, role }, 'unused', now);
    await accounts.dropSession('unused');
    await accounts.addSession(id, await sha256Hex(`secret-${name}`), now, via);
  };
  await person('Ada', 'account', 'admin', 'passkey');
  await person('Mona', 'account', 'moderator', 'passkey');
  await person('Bea', 'account', '', 'passkey');
  await person('Eva', 'account', 'admin', 'email');
  return { admin: photoAdmin(accounts), now };
}
/** As the page asks: the session cookie, no key. */
const asPage = (method: string, path: string, name: string, body?: BodyInit, origin = 'https://elmhood.com') =>
  new Request(`https://elmhood.com/api/photos${path}`, { method, body, headers: { cookie: `${SESSION_COOKIE}=secret-${name}`, origin, 'content-type': 'application/json' } });

test('the page gets in as an admin signed in with a passkey, and nobody else', async () => {
  const s = await store(), { admin, now } = await people();
  const at = (r: Request, t = now) => handlePhotos(r, s, t * 1000, admin);
  const made = await at(asPage('POST', '/jobs', 'Ada', JSON.stringify(JOB)));
  assert.equal(made.status, 200);
  assert.equal(((await made.json()) as { job: PhotoJob }).job.by, 'Ada');
  assert.equal(((await (await at(asPage('GET', '/jobs', 'Ada'))).json()) as JobsReply).me, 'Ada');
  // a moderator, a plain account, nobody: no
  assert.equal((await at(asPage('GET', '/jobs', 'Mona'))).status, 403);
  assert.equal((await at(asPage('GET', '/jobs', 'Bea'))).status, 403);
  const nobody = await at(asPage('GET', '/jobs', 'Nobody'));
  assert.deepEqual([nobody.status, ((await nobody.json()) as { code?: string }).code], [401, 'sign-in']);
  // an admin by mail: whoever gets into the mailbox is none
  assert.equal((await at(asPage('GET', '/jobs', 'Eva'))).status, 401);
  // twelve hours on, the passkey again
  assert.equal((await at(asPage('GET', '/jobs', 'Ada'), now + STAFF_SECONDS)).status, 401);
  // another site's page, with the admin's cookie: may look, changes nothing
  assert.equal((await at(asPage('DELETE', '/jobs/1', 'Ada', undefined, 'https://evil.example'))).status, 403);
  assert.equal((await at(asPage('PATCH', '/jobs/1', 'Ada', JSON.stringify({ state: 'done' }), ''))).status, 403);
  assert.equal(s.rows.jobs[0]!.state, 'open');
  // no accounts here: nobody but the agents' key
  assert.equal((await handlePhotos(asPage('GET', '/jobs', 'Ada'), s, now * 1000)).status, 401);
});

test("the agents' key gets in without a session; a wrong one doesn't, with an admin's cookie or not", async () => {
  const s = await store(), { admin, now } = await people();
  assert.equal((await handlePhotos(req('GET', '/jobs'), s, now * 1000, admin)).status, 200);
  const wrong = new Request('https://elmhood.com/api/photos/jobs', { headers: { authorization: 'Bearer not-the-right-key-at-all', cookie: `${SESSION_COOKIE}=secret-Ada` } });
  assert.equal((await handlePhotos(wrong, s, now * 1000, admin)).status, 401);
});
