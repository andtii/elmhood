import { test } from 'node:test';
import assert from 'node:assert/strict';
import { issuedNotes, memoryRejects, noteId, waitingNotes } from './noteRequests.ts';
import { issueBody } from './noteIssues.ts';
import type { Note } from './notes.ts';

const note = (id: string, text: string, at = 1): Note => ({ id, board: 'idevaggen', text, author: 'Elsa', colour: '#ffe873', u: 0.5, v: 0.5, tilt: 0, mentions: [], at });

test('a note waits until it has an issue or was turned down, oldest first', async () => {
    const issued = issuedNotes([{ body: issueBody(note('a', 'x')) }, { body: issueBody(note('p', 'x')), pull_request: {} }, { body: 'ingen lapp' }]);
    assert.deepEqual([...issued], ['a']);
    const no = memoryRejects();
    await no.reject('c', 'Anna', 5);
    await no.reject('c', 'Bo', 6);
    assert.equal(no.rows.length, 1);
    const w = waitingNotes([note('a', 'x', 1), note('b', 'y', 3), note('c', 'z', 2), note('d', 'w', 2)], issued, await no.rejected());
    assert.deepEqual(w.map((n) => n.id), ['d', 'b']);
    assert.deepEqual(Object.keys(w[0]!).sort(), ['at', 'author', 'board', 'id', 'text']);
});

test('a note is booked once: the first admin gets it, the booking can be given back', async () => {
    const d = memoryRejects();
    assert.equal(await d.claim('a', 'Anna', 1), true);
    assert.equal(await d.claim('a', 'Bo', 1), false);
    assert.deepEqual([...await d.rejected()], []);      // approved is not turned down
    await d.unclaim('a');
    assert.equal(await d.claim('a', 'Bo', 2), true);
    await d.reject('b', 'Anna', 3);
    assert.equal(await d.claim('b', 'Bo', 4), false);   // turned down: not booked after
});

test('a note id from the page is one the boards make, nothing else', () => {
    assert.equal(noteId('n_abc-12'), 'n_abc-12');
    assert.equal(noteId('../x'), null);
    assert.equal(noteId(12), null);
    assert.equal(noteId('x'.repeat(41)), null);
});
