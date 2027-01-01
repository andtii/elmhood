// Every place in town where a game is played, in one list (docs/design/games.md): the boards
// (games.json), the bangolf courses' doors (minigolf/places.ts) and the arcades' doors. The town draws
// an entrance at each (Entrances.tsx), the map a marker, Alla spel a way there. Found by path like
// the rest: adding a board, a course or an arcade to a tile adds its entrance by itself.
import type { GenTile } from '@elmhood/town-kit';
import type { Board } from '@elmhood/protocol';
import { BOARDS, boardIcon } from './boards.ts';
import { COURSE_SPOTS } from '../minigolf/places.ts';
import type { ArcadeModule } from '../arcade/types.ts';
import { TRACKS } from '../elljus/track.ts';
import { PARADIS_PLACES } from '../paradis/places.ts';
import { BACK as FLYG } from '../flyg/portal.ts';
import { FRONT as FABRIK } from '../bmx/portal.ts';
import { DOOR as GYM } from '../gym/place.ts';

export type GameSpot = {
    id: string;
    /** what it is: a board's game, a bangolf course, an arcade */
    kind: Board['kind'] | 'arcade' | 'elljus' | 'paradis' | 'flyg' | 'bmx' | 'utegym';
    name: string;
    icon: string;
    /** the sign's colours: its ground and its letters */
    bg: string; ink: string;
    /** where the entrance stands, and the way it faces (forward is (−sin yaw, −cos yaw)) */
    x: number; z: number; yaw: number;
    /** the board, when it is one: its lobby opens at it */
    board?: string;
    /** where one stands to go in, facing it, when that isn't (x, z, yaw): a pub's street */
    out?: { x: number; z: number; yaw: number };
    /** the sign's second line, when it isn't the kind's own */
    note?: string;
    /** its sign stands to the left of the place as one faces it, not to the right: a tree hides it there */
    left?: boolean;
    /** shown only while the hills have snow, or only while they haven't (sledding/state.ts) */
    season?: 'snow' | 'bare';
};

/** Each game's colours, as its own lobby has them (lobby.tsx), for the signs and the map. */
const COLOURS: Record<string, [string, string]> = {
    boule: ['#3a5230', '#F2C14E'],
    discgolf: ['#1f4d3a', '#ffd45c'], minigolf: ['#3a2350', '#ff8fc4'], innebandy: ['#173b5c', '#7fd3ff'],
    fotboll: ['#1e4a24', '#ffffff'], badminton: ['#20283a', '#ffe27a'], kurragomma: ['#3b2a1a', '#ffb347'],
    pool: ['#123d2c', '#f2c14e'], basket: ['#3a1d0e', '#ff8a2b'], basketmatch: ['#33204a', '#ff9a4d'], bowling: ['#16224d', '#ffd23f'], pingis: ['#1f3f5e', '#ff8a3d'], arcade: ['#2a1640', '#5ef2ff'], elljus: ['#14344f', '#bfe8ff'],
    paradis: ['#1d3f5e', '#ffd45c'], flyg: ['#3a1f6b', '#ffb43c'], bmx: ['#1b1b1f', '#ff4f9a'], utegym: ['#1f4a3a', '#FFD45C'],
};
const colours = (k: string) => COLOURS[k] ?? ['#2E3A5C', '#F2C14E'];

/** The arcades' doors. An arcade's place comes from its building, which only its tile's data knows
 *  (too large to load for this), so the door is written here and `spots.test.ts` checks it against
 *  the tile's own arcade.ts: move the arcade and the test says where the door went. */
export const ARCADE_DOORS: { id: string; tile: string; name: string; x: number; z: number; yaw: number }[] = [
    { id: 'lokstallarna', tile: '-1_-2', name: 'Arkaden i Lokstallarna', x: -131.5, z: 409.3, yaw: 1.359 },
];
/** A table that stands outdoors (pingis in a park): its board is a place of its own, beside it. */
export const outdoorTable = (b: Board) => b.kind === 'pingis' || b.kind === 'boule';

/** The pubs (and the sports hall's basket court) whose games stand at a table inside (a board with `table`): one place for the pub, at
 *  its street door, facing it, and a spot before it on the street (`out`, as its hall's `out` in the
 *  tile's halls.ts: `spots.test.ts` checks it, and that every board with a table is here). Written
 *  here because the map must know it before the tile has loaded. */
