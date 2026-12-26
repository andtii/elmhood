// A team game's waiting room (games/GameLobby.tsx draws it under the seats): the two sides in
// their kits, who plays for which, and "Byt lag" to play for the other one while it has room. The
// server keeps the sides (`side` in games.ts' `GameAction`); seats follow them when the match starts.
import { matchSeats, type GameInfo } from '@elmhood/protocol';
import { sendGame } from '../net/net.ts';
import { play } from '../games/state.ts';
import { nameFor } from '../games/flow.ts';
import { KITS } from './Court.tsx';
import { HOOP_KITS, HOOP_NAMES, SIDE_NAMES, sideOf, teams } from './sides.ts';

export function TeamRoom(props: { g: GameInfo }) {
    const g = props.g;
    const [names, kits] = g.kind === 'basketmatch' ? [HOOP_NAMES, HOOP_KITS] : [SIDE_NAMES, KITS];
    const per = matchSeats(g.kind) / 2;
    const sides = teams(g);
    const mine = sideOf(g, play.myId);
    const other = 1 - mine;
    const room = sides[other].length < per && g.phase === 'lobby';
    return (
        <div class="tr-room">
            {[0, 1].map((t) => (
                <div class="tr-side">
                    <span class="tr-head"><i style={{ background: kits[t]!.shirt }} />{names[t]} · {sides[t]!.length} av {per}</span>
                    <ul>{sides[t]!.map((p) => <li class={p === play.myId ? 'tr-me' : ''}>{nameFor(p, g)}</li>)}</ul>
                    {sides[t]!.length < per && <small>Datorn spelar {per - sides[t]!.length}</small>}
                </div>
            ))}
            {g.phase === 'lobby' && (
                <button class="gl-btn gl-ghost gl-wide tr-swap" disabled={!room} onClick={() => sendGame('side', g.id, other)}>
                    {room ? `Byt till ${names[other]}` : `${names[other]} är fulla`}
                </button>
            )}
        </div>
    );
}
