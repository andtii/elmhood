// Getting into a game from a full-screen games view (a game's own lobby, GameLobby.tsx; the list of
// all games, Hub.tsx): a press that needs you somewhere first jumps you there (the map's jump), then
// asks the server, then the game takes over. The rules are pure in hub.ts (tested); this carries
// them out, ten times a second while a view is open.
import { decodeLook, lookFromSeed, type Board, type CharacterLook, type GameInfo, type GameKind } from '@elmhood/protocol';
import { me, teleport, travel, jumpWait } from '../state.ts';
import { remotes, sendGame } from '../net/net.ts';
import { roster } from '../map/store.ts';
import { mapSpot } from '../strand/state.ts';
import { onStrand } from '../strand/place.ts';
import { BOARDS } from './boards.ts';
import { outdoorTable } from './spots.ts';
import { tableHere } from '../hall/tables.ts';
import { lookOf } from './figure.tsx';
import { busy, isHide, myGame, play } from './state.ts';
import { miniPick } from '../minigolf/store.ts';
import { boardGoal, freeBoard, groupGoal, hub, nearestBoard, nextStep, quickMatch, teeGoal, within, type Pending } from './hub.ts';

/** A board's table in a room (a pub's pool or shuffleboard), where it stands now: one goes to it, on
 *  the room's floor; null for every other board (pingis' table stands outdoors). */
const roomTable = (b: Board | undefined) => (b?.table && !outdoorTable(b) ? () => tableHere(b) : null);

/** Where player `id` is: near ones from the snapshots, the rest from the roster (the views ask for it). */
export function whereIs(id: number): { x: number; z: number } | null {
    if (id === play.myId) return mapSpot();
    const r = remotes.get(id), e = r?.samples[r.samples.length - 1]?.e;
    if (e) return onStrand(e.x, e.z) ? null : { x: e.x, z: e.z };
    const p = roster.players.find((q) => q.id === id);
    return p && !Number.isNaN(p.x) ? { x: p.x, z: p.z } : null;
}

/** A player's look: their peer's, else the roster's, else the one their name gives. */
export function lookFor(id: number, name: string): CharacterLook {
    if (remotes.has(id) || id === play.myId) return lookOf(id, name);
    const p = roster.players.find((q) => q.id === id);
    return decodeLook(p?.look) ?? lookFromSeed(p?.name ?? name);
}

/** A player's name in a game's list: "Du", their peer's or the roster's, the host's from the game. */
export const nameFor = (id: number, g: GameInfo) =>
    id === play.myId ? 'Du' : remotes.get(id)?.name ?? roster.players.find((q) => q.id === id)?.name ?? (id === g.host ? g.hostName : '…');

function start(p: Omit<Pending, 'began' | 'jumped' | 'there' | 'sent'>) {
    const g = myGame();
    if (g && g.phase !== 'over') { hub.note = 'Du är redan med i ett spel: lämna det först.'; return; }
    hub.note = '';
    hub.pending = { ...p, began: performance.now(), jumped: 0, there: 0, sent: 0 };
}

/** Join group `g`: jump to it, then join (also from a friend's invitation, friends/). */
export function joinGroup(g: GameInfo) {
    const board = BOARDS.find((b) => b.id === g.board);
    const goal = groupGoal(g, board, isHide(g) ? whereIs(g.host) : null, roomTable(board));
    if (!goal) { hub.note = 'Hittar inte gruppen just nu: försök igen om en sekund.'; return; }
    start({ action: 'join', kind: g.kind, game: g.id, goal });
}

/** What a press asks for: a game of my own at once (`solo`), a lobby of my own (`host`), the best
 *  open group else a game of my own (`quick`). `board`: the one somebody stands at (else the nearest free one of `kind`). */
export type Press = 'solo' | 'host' | 'quick';

export function pressGame(kind: GameKind, what: Press, board?: Board | null) {
    if (kind === 'kurragomma') {
        const found = what === 'host' ? null : quickMatch(play.games, kind, play.myId);
        if (found) return joinGroup(found);
        // a new one starts at kurragömma's sign in town (where you stand if it has none)
        const sign = board ?? nearestBoard(kind, me.position.x, me.position.z, BOARDS);
        return start({ action: 'create', kind, goal: sign ? boardGoal(sign) : null });
    }
    const b = freeBoard(kind, me.position.x, me.position.z, BOARDS, play.games, board);
    if (!b) { hub.note = 'Det finns ingen bana i stan än.'; return; }
    if (what === 'quick') {
        const found = quickMatch(board ? play.games.filter((g) => g.board === board.id) : play.games, kind, play.myId);
        if (found) return joinGroup(found);
    }
    const mode = kind === 'minigolf' ? miniPick.course : undefined;   // (its lobby's: which course)
    if (what === 'host') return start({ action: 'host', kind, mode, board: b.id, goal: boardGoal(b, roomTable(b)) });
    return start({ action: 'play', kind, mode, board: b.id, goal: teeGoal(b, roomTable(b)) });
}

/** One step of the press under way; `done` when the game took over (the view closes then). */
export function carryOut(done: () => void) {
    const p = hub.pending;
    if (!p) return;
    const now = performance.now(), travelling = !!travel.target;
    if (p.jumped && !travelling && !p.there && p.goal && within(p.goal, me.position.x, me.position.z, me.position.y)) p.there = now;
    const g = myGame();
    if (p.sent && g && g.phase !== 'over') { hub.pending = null; done(); return; }
    if (p.sent && play.note) { hub.note = play.note; play.note = ''; hub.pending = null; return; }
    const step = nextStep(p, now, me.position.x, me.position.z, travelling, me.position.y);
    if (step === 'late') { hub.note = p.sent ? 'Servern svarade inte: försök igen.' : 'Hoppet tog för lång tid: försök igen.'; hub.pending = null; }
    else if (step === 'jump') {
        if (busy()) { hub.note = 'Inga hopp under ett spel: lämna det först.'; hub.pending = null; return; }
        if (jumpWait() > 0 || !p.goal) return;
        // onto a room's floor (`y`, asked for at the landing): the map's landing would take one out of the house
        if (p.goal.y) teleport(p.goal.x, p.goal.z, p.goal.yaw, undefined, undefined, p.goal.y);
        else teleport(p.goal.x, p.goal.z, p.goal.yaw, p.kind === 'kurragomma' && p.action === 'join' ? 'beside' : 'spot');
        p.jumped = now;
    } else if (step === 'send') {
        sendGame(p.action, p.game, p.mode, p.board);
        p.sent = now;
    }
}

/** What the press under way is doing, in words. */
export function pendingText(p: Pending): string {
    if (p.sent) return p.action === 'create' ? 'Startar leken…' : p.action === 'join' ? 'Går med…' : p.action === 'host' ? 'Öppnar lobbyn…' : 'Startar…';
    if (p.jumped || (p.goal && !within(p.goal, me.position.x, me.position.z, me.position.y))) {
        if (p.goal?.y) return 'Hoppar dit…';
        return p.kind === 'kurragomma' ? (p.action === 'join' ? 'Hoppar till värden…' : 'Hoppar till kurragömmans plats…') : p.action === 'play' ? (p.kind === 'discgolf' ? 'Hoppar till första utkastet…' : 'Hoppar dit…') : p.action === 'join' ? 'Hoppar till gruppen…' : 'Hoppar till tavlan…';
    }
    return 'Ett ögonblick…';
}
