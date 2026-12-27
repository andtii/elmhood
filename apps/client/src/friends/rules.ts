// The friends list as the panel shows it (pure, tested in rules.test.ts): who is online, where and
// what they do, and what a tap can do: go there, join their game, or only wait.
import { isHide } from '../games/state.ts';
import type { Friend, Person } from '@elmhood/protocol';
import type { GameInfo, RosterPlayer } from '@elmhood/protocol';

/** A friend in the list. `id`: their connection while online (-1 offline); `x`, `z` where they are
 *  (NaN unknown: hidden in a kurragömma round, or not on the roster yet). */
export type FriendRow = Friend & {
    id: number; x: number; z: number;
    /** what they do, in words ("spelar discgolf", "väntar på discgolf") or '' */
    doing: string;
    /** the game they are in, if any */
    game: GameInfo | null;
    /** Gå till: allowed, or why not */
    go: true | string;
    /** Gå med: the game to join (a lobby with room, or a golf round from its next hole), or null */
    join: GameInfo | null;
};

const KIND_WORD: Record<string, string> = { discgolf: 'discgolf', kurragomma: 'kurragömma', minigolf: 'bangolf', pool: 'biljard', shuffleboard: 'shuffleboard', bowling: 'bowling', boule: 'boule', pingis: 'pingis', basket: 'basket' };

/** Where the online ones are and what they do, online first, then by name. */
export function friendRows(friends: readonly Friend[], roster: readonly RosterPlayer[], games: readonly GameInfo[], myId: number): FriendRow[] {
    const rows = friends.map((f): FriendRow => {
        const r = roster.find((p) => p.pid === f.pid);
        const id = r?.id ?? -1;
        const game = id < 0 ? null : games.find((g) => g.phase !== 'over' && g.players.includes(id)) ?? null;
        const word = game ? KIND_WORD[game.kind] ?? game.kind : '';
        const doing = !game ? '' : game.phase === 'lobby' ? `väntar på ${word}` : isHide(game) ? `leker ${word}` : `spelar ${word}${game.hole >= 0 ? `, hål ${game.hole + 1}` : ''}`;
        const mine = games.some((g) => g.phase !== 'over' && g.players.includes(myId));
        const room = !!game && game.seats > 0;
        const join = !game || mine || !room ? null : game.phase === 'lobby' || (game.kind !== 'kurragomma' && game.phase === 'playing') ? game : null;
        const go: true | string = id < 0 ? 'Inte inne just nu.'
            : game && game.phase !== 'lobby' ? (join ? 'Gå med i stället: hen spelar.' : 'Hen spelar just nu.')
            : !r || Number.isNaN(r.x) ? 'Hittar inte hen just nu.' : true;
        return { ...f, id, x: r?.x ?? NaN, z: r?.z ?? NaN, doing, game, go, join };
    });
    return rows.sort((a, b) => Number(b.id >= 0) - Number(a.id >= 0) || a.name.localeCompare(b.name, 'sv'));
}

/** The other players online: not us, not friends, not blocked, not asked yet. Guests too, who can't
 *  be asked (the panel gives them no button); those matching `q` (part of a name, case ignored), nearest first. */
export function strangers(roster: readonly RosterPlayer[], me: { id: number; pid: string }, known: ReadonlySet<string>, q: string, x: number, z: number, most = 12): RosterPlayer[] {
    // (one whose place isn't told, last)
    const away = (p: RosterPlayer) => { const d = Math.hypot(p.x - x, p.z - z); return Number.isNaN(d) ? 1e9 : d; };
    const want = q.trim().toLocaleLowerCase('sv');
    return roster
        .filter((p) => p.id !== me.id && !p.test && (!p.pid || (p.pid !== me.pid && !known.has(p.pid))) && (!want || p.name.toLocaleLowerCase('sv').includes(want)))
        .sort((a, b) => away(a) - away(b))
        .slice(0, most);
}

/** Everyone we already have something with: friends, asked either way, blocked. */
export function knownPids(f: { friends: readonly Person[]; incoming: readonly Person[]; outgoing: readonly Person[]; blocked: readonly Person[] }): Set<string> {
    return new Set([...f.friends, ...f.incoming, ...f.outgoing, ...f.blocked].map((p) => p.pid));
}

/** Metres and a compass word from (x, z) to (tx, tz): "350 m norrut". */
export function howFar(x: number, z: number, tx: number, tz: number): string {
    const d = Math.hypot(tx - x, tz - z);
    if (d < 25) return 'här';
    const a = Math.atan2(tx - x, -(tz - z)) * (180 / Math.PI); // 0 north, 90 east
    const words = ['norrut', 'åt nordost', 'österut', 'åt sydost', 'söderut', 'åt sydväst', 'västerut', 'åt nordväst'];
    const w = words[Math.round(((a + 360) % 360) / 45) % 8];
    return `${d < 1000 ? `${Math.round(d / 10) * 10} m` : `${(d / 1000).toFixed(1).replace('.', ',')} km`} ${w}`;
}
