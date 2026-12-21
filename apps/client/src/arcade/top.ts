// The arcade's shared top list on the page (packages/protocol/src/scores.ts): asked for while an
// arcade's machines are loaded (Arcade.tsx), more often inside; a score sent at every game over.
// Where accounts are off (no /api/scores) the list stays empty and the device's own bests show.
import { SCORES_PATH, type ScoresReply, type TopEntry } from '../../../../packages/protocol/src/scores.ts';
import { poll, type Poller } from '../net/poll.ts';
import { hud } from '../state.ts';
import { arcadeUi, bests } from './store.ts';
import { isHeldBack } from '../account/members.ts';

/** Every game's list, best first (empty until the first answer). */
export const top: { lists: Record<string, TopEntry[]>; live: boolean } = { lists: {}, live: false };

/** Takes an answer; false when it has no lists (accounts are off: `{ off: true }`). */
function take(r: Partial<ScoresReply>): boolean {
    if (!r || typeof r.top !== 'object' || !r.top) return false;
    top.lists = r.top;
    top.live = true;
    arcadeUi.best++;
    return true;
}

let poller: Poller | null = null;

/** Asks for the lists while the arcade is loaded: every 30 s inside, every 2 minutes near. */
export function followTop(on: boolean) {
    if (on && !poller) {
        poller = poll(async () => {
            try {
                const r = await fetch(SCORES_PATH, { credentials: 'same-origin' });
                if (!r.ok) return 10 * 60_000;
                if (!take(await r.json() as ScoresReply)) return 30 * 60_000;
            } catch { return 60_000; }
        }, () => (arcadeUi.inside ? 30_000 : 120_000));
    } else if (!on && poller) { poller.stop(); poller = null; }
}

/** Asks again now unless the last answer is under 5 s old (a machine opens). */
export const refreshTop = () => poller?.refresh(5000);

/** A game's best on the list, or null. */
export const topOf = (game: string): TopEntry | null => top.lists[game]?.[0] ?? null;

/** The best to show for a game: the shared list's, else (accounts off, or not asked yet) this device's. */
export function bestOf(game: string): { score: number; name: string } | null {
    if (top.live) return topOf(game);
    return bests()[game] ?? null;
}

/** My place on a game's list (1..), 0 when I'm not on it. */
export const myPlace = (game: string) => (top.lists[game]?.findIndex((e) => e.pid === hud.pid) ?? -1) + 1;

/** Sends a score at a game over; resolves with its place on the list (0: not on it, null: not sent). */
/** Sends a score and how long its game was played (ms): the server refuses more than the game could make in that time. */
export async function sendScore(game: string, score: number, ms: number): Promise<number | null> {
    // the lists are the members' where accounts can be made: a guest's best stays on this device
    if (score <= 0 || isHeldBack()) return null;
    try {
        const r = await fetch(SCORES_PATH, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ game, score, ms: Math.max(0, Math.round(ms)) }) });
        if (!r.ok) return null;
        const j = await r.json() as ScoresReply;
        return take(j) ? j.place ?? 0 : null;
    } catch { return null; }
}
