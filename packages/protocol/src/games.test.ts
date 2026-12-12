import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boardProblem, madeAtBoard, type Board } from './games.ts';

const sign: Board = { id: 'kurra', kind: 'kurragomma', name: 'Kurragömma', x: 10, z: -20 };

test("kurragömma's sign is a board that marks its place but makes no games", () => {
    assert.equal(boardProblem(sign), '');
    assert.equal(madeAtBoard('kurragomma'), false);
    assert.equal(madeAtBoard('discgolf'), true);
    assert.equal(boardProblem({ ...sign, kind: 'chess' as Board['kind'] }), 'kind: chess is not a game');
    assert.notEqual(boardProblem({ ...sign, kind: 'discgolf' }), '');                    // a course needs holes
});
