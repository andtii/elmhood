// Who walks round the station and Stortorget on hjältedagen (day.ts), and where each one is at a
// moment. Like the commuters and the deer, nobody is sent over the network: every client works out
// the same places from the server clock, so everybody sees the tyrant and the heroes in the same
// spot, doing the same trick. Pure, tested.
//
// Each one walks a loop of their own (world metres, clear of the buildings by 3 m or more, checked
// in cast.test.ts) and stops every `every` seconds for a trick of `trick` seconds.
import type { CostumeId } from '../kuller/costume.ts';

/** The tricks: green lightning from the hand, flying up and down, a stomp with a ring, a shield, a spin. */
export type Trick = 'zap' | 'fly' | 'stomp' | 'shield' | 'spin';

export interface Member {
    id: string;
    name: string;
    costume: CostumeId;
    /** the closed loop walked, [x, z] world metres */
    loop: [number, number][];
    /** walking speed, m/s */
    speed: number;
    trick: Trick;
    /** seconds walked between tricks */
    every: number;
    /** start offset along the loop, 0..1 */
    phase: number;
    /** a little taller or shorter than everybody else */
    scale: number;
}

const ring = (cx: number, cz: number, r: number, n: number): [number, number][] =>
    Array.from({ length: n }, (_, i) => [cx + r * Math.cos((i / n) * Math.PI * 2), cz + r * Math.sin((i / n) * Math.PI * 2)]);

export const CAST: Member[] = [
    { id: 'tyrann', name: 'Tyrannen', costume: 'tyrann', loop: [[52, -50], [88, -52], [140, -46], [146, -74], [90, -78], [52, -80]], speed: 1.0, trick: 'zap', every: 22, phase: 0, scale: 1.12 },
    { id: 'blixt', name: 'Blixten', costume: 'blixt', loop: [[90, -40], [106, -39], [106, -50], [90, -50]], speed: 1.7, trick: 'zap', every: 12, phase: 0.1, scale: 1 },
    { id: 'sjo', name: 'Sjöstjärnan', costume: 'sjo', loop: [[56, -44], [82, -44], [82, -50], [56, -50]], speed: 1.4, trick: 'fly', every: 16, phase: 0.5, scale: 1 },
    { id: 'falun', name: 'Falukraft', costume: 'falun', loop: [[92, -58], [112, -56], [114, -76], [92, -77]], speed: 1.3, trick: 'stomp', every: 14, phase: 0.3, scale: 1.06 },
    { id: 'mossa', name: 'Mossväktaren', costume: 'mossa', loop: [[56, -66], [80, -66], [80, -82], [56, -82]], speed: 1.2, trick: 'shield', every: 15, phase: 0.7, scale: 1 },
    { id: 'glod', name: 'Glöden', costume: 'glod', loop: [[128, -38], [165, -36], [168, -56], [140, -58]], speed: 1.5, trick: 'zap', every: 11, phase: 0.2, scale: 0.96 },
    { id: 'skymning', name: 'Skymningen', costume: 'skymning', loop: ring(58, -62, 8, 12), speed: 1.6, trick: 'spin', every: 10, phase: 0.6, scale: 0.94 },
];

/** How long a trick lasts, seconds. */
export const TRICK_S = 4;

export interface CastPose {
    x: number; z: number;
    /** facing, radians as the player's (0 = -z) */
    yaw: number;
    speed: number;
    /** the trick being done, or '' while walking */
    trick: Trick | '';
    /** seconds into the trick */
    trickT: number;
    /** the trick's count since the epoch: a steady seed for it */
    round: number;
}

const lengths = new WeakMap<Member, number[]>();
/** The loop's lengths: cumulative, the last one the whole loop. */
function cumulative(m: Member) {
    let c = lengths.get(m);
    if (c) return c;
    c = [0];
    for (let i = 0; i < m.loop.length; i++) {
        const a = m.loop[i]!, b = m.loop[(i + 1) % m.loop.length]!;
        c.push(c[c.length - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
    lengths.set(m, c);
    return c;
}

/** Where member `m` is at `now` (epoch ms, the server clock). */
export function castPose(m: Member, now: number, out: CastPose = { x: 0, z: 0, yaw: 0, speed: 0, trick: '', trickT: 0, round: 0 }): CastPose {
    const c = cumulative(m), total = c[c.length - 1]!;
    const cycle = m.every + TRICK_S, t = now / 1000;
    const round = Math.floor(t / cycle), into = t - round * cycle;
    const walked = round * m.every + Math.min(into, m.every);
    let s = (walked * m.speed + m.phase * total) % total;
    if (s < 0) s += total;
    let i = 0;
    while (i < m.loop.length - 1 && c[i + 1]! <= s) i++;
    const a = m.loop[i]!, b = m.loop[(i + 1) % m.loop.length]!, len = c[i + 1]! - c[i]! || 1, u = (s - c[i]!) / len;
    out.x = a[0] + (b[0] - a[0]) * u;
    out.z = a[1] + (b[1] - a[1]) * u;
    // facing the way it walks (yaw 0 faces -z)
    out.yaw = Math.atan2(-(b[0] - a[0]), -(b[1] - a[1]));
    const tricking = into >= m.every;
    out.trick = tricking ? m.trick : '';
    out.trickT = tricking ? into - m.every : 0;
    out.speed = tricking ? 0 : m.speed;
    out.round = round;
    return out;
}
