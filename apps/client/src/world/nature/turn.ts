// When each tree turns and sheds, by its place: the same sum in the crowns' shader (materials.ts) and here, for what must know it (the leaves on the
// ground). An oak goes by its own clock: yellow-brown when the others are bare, and bare weeks after them. Whole numbers all through, so that every graphics card and the page come to the same: a sine of thousands of metres doesn't. Pure, tested.

/** GLSL: h1, h2 and h3 (0..1) of the tree at `at` (vec2, its x and z). */
export const TURN_GLSL = `uint hs = uint(int(floor(at.x * 8.0))) * 0x27d4eb2du ^ uint(int(floor(at.y * 8.0))) * 0x165667b1u;
            hs = (hs ^ (hs >> 15)) * 0x85ebca6bu; hs = (hs ^ (hs >> 13)) * 0xc2b2ae35u; hs ^= hs >> 16;
            float h1 = float(hs >> 16) / 65536.0, h2 = float((hs >> 8) & 255u) / 256.0, h3 = float(hs & 255u) / 256.0;`;

/** The same three for a tree at (x, z). */
export function turnOf(x: number, z: number): [h1: number, h2: number, h3: number] {
    // (a graphics card has a place in 32 bits)
    let h = Math.imul(Math.floor(Math.fround(x) * 8), 0x27d4eb2d) ^ Math.imul(Math.floor(Math.fround(z) * 8), 0x165667b1);
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); h = (h ^ (h >>> 16)) >>> 0;
    return [(h >>> 16) / 65536, ((h >>> 8) & 255) / 256, (h & 255) / 256];
}

/** The colours they turn to: up to which h3, and what of the leaf's own light each has. */
export const TURNED = [[0.45, 1.9, 1.35, 0.22], [0.75, 2, 0.95, 0.2], [0.9, 1.7, 0.5, 0.18], [1.01, 1.2, 1.05, 0.5], [2.01, 1.5, 0.88, 0.26]] as const;
/** An oak's `h3`: its own colour, the last of them. */
export const OAK_H3 = 2;
/** Which of them the tree at (x, z) turns to. */
export const colourOf = (x: number, z: number, oak = false) => { const h3 = oak ? OAK_H3 : turnOf(x, z)[2]; return TURNED.findIndex(([to]) => h3 < to); };

/** An oak's autumn goes by how dull the grass is, which begins in the middle of October and is done in the middle of December (0..0.85): how long after that the last begins to
 *  turn, and how long it takes; when the first is bare (8 November), and how long after it the last (6 December). */
const OAK_TURNS = [0.2, 0.3] as const, OAK_BARE = [0.38, 0.4] as const;
/** GLSL: the same for an oak, over `bare`, `turns` and `h3`. */
export const OAK_GLSL = `h3 = ${OAK_H3.toFixed(1)};
                if (uSeason.y > 0.0) { bare = step(h1 * ${OAK_BARE[1]} + ${OAK_BARE[0]}, uSeason.w); turns = smoothstep(h2 * ${OAK_TURNS[0]}, h2 * ${OAK_TURNS[0]} + ${OAK_TURNS[1]}, uSeason.w); }`;

const smooth = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Whether a leafy tree there is bare, and how far it has turned (0..1), when `leaves` of them have theirs and it is so far into `autumn` (sky/season.ts), as the shader has it. */
export function treeNow({ x, z, sp }: { x: number; z: number; sp?: string }, { leaves, autumn, dull }: { leaves: number; autumn: number; dull: number }): { bare: boolean; turned: number } {
    const [h1, h2] = turnOf(x, z);
    if (sp === 'oak' && autumn > 0) return { bare: dull >= Math.fround(h1 * OAK_BARE[1] + OAK_BARE[0]), turned: smooth(h2 * OAK_TURNS[0], h2 * OAK_TURNS[0] + OAK_TURNS[1], dull) };
    return { bare: leaves <= h1 * 0.98 + 0.01, turned: smooth(h2 * 0.55, h2 * 0.55 + 0.45, autumn) };
}
