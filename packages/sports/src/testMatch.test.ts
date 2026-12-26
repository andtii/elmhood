import test from 'node:test';
import assert from 'node:assert/strict';
import { badmintonSummary, basketballSummary, matchSummary, pingisSummary } from './testMatch.ts';
import { PINGIS_GAMES } from './pingisPlay.ts';
import { TEAM_GAMES } from './teamPlay.ts';
import { matchSeats, pingisFits, pingisMatch, pingisMode, pingisPlaces, type GameKind } from '../../protocol/src/games.ts';

test('a match of each sport comes out the same as on the server (server/tests/table.test.velt)', () => {
    assert.deepEqual([0, 1, 2].map(matchSummary), [[2, 3, 30617460], [1, 4, 35083490], [0, 3, 38931240]]);
    assert.deepEqual(badmintonSummary(), [0, 7, 58825278251369]);
    assert.deepEqual(basketballSummary(), [0, 10, 126372227222689]);
});

test('a team game has a seat for every outfield player, as the lobby counts them (protocol games.ts)', () => {
    for (const d of TEAM_GAMES) {
        assert.equal(d.seats, matchSeats(d.kind as GameKind));
        assert.equal(d.seats % 2, 0);
    }
    assert.deepEqual(TEAM_GAMES.map((d) => d.seats), [6, 8, 8]);
});

test('a game of pingis comes out the same as on the server (server/tests/table.test.velt)', () => {
    assert.deepEqual([0, 1, 2].map(pingisSummary), [[5, 11, 8501613], [5, 11, 12903507], [0, 0, 54628296]]);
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
