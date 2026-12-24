// The lobby of a game, like a game's own, the same for every game (kurragömma, a game at a board, the
// next ones: what differs is a `LobbySpec`, lobbyRules.ts). It shows who is in, each with their
// figure, who is ready and who hosts, the free places, the host's Start and, for a game at a board,
// the countdown. Everyone who can join sees it too, with Join. The first free place has "Bjud in"
// for inviting a friend: it does nothing until the friends lane sets `inviteFriend.fn` (invite.ts).
import { hands } from '../input/playing.ts';
import type { GameInfo } from '@elmhood/protocol';
import { sendGame } from '../net/net.ts';
import { isAway, play, secondsLeft } from './state.ts';
import { Figure, lookOf } from './figure.tsx';
import { nameOf } from './names.ts';
import { inviteFriend } from './invite.ts';
import { isReady, readiness, seatCount, type LobbySpec } from './lobbyRules.ts';
import './lobby.css';

/** The lobby of a `spec` game: `game` the one waiting (mine or one I can join), or null when none is;
 *  `onJoin` joins it, or with none opens one. `onWait`: this is the lobby's own screen, where the bar has the
 *  way out (GameBar.tsx) and one may go on waiting out in town. */
export function LobbyCard(props: { spec: LobbySpec; game: GameInfo | null; onJoin: () => void; onInvite?: () => void; onWait?: () => void }) {
    const { spec, game: g } = props;
    const mine = !!g && g.players.includes(play.myId);
    const host = mine && g.host === play.myId;
    const counting = !!g && g.phase === 'counting';
    const ids = g ? g.players : [];
    const { ready, all } = g ? readiness(g) : { ready: 0, all: false };
    const iAmReady = !!g && g.ready.includes(play.myId);
    const seats = [];
    for (let i = 0, n = g || !spec.about ? seatCount(spec, ids.length) : 0; i < n; i++) {
        const id = ids[i];
        if (id === undefined) {
            seats.push(
                <li class="lb-seat lb-free">
                    <div class="lb-fig lb-empty">?</div>
                    <span class="lb-name">Ledig</span>
                    {mine && i === ids.length && !counting && (
                        <button class="lb-invite" disabled={!props.onInvite && !inviteFriend.fn} title="Bjud in en vän" onClick={() => (props.onInvite ? props.onInvite() : g && inviteFriend.fn?.(g))}>+ Bjud in</button>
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
                <span class="lb-tag">{g && isAway(g, id) ? '↻ Kommer tillbaka…' : isHost ? '👑 Värd' : ready_ ? '✓ Redo' : 'Gör sig redo…'}</span>
            </li>,
        );
    }
    const key = hands() === 'keys' ? ' (J)' : '';
    const out = (word: string) => props.onWait
        ? <button class="lk-btn lk-ghost" onClick={props.onWait}>Vänta i stan</button>
        : <button class="lk-btn lk-ghost" onClick={() => sendGame('leave')}>{word}</button>;
    let foot;
    if (counting && g) {
        foot = <div class="lb-count">Startar om {Math.max(1, secondsLeft(g))}…</div>;
    } else if (!mine) {
        foot = (
            <div class="lk-row">
                <button class="lk-btn" disabled={!!g && g.players.length >= spec.max} onClick={props.onJoin}>{g ? `Gå med${key}` : `${spec.open}${spec.openKey ? key : ''}`}</button>
                <span class="lb-help">{g ? `${g.hostName} är värd` : 'Den som börjar är värd och startar'}</span>
            </div>
        );
    } else if (host) {
        const few = ids.length < spec.min;
        foot = (
            <div class="lk-row">
                <button class="lk-btn lb-go" disabled={few} onClick={() => sendGame('start')}>{few ? 'Väntar på spelare…' : ids.length === 1 ? 'Starta själv' : all ? 'Starta' : 'Starta ändå'}</button>
                {out(spec.hostEnds ? 'Avbryt' : 'Lämna')}
                <span class="lb-help">{ids.length === 1 ? spec.alone : `${ready} av ${ids.length} redo`}</span>
            </div>
        );
    } else {
        foot = (
            <div class="lk-row">
                <button class={`lk-btn${iAmReady ? ' lk-ghost' : ' lb-go'}`} onClick={() => sendGame('ready')}>{iAmReady ? 'Inte redo' : '✓ Redo'}</button>
                {out('Lämna')}
                <span class="lb-help">{g!.hostName} startar</span>
            </div>
        );
    }
    return (
        <div class={`lk-card lb${counting ? ' lb-counting' : ''}`}>
            <div class="lb-head">
                <div class="lk-title">{spec.icon} {spec.title}</div>
                <div class="lb-sub">{spec.sub}</div>
            </div>
            {!mine && spec.about && <p class="lb-about">{spec.about}</p>}
            {seats.length > 0 && <ul class="lb-seats">{seats}</ul>}
            {foot}
        </div>
    );
}
