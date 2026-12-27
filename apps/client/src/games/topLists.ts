// What Topplistor (TopLists.tsx) shows: which lists, in which order, whose each row is, and the lists
// as our server last gave them (/api/scores, packages/protocol/src/scores.ts: the same ones the
// arcade's machines and walls show). Only results the game server decides, and the arcade's own.
import { signal } from 'sigx';
import type { GameKind } from '@elmhood/protocol';
import { SCORES_PATH, type ScoresReply, type TopEntry, type TopLists } from '../../../../packages/protocol/src/scores.ts';
import { poll, type Poller } from '../net/poll.ts';

/** One list: its id at the server, its name, and the game's own lobby (none: a machine in the arcade, or
 *  a game out in town). An arcade game's `title` is the machine's own (a test holds them to the arcade's). */
export type ListDef = { id: string; title: string; icon: string; note: string; kind?: GameKind };
export const LISTS: ListDef[] = [
    { id: 'bowling', title: 'Bowling', icon: '🎳', note: 'Bästa serien, utan barnräcken', kind: 'bowling' },
    { id: 'bowling-barnracken', title: 'Bowling med barnräcken', icon: '🎳', note: 'Bästa serien', kind: 'bowling' },
    { id: 'basket', title: 'Basket: Poängjakt', icon: '🏀', note: 'Flest poäng på tio skott', kind: 'basket' },
    ...([
        ['anga', 'Ånga!'], ['mockeln', 'Möckeln by Night'], ['platta', 'Platta paket'], ['ralsrusch', 'Rälsrusch'], ['sparvaxel', 'Spårväxel'], ['luftpuck', 'Luftpuck'],
        ['rullboll', 'Rullboll'], ['dart', 'Dart'], ['tegelkross', 'Tegelkross'], ['vandskivan', 'Vändskivan'], ['algen', 'Älgen'],
    ] as const).map(([id, title]) => ({ id, title, icon: '🕹️', note: 'I Lokstallarna' })),
    { id: 'fiske', title: 'Fiske', icon: '🎣', note: 'En minut från bryggorna vid Möckeln' },
    { id: 'utegym', title: 'Utegymmet', icon: '💪', note: 'Ett helt pass, fyra stationer' },
];

export type Row = { place: number; name: string; score: string; who: 'me' | 'friend' | 'blocked' | '' };
/** A list's rows: mine and my friends' marked, a blocked player's without the name. */
export function rowsOf(list: TopEntry[] | undefined, mine: string, friends: ReadonlySet<string>, blocked: (pid: string) => boolean): Row[] {
    return (list ?? []).map((e, i) => {
        const who = mine && e.pid === mine ? 'me' : blocked(e.pid) ? 'blocked' : friends.has(e.pid) ? 'friend' : '';
        return { place: i + 1, name: who === 'blocked' ? 'Blockerad spelare' : e.name, score: e.score.toLocaleString('sv-SE'), who };
    });
}

export const topLists = signal({
    /** the week's lists, or the last 90 days' */
    week: true,
    lists: null as { top: TopLists; week: TopLists } | null,
    /** why there are none */
    why: '',
});

let poller: Poller | null = null;
/** Asks for the lists while the view is open, every 30 s; not otherwise. */
export function followLists(on: boolean) {
    if (!on) { poller?.stop(); poller = null; return; }
    poller ??= poll(async () => {
        try {
            const r = await fetch(SCORES_PATH, { credentials: 'same-origin' });
            const b = (await r.json().catch(() => ({}))) as Partial<ScoresReply> & { off?: boolean };
            if (r.ok && b.top) {
                topLists.lists = { top: b.top, week: b.week ?? {} };
                topLists.why = '';
                return;
            }
            // accounts are off here: there are no shared lists
            if (b.off || r.status === 404) { topLists.why = 'Det finns inga topplistor här.'; return; }
        } catch { /* the network: below */ }
        topLists.why = 'Topplistorna går inte att nå just nu.';
        return 10_000;
    }, 30_000);
}
