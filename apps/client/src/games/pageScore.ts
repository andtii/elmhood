// The score of a game out in town that runs on the player's own page (fiske/, gym/): this device's best and the
// shared top list, kept and sent as the arcade's machines do (arcade/store.ts, arcade/top.ts; its id is in TOWN_GAMES).
import { hud } from '../state.ts';
import { say } from '../hud/say.ts';
import { bests, keepBest } from '../arcade/store.ts';
import { bestOf, sendScore } from '../arcade/top.ts';
import { isHeldBack } from '../account/members.ts';

/** The best to show: the shared list's, else this device's. */
export const bestShown = (game: string): { score: number; name: string } | null => bestOf(game) ?? bests()[game] ?? null;

/** A game of `ms` is over: whether it is this device's best, and its place on the shared list once it is known (0: not on it). */
export function endScore(game: string, score: number, ms: number): { record: boolean; place: Promise<number> } {
    if (score <= 0) return { record: false, place: Promise.resolve(0) };
    const record = keepBest(game, score, hud.name || 'DU');
    if (isHeldBack()) { say('Skaffa ett konto för att komma med på topplistan.', 4000); return { record, place: Promise.resolve(0) }; }
    return { record, place: Promise.resolve(sendScore(game, score, ms)).then((p) => p || 0) };
}