export const TABLE_DOORS: { id: string; tile: string; name: string; boards: string[]; x: number; z: number; out: { x: number; z: number; yaw: number } }[] = [
    { id: 'blackbird', tile: '+0_+1', name: 'Blackbird', boards: ['blackbird-pool'], x: 264.17, z: -313.27, out: { x: 266.31, z: -312.44, yaw: 1.202 } },
    { id: 'oakvalley', tile: '-8_+1', name: 'OakValley bowling', boards: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `oakvalley-${n}`), x: -1951, z: -311, out: { x: -1948.6, z: -311, yaw: 1.571 } },
    { id: 'two-guys', tile: '+1_+1', name: 'Two Guys', boards: ['two-guys-pool', 'two-guys-shuffleboard'], x: 287.1, z: -296.36, out: { x: 284.23, z: -296.69, yaw: -1.932 } },
    { id: 'haganas-sporthall', tile: '+4_+0', name: 'Haganäs sporthall', boards: ['haganas-basket'], x: 1108.83, z: -115.41, out: { x: 1109.26, z: -117.87, yaw: 2.969 } },
];
const arcadeTiles = import.meta.glob<ArcadeModule['arcade']>('../../../../town/tiles/*/arcade.ts', { import: 'arcade' });
/** Whether a tile has an arcade.ts: the arcade doors above must name exactly those. */
export const arcadeTileIds = () => Object.keys(arcadeTiles).map((p) => p.match(/tiles\/([^/]+)\/arcade\.ts$/)?.[1] ?? '');
export type { GenTile };

/** The boards whose sign stands to the left (`left`). */
const LEFT: ReadonlySet<string> = new Set(['kurragomma-torget']);

function fromBoard(b: Board): GameSpot {
    const [bg, ink] = colours(b.kind);
    return { id: b.id, kind: b.kind, name: b.name, icon: boardIcon(b), bg, ink, x: b.x, z: b.z, yaw: 0, board: b.id, left: LEFT.has(b.id) || undefined };
}

/** Every game's place. Bangolf's board stands for nothing of its own: its course's door does. */
export function gameSpots(boards: Board[] = BOARDS): GameSpot[] {
    // a game at a table in a pub: the pub's street door stands for its tables (one place a pub)
    const atDoor = (b: Board) => (b.table && !outdoorTable(b) ? TABLE_DOORS.find((d) => d.boards.includes(b.id)) : undefined);
    const out: GameSpot[] = boards.filter((b) => b.kind !== 'minigolf' && !atDoor(b)).map(fromBoard);
    for (const d of TABLE_DOORS) {
        const first = boards.find((b) => atDoor(b) === d);
        if (!first) continue;   // its tile isn't in the town yet
        const [bg, ink] = colours(first.kind);
        out.push({ id: `pub-${d.id}`, kind: first.kind, name: d.name, icon: boardIcon(first), bg, ink, x: d.x, z: d.z, yaw: d.out.yaw, out: d.out });
    }
    const [mbg, mink] = colours('minigolf');
    for (const c of COURSE_SPOTS) out.push({ id: c.id, kind: 'minigolf', name: c.name, icon: '⛳', bg: mbg, ink: mink, x: c.x, z: c.z, yaw: c.yaw });
    const [abg, aink] = colours('arcade');
    for (const a of ARCADE_DOORS) out.push({ id: a.id, kind: 'arcade', name: a.name, icon: '🕹️', bg: abg, ink: aink, x: a.x, z: a.z, yaw: a.yaw });
    // the lit tracks: their start, facing the way they run (skiing in winter, jogging otherwise)
    const [ebg, eink] = colours('elljus');
    for (const t of TRACKS) {
        const [x, z, x1, z1] = t.pts;
        out.push({ id: `elljus-${t.id}`, kind: 'elljus', name: `${t.name}: skidor & löpning`, icon: '⛷️', bg: ebg, ink: eink, x, z, yaw: Math.atan2(-(x1 - x), -(z1 - z)) });
    }
    // Paradisbacken's foot: the bicycles and BMXes, the pulkor and the lift (paradis/places.ts)
    const [pbg, pink] = colours('paradis');
    for (const p of PARADIS_PLACES) out.push({ ...p, kind: 'paradis', bg: pbg, ink: pink });
    // the portal to the flying game (flyg/): one stands before it, facing it
    const [fbg, fink] = colours('flyg');
    out.push({ id: 'flyg', kind: 'flyg', name: 'Kantarellen', icon: '🚀', note: 'Flyg över hela kommunen', bg: fbg, ink: fink, x: FLYG.x, z: FLYG.z, yaw: 0 });
    // the old furniture factory in Diö, BMX inside (bmx/): one stands before its door, facing it
    const [xbg, xink] = colours('bmx');
    out.push({ id: 'bmx', kind: 'bmx', name: 'Fabriken i Diö', icon: '🚲', note: 'BMX på fyra våningar', bg: xbg, ink: xink, x: FABRIK.x, z: FABRIK.z, yaw: FABRIK.yaw });
    // the outdoor gym (gym/): one stands before its frame, facing it
    const [gbg, gink] = colours('utegym');
    out.push({ id: 'utegym', kind: 'utegym', name: 'Utegymmet', icon: '💪', note: 'Fyra stationer, två minuter', bg: gbg, ink: gink, x: GYM.x, z: GYM.z, yaw: GYM.yaw });
    return out;
}

/** Where a place's entrance stands, facing the game: a pub's on the street before its door
 *  (`out`), never at a table inside; the others where the game starts. */
export const entranceAt = (s: GameSpot): { x: number; z: number; yaw: number } => s.out ?? { x: s.x, z: s.z, yaw: s.yaw };

export const GAME_SPOTS: GameSpot[] = gameSpots();
