import { expect, it } from 'vitest';
import type { ClientMessage, Friend, RosterPlayer } from '@elmhood/protocol';
import { account } from '../account/store.ts';
import { hud } from '../hudState.ts';
import { onRoster, rosterOnWelcome, rosterWire, wantRoster } from '../map/store.ts';
import { friends } from './store.ts';
import { setWatched, watch, watchLost, watchTick } from './watch.ts';

const sent: boolean[] = [];
rosterWire.send = (m: ClientMessage) => { if (m.type === 'map') sent.push(m.open); };
const asked = () => sent.splice(0);
const friend = (pid: string, name: string): Friend => ({ pid, name, look: '', since: 0 });
const at = (id: number, pid: string): RosterPlayer => ({ id, pid, name: pid, look: '', x: 0, z: 0 });
const list = (blocked: string[] = [], muted: string[] = [], of = [friend('p_bo', 'Bo'), friend('p_cia', 'Cia')]) => {
    friends.list = { friends: of, incoming: [], outgoing: [], pass: '', blocked: blocked.map((p) => friend(p, p)), muted: muted.map((p) => friend(p, p)) };
};
let now = 1e6;
/** So many online by the server, and the roster it sends if it is asked for. */
async function second(players: number, roster: RosterPlayer[] | null = null, hidden = false) {
    hud.players = players;
    now += 1000;
    watchTick(now);
    if (!roster) return;
    await new Promise((ok) => setTimeout(ok, 2)); // a roster is known by when it came
    onRoster({ type: 'roster', players: roster, hidden });
    now += 1000;
    watchTick(now);
}
const me = at(1, 'p_me');

it('asks for the roster only when somebody is chosen and the number online changes, and tells of who came', async () => {
    account.info = { kind: 'account' } as typeof account.info;
    Object.assign(hud, { pid: 'p_me', connected: true });
    list();
    await second(1);
    await second(2);
    expect(asked()).toEqual([]);

    setWatched('p_bo', true);
    await second(2, [me, at(2, 'p_cia')]);
    expect(asked()).toEqual([true, false]);
    for (let i = 0; i < 5; i++) await second(2);
    expect(asked()).toEqual([]);
    expect(watch.line).toBe('');

    // Bo comes, but the town isn't there for Bo yet: looked again until everybody counted is on it
    await second(3, [me, at(2, 'p_cia')]);
    expect(asked()).toEqual([true]);
    await second(3, [me, at(2, 'p_cia'), at(3, 'p_bo')]);
    expect(asked()).toEqual([false]);
    expect(watch.line).toBe('Bo');
    now += 10_000;
    await second(3);
    expect(watch.line).toBe('');
});

it('says nothing of a muted friend, and forgets the choice with the friendship', async () => {
    watchLost(now);
    now += 600_000;
    list([], ['p_bo']);
    await second(1, [me]);
    await second(2, [me, at(5, 'p_bo')]);
    expect(watch.line).toBe('');
    list([], [], [friend('p_cia', 'Cia')]);
    await second(2);
    list();
    await second(2);
    expect(watch.chosen).toEqual([]);
});

it('the roster goes on while anybody needs it, and is asked for again on a new connection', () => {
    asked();
    wantRoster('map', true);
    wantRoster('friends', true);
    wantRoster('map', false);
    wantRoster('hub', false);
    expect(asked()).toEqual([true, true]);
    rosterOnWelcome();
    wantRoster('friends', false);
    rosterOnWelcome();
    expect(asked()).toEqual([true, false]);
});
