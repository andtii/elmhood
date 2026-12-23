// How the graffiti wall's stencils look (their names and order: STENCILS in packages/protocol/src/
// graffiti.ts): each an outline in a box from -50 to 50, x to the right and y down, with its holes (eyes,
// a wing's spots) as outlines of their own, painted by the even-odd rule. Only M, L, Q, C and Z. A new one
// must be compact: no circle, bar, arrow or cross that could become something else beside another
// (docs/design/graffiti.md); stencils.test.ts measures them. Pure.
import { STENCILS, TAG_COLOURS, TAG_GRID, TAG_SIZES, TAG_TURNS, type TagPart } from '@elmhood/protocol';

/** A ring round the middle whose distance goes by the angle (0 up, clockwise), as an outline. */
function polar(r: (a: number) => number, n: number): string {
    const pts = Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2, d = r(a);
        return `${(Math.sin(a) * d).toFixed(1)} ${(-Math.cos(a) * d).toFixed(1)}`;
    });
    return `M${pts.join('L')}Z`;
}
const petals = (n: number, from: number, to: number) => polar((a) => from + (to - from) * Math.sqrt(Math.abs(Math.cos((a * n) / 2))), 90);
/** A small hole, rounder than square. */
const eye = (x: number, y: number, r: number) => `M${x - r} ${y}Q${x - r} ${y - r} ${x} ${y - r}Q${x + r} ${y - r} ${x + r} ${y}Q${x + r} ${y + r} ${x} ${y + r}Q${x - r} ${y + r} ${x - r} ${y}Z`;

const SHAPES: Record<(typeof STENCILS)[number], string> = {
    stjärna: `M0 -48L14 -17L47 -14L22 8L30 41L0 24L-30 41L-22 8L-47 -14L-14 -17Z`,
    hjärta: 'M0 43C-20 24 -47 7 -47 -17C-47 -45 -10 -48 0 -21C10 -48 47 -45 47 -17C47 7 20 24 0 43Z',
    blomma: petals(5, 20, 47) + eye(0, 0, 11),
    moln: 'M-28 30C-52 32 -54 2 -34 -2C-36 -24 -12 -36 0 -22C10 -40 38 -32 34 -8C54 -4 52 32 28 30C22 40 8 40 2 32C-6 42 -22 40 -28 30Z',
    fjäril: `M0 -14C10 -42 46 -48 47 -22C48 -4 34 4 20 6C38 10 40 38 20 40C8 41 3 26 0 16C-3 26 -8 41 -20 40C-40 38 -38 10 -20 6C-34 4 -48 -4 -47 -22C-46 -48 -10 -42 0 -14Z${eye(28, -21, 7)}${eye(-28, -21, 7)}`,
    löv: 'M0 -48L9 -29L22 -35L19 -14L44 -20L36 -4L47 5L24 19L27 28L5 25L6 46L-6 46L-5 25L-27 28L-24 19L-47 5L-36 -4L-44 -20L-19 -14L-22 -35L-9 -29Z',
    krona: `M-34 32Q-41 6 -47 -22Q-34 -14 -24 -4Q-12 -18 0 -38Q12 -18 24 -4Q34 -14 47 -22Q41 6 34 32Q0 44 -34 32Z${eye(-20, 17, 5)}${eye(0, 20, 6)}${eye(20, 17, 5)}`,
    färgklick: polar((a) => 33 + 6 * Math.sin(a * 7 + 1) + 6 * Math.sin(a * 3 + 2), 90),
    älg: `M-15 -10Q-40 -8 -47 -36Q-39 -34 -37 -26Q-36 -40 -30 -45Q-25 -36 -25 -27Q-20 -36 -14 -38Q-10 -26 -9 -19L9 -19Q10 -26 14 -38Q20 -36 25 -27Q25 -36 30 -45Q36 -40 37 -26Q39 -34 47 -36Q40 -8 15 -10Q30 -9 33 0Q24 6 16 3Q15 16 19 28Q19 44 0 45Q-19 44 -19 28Q-15 16 -16 3Q-24 6 -33 0Q-30 -9 -15 -10Z${eye(-7, 0, 3.5)}${eye(7, 0, 3.5)}${eye(-7, 32, 3)}${eye(7, 32, 3)}`,
    katt: `M-40 -44Q-24 -40 -14 -28Q0 -32 14 -28Q24 -40 40 -44Q44 -24 42 -4Q44 34 0 40Q-44 34 -42 -4Q-44 -24 -40 -44Z${eye(-18, -4, 7)}${eye(18, -4, 7)}M-7 12L7 12L0 21Z`,
    fisk: `M-46 2C-38 -36 2 -44 20 -12Q32 -28 47 -34Q46 -12 34 1Q46 14 47 36Q32 30 20 16C2 46 -38 40 -46 2Z${eye(-25, -3, 5)}`,
    groda: `M-22 -20Q-34 -44 -12 -42Q-1 -40 0 -28Q1 -40 12 -42Q34 -44 22 -20Q46 -10 46 10Q44 38 0 38Q-44 38 -46 10Q-46 -10 -22 -20ZM-28 12Q0 28 28 12Q0 20 -28 12Z${eye(-14, -31, 5)}${eye(14, -31, 5)}`,
};
/** Each stencil's outline, by its number. */
export const OUTLINES: readonly string[] = STENCILS.map((n) => SHAPES[n]);

/** Where a part's middle is in its tag (0..1 across and down), its size there and its lean (rad): it never reaches over the tag's edge. */
export function placed(p: TagPart): { x: number; y: number; size: number; turn: number } {
    const size = TAG_SIZES[p.z]!, at = (g: number) => EDGE * size + (g / (TAG_GRID - 1)) * (1 - 2 * EDGE * size);
    return { x: at(p.x), y: at(p.y), size, turn: (TAG_TURNS[p.t]! * Math.PI) / 180 };
}
/** A blocked player's tag, on the page of whoever blocked them. */
export const BLOCKED_PAINT = '#8f8d87';
/** How far a leaning stencil reaches from its middle, in its own size. */
export const EDGE = 0.62;

/** The place on the grid nearest to (x, y) in a tag (0..1), for a stencil of size `z`. */
export function gridAt(x: number, y: number, z: number): { x: number; y: number } {
    const m = EDGE * TAG_SIZES[z]!, to = (v: number) => Math.max(0, Math.min(TAG_GRID - 1, Math.round(((v - m) / (1 - 2 * m)) * (TAG_GRID - 1))));
    return { x: to(x), y: to(y) };
}

let paths: Path2D[] | null = null;
/** Paints a tag in the square (0, 0) to (size, size), `strength` strong (0..1): each stencil with the soft edge of a spray can. */
export function paintTag(g: CanvasRenderingContext2D, parts: readonly TagPart[], size: number, strength = 1, colour?: string) {
    paths ??= OUTLINES.map((d) => new Path2D(d));
    for (const p of parts) {
        const at = placed(p), k = (at.size * size) / 100;
        g.save();
        g.translate(at.x * size, at.y * size); g.rotate(at.turn); g.scale(k, k);
        g.fillStyle = g.shadowColor = colour ?? TAG_COLOURS[p.c]!;
        g.globalAlpha = strength;
        g.shadowBlur = 7 * k;
        g.fill(paths[p.s]!, 'evenodd');
        g.restore();
    }
}
