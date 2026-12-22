// Which epic a pull request belongs to: the one its issue is part of (`Del av #n`), else the one most
// of its changed files are about. The workflow pr-epic (tools/scripts/pr-epic.ts) writes it as a line
// `Del av #n` in the pull request, and the develop board (develop.ts `pullsNaming`) then shows the pull
// request on that epic. Pure, tested in prEpic.test.ts. The epics are on GitHub (label `epic`).
// The workflow runs it without `pnpm install`: nothing here may import an npm package, however far in.
import { epicLineOf } from './developTypes.ts';
import { partOf } from './wishes.ts';

/** The epics by what they are about: number on GitHub, and the paths of the code that is theirs. A
 *  file goes to the epic with the longest matching path; town tiles by how far out they are. An epic
 *  made on the board says its own folders in its text (`### Mappar`, developTypes.ts `pathsOf`). */
export const EPIC_PATHS: Record<number, string[]> = {
    // Operational excellence
    861: ['.github/', 'deploy/', 'tools/scripts/', ...client('admin', 'develop', 'tasks', 'version', 'mobile', 'touch', 'hud', 'net', 'meter', 'chart')],
    // In game games
    862: client('arcade', 'games', 'minigolf', 'badminton', 'basket', 'boule', 'bowling', 'court', 'discgolf', 'pingis', 'pool', 'shuffle', 'skating', 'sledding', 'mtb', 'heroes', 'glide', 'snowmen', 'paradis', 'fjallet'),
    // Liatorp Adventures
    864: client('adventure'),
    // Fordon och resor
    867: [...client('trains', 'buses', 'planes', 'traffic', 'bikes', 'skateboard', 'crossings', 'vehicles', 'rideview', 'parking', 'world/rail'),
        'assets/vehicles/', 'server/src/trains', 'packages/protocol/src/trains', 'packages/protocol/src/buses', 'packages/protocol/src/planes', 'tools/pipeline/src/rail', 'town/bus-lines/', 'town/buses.json', 'town/crossings.json', 'town/rail.gen.json'],
    // Musik och ljud
    868: [...client('radio', 'music', 'ambience', 'folksound', 'plays'), 'packages/protocol/src/radio', 'town/radio/'],
    // Världen: hus, gator och stadsmiljö (the town tiles near the station: tileEpic)
    870: [...client('world', 'map', 'lift', 'seats'), 'packages/town-kit/', 'tools/pipeline/', 'town/streets.gen.json', 'town/roads.gen.json', 'town/addresses.gen.json'],
    // Natur, väder och friluftsliv
    871: [...client('wildlife', 'svamp', 'sky', 'elljus'), 'packages/protocol/src/weather', 'town/trails.gen.json', 'town/elljus.gen.json', 'town/lakes.gen.json'],
    // Invånare och liv i stan
    872: [...client('townsfolk', 'commuters', 'kuller', 'places', 'events', 'folkan', 'hall'), 'town/folk/', 'town/places.gen.json'],
    // Gemenskap och spelare
    873: [...client('account', 'friends', 'chat', 'voice', 'emotes', 'player', 'card', 'wallet'),
        'packages/protocol/src/accounts', 'packages/protocol/src/friends', 'packages/protocol/src/chat', 'packages/protocol/src/noteIssues', 'packages/protocol/src/wishes'],
};
function client(...dirs: string[]) { return dirs.map((d) => `apps/client/src/${d}/`); }

/** Utökning av samhällen: tiles this many tiles (of 250 m) or more from the station are another
 *  village (Diö is +20_+38, Liatorp +31_+50); nearer ones are Älmhult (Världen). */
export const VILLAGES_EPIC = 869;
export const TOWN_EPIC = 870;
export const VILLAGE_TILES = 12;

/** Files that say nothing of what a pull request is about. */
const NEUTRAL = /^(docs|news)\/|^[^/]+\.md$|^pnpm-lock\.yaml$|^package\.json$/;

/** The epic one changed file is about, if any. */
export function fileEpic(path: string, own: Record<number, string[]> = {}): number | undefined {
    if (NEUTRAL.test(path)) return undefined;
    const tile = /^town\/tiles\/([+-]\d+)_([+-]\d+)\//.exec(path);
    if (tile) return Math.max(Math.abs(Number(tile[1])), Math.abs(Number(tile[2]))) >= VILLAGE_TILES ? VILLAGES_EPIC : TOWN_EPIC;
    let best: number | undefined, length = 0;
    // an epic's own folders (its section Mappar) before the ones here, on the same length
    for (const map of [own, EPIC_PATHS]) for (const [epic, paths] of Object.entries(map)) {
        for (const p of paths) if (path.startsWith(p) && p.length > length) { best = Number(epic); length = p.length; }
    }
    return best;
}

/** The epic most of the files are about; none on a tie, or if none is about any. */
export function epicOfFiles(files: string[], own: Record<number, string[]> = {}): number | undefined {
    const count = new Map<number, number>();
    for (const f of files) { const e = fileEpic(f, own); if (e !== undefined) count.set(e, (count.get(e) ?? 0) + 1); }
    const [first, second] = [...count].sort((a, b) => b[1] - a[1]);
    return first && (!second || first[1] > second[1]) ? first[0] : undefined;
}

/** The issues a pull request names (#n in its title or text), not itself, at most `most`. */
export function namedIssues(pr: { number: number; title: string; body: string | null }, most = 5): number[] {
    const found = new Set<number>();
    for (const m of `${pr.title}\n${pr.body ?? ''}`.matchAll(/(?<![\w&/])#(\d{1,7})(?!\d)/g)) {
        const n = Number(m[1]);
        if (n !== pr.number) found.add(n);
    }
    return [...found].slice(0, most);
}

/** "Del av #12" or "Önskat i #12" on a line of its own in an issue's text: it is a part of #12. */
export const parentOf = (body: string | null): number | undefined => epicLineOf(body) ?? partOf(body);

/** Does the pull request already say which epic it is part of (the board's own line, `Del av #n`)?
 *  Then it is left alone. Not a wish's `Önskat i #n`: that names a wish, not an epic. */
export const hasEpic = (body: string | null) => epicLineOf(body) !== undefined;

/** How the pull request's epic was found, for the line. */
export type EpicReason = 'issue' | 'files';

/** The note after the line (`withEpic`), so that anyone sees it was set automatically. */
export const epicNote = (reason: EpicReason) => `satt automatiskt, ${reason === 'issue' ? 'samma epic som issuet' : 'efter vilka filer som ändrats'}: ändra raden om det blev fel`;

/** Which epic: the one the named issues are part of (the first that is an open epic), else the files'. */
export function pickEpic(issueParents: (number | undefined)[], files: string[], epics: Set<number>, own: Record<number, string[]> = {}): { epic: number; reason: EpicReason } | undefined {
    const fromIssue = issueParents.find((p) => p !== undefined && epics.has(p));
    if (fromIssue !== undefined) return { epic: fromIssue, reason: 'issue' };
    const fromFiles = epicOfFiles(files, own);
    return fromFiles !== undefined && epics.has(fromFiles) ? { epic: fromFiles, reason: 'files' } : undefined;
}
