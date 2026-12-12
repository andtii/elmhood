// The lobby of a game at a board, like a game's own: walk up to the board and it shows who is in,
// each with their figure, who is ready and who hosts, the free places, the host's Start and the
// countdown. Everyone at the board sees the same, those who haven't joined too (with Join). A free
// place has "Bjud in" for inviting a friend: it does nothing yet (friends come in another lane:
// `inviteFriend` is where they hook in).
import { boardMax, type Board, type GameInfo } from '@elmhood/protocol';
import { TOUCH } from '../device.ts';
import { sendGame } from '../net/net.ts';
import { play, secondsLeft } from './state.ts';
import { Figure, lookOf } from './figure.tsx';
import { nameOf } from './names.ts';
import { courseLine, isReady, readiness } from './lobbyRules.ts';
import './lobby.css';

/** Inviting a friend to a free place in `game`: nothing yet (the friends lane wires it). */
export const inviteFriend: { fn: ((game: GameInfo) => void) | null } = { fn: null };


/** The lobby at `board`: `game` the one waiting there (mine or not), or null when none is. */
export function LobbyCard(props: { board: Board; game: GameInfo | null; onJoin: () => void }) {
    const { board, game: g } = props;
    const max = boardMax(board.kind);
    const mine = !!g && g.players.includes(play.myId);
    const host = mine && g.host === play.myId;
    const counting = !!g && g.phase === 'counting';
    const ids = g ? g.players : [];
    const { ready, all } = g ? readiness(g) : { ready: 0, all: false };
    const iAmReady = !!g && g.ready.includes(play.myId);
    const seats = [];
    for (let i = 0; i < max; i++) {
        const id = ids[i];
        if (id === undefined) {
            const first = i === ids.length;
            seats.push(
                <li class="lb-seat lb-free">
                    <div class="lb-fig lb-empty">?</div>
                    <span class="lb-name">Ledig</span>
                    {mine && first && !counting && (
                        <button class="lb-invite" disabled={!inviteFriend.fn} title={inviteFriend.fn ? 'Bjud in en vän' : 'Snart: bjud in en vän'} onClick={() => g && inviteFriend.fn?.(g)}>+ Bjud in</button>
                    )}
                </li>,
            );
            continue;
        }
        const name = nameOf(id), isHost = !!g && id === g.host, ready_ = !!g && isReady(g, id);
        seats.push(
            <li class={`lb-seat${ready_ ? ' lb-ready' : ''}${id === play.myId ? ' lb-me' : ''}`}>
                <div class="lb-fig"><Figure look={lookOf(id, name)} size={54} /></div>
                <span class="lb-name">{id === play.myId ? `${name} (du)` : name}</span>
                <span class="lb-tag">{isHost ? '👑 Värd' : ready_ ? '✓ Redo' : 'Gör sig redo…'}</span>
            </li>,
        );
    }
    let foot;
    if (counting && g) {
        foot = <div class="lb-count">Startar om {Math.max(1, secondsLeft(g))}…</div>;
    } else if (!mine) {
        foot = (
            <div class="lk-row">
                <button class="lk-btn" disabled={!!g && g.players.length >= max} onClick={props.onJoin}>{g ? 'Gå med' : 'Spela'}{TOUCH ? '' : ' (J)'}</button>
                <span class="lb-help">{g ? `${g.hostName} är värd` : 'Den som börjar är värd och startar'}</span>
            </div>
        );
    } else if (host) {
        foot = (
            <div class="lk-row">
                <button class="lk-btn lb-go" onClick={() => sendGame('start')}>{ids.length === 1 ? 'Starta själv' : all ? 'Starta' : 'Starta ändå'}</button>
                <button class="lk-btn lk-ghost" onClick={() => sendGame('leave')}>Lämna</button>
                <span class="lb-help">{ids.length === 1 ? 'Vänta in fler, eller spela själv' : `${ready} av ${ids.length} redo`}</span>
            </div>
        );
    } else {
        foot = (
            <div class="lk-row">
                <button class={`lk-btn${iAmReady ? ' lk-ghost' : ' lb-go'}`} onClick={() => sendGame('ready')}>{iAmReady ? 'Inte redo' : '✓ Redo'}</button>
                <button class="lk-btn lk-ghost" onClick={() => sendGame('leave')}>Lämna</button>
                <span class="lb-help">{g!.hostName} startar</span>
            </div>
        );
    }
    return (
        <div class={`lk-card lb${counting ? ' lb-counting' : ''}`}>
            <div class="lb-head">
                <div class="lk-title">🥏 {board.name}</div>
                <div class="lb-sub">{courseLine(board)} · upp till {max} spelare</div>
            </div>
            <ul class="lb-seats">{seats}</ul>
            {foot}
        </div>
    );
}
