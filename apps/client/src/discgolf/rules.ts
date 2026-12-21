// The disc golf HUD's rules, apart from its drawing (GolfHud.tsx, guide.ts): what a pull of the disc
// means, what a result is called, what has happened between two cards from the server, whose turn the
// top of the screen tells of, and where a sign stands on the screen for something in the world.
import { GOLF_REACH, MISSED, type GolfCard } from '@elmhood/protocol';

// Stand within a step of a landed disc. Leave room on the tee, with a metre
// inside the server limit for the hand and network delay.
export const throwReach = (tee: boolean) => tee ? GOLF_REACH - 1 : 0.9;

// The approach circle reaches past the mat and its sign. Centre only on entry,
// leaving the player free to adjust their stance afterwards.
export function throwPosition(tee: boolean, distance: number, ready: boolean) {
    if (distance > throwReach(tee)) return 'walk';
    return tee && !ready && distance > 0.05 ? 'centre' : 'aim';
}

/** How far (px) the disc is pulled back for 100 % power, and sideways for the most angle. */
export const PULL = 130, SIDE = 90;
/** A pull shorter than this (of full power) is taken back: nothing is thrown. */
export const LEAST = 0.08;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** How far a pull from `y0` can be for 100 % on a screen `h` high: shorter where there is little room under the disc. */
export const pullRoom = (y0: number, h: number) => clamp((h - y0 - 12) / 1.1, 50, PULL);

/** A pull of (dx, dy) px from where the disc lay: how hard (0..`over`) and at what angle (radians).
 *  Like a slingshot the disc goes the other way: pulled to the right it curves left (+). */
export function pullOf(dx: number, dy: number, full: number, over: number, tiltMax: number): { power: number; tilt: number } {
    return { power: clamp(dy / full, 0, over), tilt: clamp(dx / SIDE, -1, 1) * tiltMax };
}

/** "Birdie", "Par", "Bogey"… */
export function resultWord(strokes: number, par: number): string {
    if (strokes === 1) return 'Hole in one';
    const d = strokes - par;
    const words: Record<string, string> = { '-3': 'Albatross', '-2': 'Eagle', '-1': 'Birdie', 0: 'Par', 1: 'Bogey', 2: 'Dubbelbogey', 3: 'Trippelbogey' };
    return words[d] ?? `${d > 0 ? '+' : '−'}${Math.abs(d)}`;
}

/** "12,3 m" near by, "43 m" farther off. */
export const metres = (d: number, exact = false) => `${exact && d < 20 ? d.toFixed(1).replace('.', ',') : Math.round(d)} m`;

/** "Annas", but "Klas" and "Max". */
export const genitive = (name: string) => (/[sxz]$/i.test(name) ? name : `${name}s`);

