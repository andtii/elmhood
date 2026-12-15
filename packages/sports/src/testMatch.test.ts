import test from 'node:test';
import assert from 'node:assert/strict';
import { matchSummary, pingisSummary } from './testMatch.ts';
import { PINGIS_GAMES } from './pingisPlay.ts';
import { TEAM_GAMES } from './teamPlay.ts';
import { matchSeats, pingisFits, pingisMatch, pingisMode, pingisPlaces, type GameKind } from '../../protocol/src/games.ts';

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

test('a game of pingis comes out the same as on the server (server/tests/table.test.velt)', () => {
    assert.deepEqual([0, 1, 2].map(pingisSummary), [[5, 11, 4061265], [3, 11, 19292825], [0, 0, 53619512]]);
});

test('pingis has as many places in each game as the lobby counts (protocol games.ts)', () => {
    for (let mode = 0; mode < 3; mode++) {
        assert.equal(PINGIS_GAMES[mode]!.seats, pingisPlaces(mode));
        assert.equal(PINGIS_GAMES[mode]!.kind, pingisMatch(mode));
        assert.equal(pingisMode(pingisMatch(mode)), mode);
    }
    assert.equal(matchSeats('pingis'), 6);
    assert.equal(pingisFits(0, 2), 0);
    assert.equal(pingisFits(0, 3), 1);
    assert.equal(pingisFits(0, 5), 2);
    assert.equal(pingisFits(2, 2), 2);
});
