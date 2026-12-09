import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanText, handleNotes, mentionRuns, mentionsIn, NOTE, PostLimiter, type Note, type NoteStore } from './notes.ts';

const memStore = (): NoteStore & { rows: { note: Note; token: string }[] } => {
  const rows: { note: Note; token: string }[] = [];
  return {
    rows,
    all: async () => rows,
    put: async (note, token) => { const i = rows.findIndex((r) => r.note.id === note.id); if (i >= 0) rows[i] = { note, token }; else rows.push({ note, token }); },
    remove: async (id) => { const i = rows.findIndex((r) => r.note.id === id); if (i >= 0) rows.splice(i, 1); },
  };
};
const TOKEN = 'abcdefghijklmnop1234';
const req = (method: string, body?: unknown) => new Request('http://x/notes', { method, body: body === undefined ? undefined : JSON.stringify(body) });
const post = (text: string, extra: object = {}) => req('POST', { board: 'vanthallen', text, author: 'Kim', colour: '#ffe873', u: 0.3, v: 0.6, token: TOKEN, ...extra });

test('mentions are found once each, normalised, not in e-mail addresses', () => {
  assert.deepEqual(mentionsIn('Hej @Andreas och @andreas, kolla med @Kalle_B. mail a@b.se'), ['andreas', 'kalle_b']);
  assert.deepEqual(mentionsIn('@Åsa: ny idé'), ['åsa']);
});

test('mention runs split the text for colouring', () => {
  assert.deepEqual(mentionRuns('fråga @Bo nu'), [{ text: 'fråga ', mention: false }, { text: '@Bo', mention: true }, { text: ' nu', mention: false }]);
});

test('text is cleaned and cut', () => {
  assert.equal(cleanText('  hej\u0007\r\n\n\n\nhopp  '), 'hej\n\nhopp');
  assert.equal([...cleanText('x'.repeat(500))].length, NOTE.maxText);
});

test('put up, list, and only the author may take down', async () => {
  const store = memStore(), lim = new PostLimiter();
  const r = await handleNotes(post('Idé: @Andreas bygg en kiosk'), store, lim, 'ip1', 1000);
  assert.equal(r.status, 200);
  const { note } = await r.json() as { note: Note };
  assert.deepEqual(note.mentions, ['andreas']);
  const list = await (await handleNotes(req('GET'), store, lim, 'ip1', 2000)).json() as { notes: Note[] };
  assert.equal(list.notes.length, 1);
  assert.equal(JSON.stringify(list).includes(TOKEN), false, 'the token never goes out');
  assert.equal((await handleNotes(req('PATCH', { id: note.id, token: 'zzzzzzzzzzzzzzzzzzzz', u: 0.1, v: 0.1 }), store, lim, 'ip2')).status, 403);
  const moved = await (await handleNotes(req('PATCH', { id: note.id, token: TOKEN, u: 0.9, v: 1.7 }), store, lim, 'ip1')).json() as { note: Note };
  assert.deepEqual([moved.note.u, moved.note.v, moved.note.text], [0.9, 1, note.text], 'moved, kept on the board, text unchanged');
  assert.equal((await handleNotes(req('DELETE', { id: note.id, token: 'zzzzzzzzzzzzzzzzzzzz' }), store, lim, 'ip2')).status, 403);
  assert.equal((await handleNotes(req('DELETE', { id: note.id, token: TOKEN }), store, lim, 'ip1')).status, 200);
  assert.equal(store.rows.length, 0);
});

test('refuses empty notes, unknown boards, and posting too fast', async () => {
  const store = memStore(), lim = new PostLimiter();
  assert.equal((await handleNotes(post('   '), store, lim, 'a', 0)).status, 400);
  assert.equal((await handleNotes(post('x', { board: 'Bad Board!' }), store, lim, 'a', 0)).status, 400);
  assert.equal((await handleNotes(post('ett'), store, lim, 'a', 0)).status, 200);
  assert.equal((await handleNotes(post('två'), store, lim, 'a', 5000)).status, 429);
  assert.equal((await handleNotes(post('två'), store, lim, 'b', 5000)).status, 200, 'another address may');
  assert.equal((await handleNotes(post('tre'), store, lim, 'a', 20_000)).status, 200);
});

test('a full board refuses new notes', async () => {
  const store = memStore(), lim = new PostLimiter();
  for (let i = 0; i < NOTE.perBoard; i++) await handleNotes(post('n' + i), store, lim, 'ip' + i, 0);
  assert.equal(store.rows.length, NOTE.perBoard);
  assert.equal((await handleNotes(post('en till'), store, lim, 'new', 0)).status, 409);
});
