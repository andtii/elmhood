// What a game's lobby says (Lobby.tsx), for any game: pure, tested.
import { boardMax, HIDE_MAX, MINI_PARS, type Board, type GameInfo } from '@elmhood/protocol';

/** What a lobby shows for one kind of game. */
export type LobbySpec = {
    icon: string;
    title: string;
    /** One line under the title. */
    sub: string;
    /** How many may play, and how many it needs to start. */
    max: number;
    min: number;
    /** The button that starts a lobby when none waits here ("Spela"), and whether J does it. */
    open: string;
    openKey: boolean;
    /** Whether the game ends when its host leaves the lobby (else the next player hosts). */
    hostEnds: boolean;
    /** What the host alone is told. */
    alone: string;
    /** A few words on how it is played, shown to those not in it ('' for none). */
    about: string;
};

/** The course in a line: "9 hål · par 27 · 554 m", bangolf's "18 hål · par 53" ('' for a board without holes). */
export function courseLine(b: Board): string {
    if (b.kind === 'minigolf') return `${MINI_PARS.length} hål · par ${MINI_PARS.reduce((s, p) => s + p, 0)}`;
    const h = b.holes ?? [];
    if (!h.length) return '';
    return `${h.length} hål · par ${h.reduce((s, x) => s + x.par, 0)} · ${h.reduce((s, x) => s + x.length, 0)} m`;
}

/** The lobby of the game at `b`. */
export function boardSpec(b: Board): LobbySpec {
    const max = boardMax(b.kind), course = courseLine(b);
    return {
        icon: b.kind === 'discgolf' ? '🥏' : b.kind === 'minigolf' ? '⛳' : b.kind === 'innebandy' ? '🏑' : b.kind === 'fotboll' ? '⚽' : b.kind === 'hockey' ? '🏒' : b.kind === 'badminton' ? '🏸' : b.kind === 'pool' ? '🎱' : b.kind === 'shuffleboard' ? '🥌' : b.kind === 'bowling' ? '🎳' : b.kind === 'pingis' ? '🏓' : b.kind === 'basket' || b.kind === 'basketmatch' ? '🏀' : b.kind === 'boule' ? '🟤' : '🎲', title: b.name, sub: b.kind === 'basket' ? 'poängjakt, runt världen, HÄST eller lag 2 mot 2 · 1–4 spelare' : b.kind === 'pool' ? 'åttaboll · ensam, mot datorn eller två' : b.kind === 'shuffleboard' ? 'till 15 · ensam, mot datorn, en mot en eller två mot två' : b.kind === 'bowling' ? 'tio rutor · ensam, mot datorn, upp till fyra eller två mot två' : b.kind === 'pingis' ? 'singel, dubbel eller rundpingis · mot datorn eller varandra' : b.kind === 'boule' ? 'till 13 · mot datorn, en mot en, alla mot alla eller lag 2+2' : `${course ? `${course} · ` : ''}upp till ${max} spelare`,
        max, min: 1, open: 'Spela', openKey: true, hostEnds: false, alone: 'Vänta in fler, eller spela själv', about: '',
    };
}

/** Kurragömma's lobby. */
export const hideSpec = (): LobbySpec => ({
    icon: '🙈', title: 'Kurragömma', sub: `en räknar, de andra gömmer sig · upp till ${HIDE_MAX} spelare`,
    max: HIDE_MAX, min: 2, open: 'Skapa lek', openKey: false, hostEnds: true,
    alone: 'Du lyser: de andra går fram till dig och trycker Gå med',
    about: 'En räknar i 30 sekunder med suddig skärm medan de andra gömmer sig. Sedan har räknaren 3 minuter på sig att hitta alla. Gå fram till någon för att hitta den. Flygläget är avstängt under leken.',
});

/** Whether `g` is still in its lobby: waiting, or a game at a board counting down to its start
 *  (kurragömma's counting is the seeker's, part of the game). */
export const inLobby = (g: GameInfo) => g.phase === 'lobby' || (g.kind !== 'kurragomma' && g.phase === 'counting');

/** How many seats the lobby shows: all of a small game's, else the players and one free (at least 4). */
export const seatCount = (spec: LobbySpec, players: number) => Math.min(spec.max, Math.max(4, players + 1));

/** Whether `id` counts as ready in `g`: the host always is. */
export const isReady = (g: GameInfo, id: number) => id === g.host || (g.ready ?? []).includes(id);

/** How many in `g` are ready, and whether all are. */
export function readiness(g: GameInfo): { ready: number; all: boolean } {
    const ready = g.players.filter((id) => isReady(g, id)).length;
    return { ready, all: ready === g.players.length };
}
