import test from 'node:test';
import assert from 'node:assert/strict';
import { matchSummary } from './testMatch.ts';
import { TEAM_GAMES } from './teamPlay.ts';
import { matchSeats, type GameKind } from '../../protocol/src/games.ts';

test('a match of each sport comes out the same as on the server (server/tests/table.test.velt)', () => {
    assert.deepEqual([0, 1, 2].map(matchSummary), [[0, 1, 34085740], [0, 4, 32282220], [1, 2, 29496820]]);
});

test('a team game has a seat for every outfield player, as the lobby counts them (protocol games.ts)', () => {
    for (const d of TEAM_GAMES) {
        assert.equal(d.seats, matchSeats(d.kind as GameKind));
        assert.equal(d.seats % 2, 0);
    }
    assert.deepEqual(TEAM_GAMES.map((d) => d.seats), [6, 8, 8]);
});