/** "Anna", "Anna och Erik", "Anna, Erik och Maja". */
export const names = (list: readonly string[]) => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} och ${list[list.length - 1]}`);

/** What happened between two cards of the same round. */
export type GolfEvent =
    /** a throw of `id` is over: in the basket, or lying; with a penalty stroke */
    | { kind: 'landed'; id: number; name: string; in: boolean; strokes: number; penalty: boolean; x: number; z: number }
    | { kind: 'away' | 'back'; id: number; name: string }
    /** hole `hole` (its index) is over for everyone */
    | { kind: 'hole'; hole: number }
    | { kind: 'turn'; id: number };

export function golfEvents(old: GolfCard | null, now: GolfCard): GolfEvent[] {
    if (!old || old.game !== now.game) return [];
    const out: GolfEvent[] = [], k = old.hole;
    const f = old.flight, p = f && !now.flight && now.players.find((q) => q.id === f.id);
    if (f && p) {
        const before = old.players.find((q) => q.id === f.id), strokes = p.strokes[k] ?? 0;
        // everyone is in when the hole is over, and the card already stands on the next one
        out.push({ kind: 'landed', id: p.id, name: p.name, in: p.done || now.hole !== k || now.over, strokes, penalty: strokes > (before?.strokes[k] ?? 0), x: p.x, z: p.z });
    }
    for (const q of now.players) {
        const was = old.players.find((o) => o.id === q.id);
        if (was && !!was.away !== !!q.away) out.push({ kind: q.away ? 'away' : 'back', id: q.id, name: q.name });
    }
    if (now.hole !== k || (now.over && !old.over)) out.push({ kind: 'hole', hole: k });
    if (!now.over && !now.flight && (now.turn !== old.turn || now.hole !== k || !!f)) out.push({ kind: 'turn', id: now.turn });
    return out;
}

export type HoleRow = { id: number; name: string; strokes: number; word: string; total: number };

/** Everyone's result on hole `k`, the best first, with how they stand against par after it. */
export function holeRows(c: GolfCard, k: number, pars: readonly number[]): HoleRow[] {
    return c.players.filter((p) => (p.strokes[k] ?? 0) > 0)
        .map((p) => ({
            id: p.id, name: p.name, strokes: p.strokes[k]!, word: resultWord(p.strokes[k]!, pars[k] ?? 3),
            total: p.strokes.reduce((s, n, i) => (i <= k && n !== MISSED && n > 0 ? s + n - (pars[i] ?? 3) : s), 0),
        }))
        .sort((a, b) => a.strokes - b.strokes || a.total - b.total);
}

/** The line at the top: whose turn it is, or the way to where I throw from next. */
export type Status =
    | { kind: 'own'; text: string; dist: number }
    | { kind: 'other'; text: string; id: number }
    | { kind: 'way'; text: string; dist: number; to: 'tee' | 'disc' }
    | { kind: 'note'; text: string };

/** `way`: where I throw from next when I am not there; `mode` as in store.ts. */
export function statusOf(c: GolfCard, myId: number, way: { to: '' | 'tee' | 'disc'; dist: number }, mode: string): Status | null {
    if (c.over || mode === 'pull' || mode === 'fly') return null;
    const mine = c.turn === myId && !c.flight, alone = c.players.length < 2;
    if (mine && !alone) return { kind: 'own', text: 'Din tur', dist: way.to ? way.dist : 0 };
    // on the way to the next tee the way there matters more than who throws first
    if (way.to && (alone || way.to === 'tee')) return { kind: 'way', text: way.to === 'disc' ? 'Din disc' : c.hole > 0 ? 'Nästa hål' : 'Utkastet', dist: way.dist, to: way.to };
    if (mine && !c.wind) return { kind: 'note', text: 'Känner efter vinden…' };
    if (alone) return null;
    const p = c.players.find((q) => q.id === (c.flight?.id ?? c.turn));
    return p && p.id !== myId ? { kind: 'other', text: `${genitive(p.name)} tur`, id: p.id } : null;
}

/** Degrees clockwise from where somebody at (x, z) looks (`yaw`, 0 north, + to the left) to (tx, tz), −180..180. */
export function bearing(x: number, z: number, yaw: number, tx: number, tz: number): number {
    const deg = ((Math.atan2(tx - x, -(tz - z)) + yaw) * 180) / Math.PI;
    return ((((deg + 180) % 360) + 360) % 360) - 180;
}

/** The room (px) a sign keeps from the edges of the screen. */
export type Room = { top: number; right: number; bottom: number; left: number };

/** Where a sign stands for a point of the world that is at (`nx`, `ny`) on the screen (−1..1, y up;
 *  `behind`: behind the camera) and `rel` degrees to the right of where I look: on it, or at the
 *  side to turn to (`edge`), half way up. `half`: half the sign's width. */
export function signSpot(nx: number, ny: number, behind: boolean, rel: number, w: number, h: number, half: number, room: Room): { x: number; y: number; edge: '' | 'left' | 'right' } {
    const x = ((nx + 1) / 2) * w, y = ((1 - ny) / 2) * h;
    if (behind || x < 0 || x > w) {
        const right = rel >= 0;
        return { x: right ? w - room.right - half : room.left + half, y: h * 0.45, edge: right ? 'right' : 'left' };
    }
    return { x: clamp(x, room.left + half, w - room.right - half), y: clamp(y, room.top, h - room.bottom), edge: '' };
}
