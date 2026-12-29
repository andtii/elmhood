// A big stone out in the water at a bathing place (pure, tested): a block of granite the ice left, with two lower blocks against
// it on the landward side, so one can hop up them to its top. Which there are: places.ts.
import { Color, IcosahedronGeometry } from 'three';
import { MeshBuilder, placeChance, type V3 } from '@elmhood/town-kit';

/** `x`, `z`: its middle; `r`: half as wide as it is (m); `h`: its top over the water (m); `to`: the way to the land, where
 *  the lower blocks lie (a yaw, as a player who walks that way faces). */
export type Stone = { x: number; z: number; r: number; h: number; to: number };

const GREY = new Color('#8b8680'), PINK = new Color('#9d8c82'), LICHEN = new Color('#a9ab97'), WET = new Color('#4d4b47');
/** So far over the water it is dark and wet (m). */
const SPLASH = 0.16;

/** One block, rounded where the ice wore it and flat where it broke: a ball cut by planes. Its top is flat, `top` over the water. */
function block(m: MeshBuilder, x: number, z: number, r: number, level: number, top: number, bottom: number, salt: number) {
    const chance = (k: number) => placeChance(x, z, salt * 40 + k), mid = (top + bottom) / 2, half = (top - bottom) / 2;
    const cuts = Array.from({ length: 11 }, (_, i) => {
        const a = ((i + chance(i) * 0.8) / 11) * Math.PI * 2 * 3, up = -0.25 + 0.95 * chance(i + 12), s = Math.sqrt(1 - up * up);
        return [Math.cos(a) * s, up, Math.sin(a) * s, 0.8 + 0.14 * chance(i + 24)] as const;
    });
    const g = new IcosahedronGeometry(1, 9), p = g.getAttribute('position'), pts: V3[] = [], tone: Color[] = [];
    for (let i = 0; i < p.count; i++) {
        const u = p.getX(i), v = p.getY(i), w = p.getZ(i);
        let k = 1;
        for (const [a, b, c, d] of cuts) { const n = u * a + v * b + w * c; if (n * k > d) k = d / n; }
        // (the top and the bottom are cut last, so it is as high as it says)
        if (Math.abs(v) * k > 0.78) k = 0.78 / Math.abs(v);
        k *= 1 + 0.012 * Math.sin(u * 9 + salt) * Math.sin(w * 11 + v * 7) * (1 - Math.abs(v));
        const at: V3 = [x + u * k * r, mid + (v * k / 0.78) * half, z + w * k * r];
        const over = at[1] - level, fleck = placeChance(Math.round(at[0] * 40), Math.round(at[2] * 40), Math.round(at[1] * 40));
        const patch = 0.5 + 0.5 * Math.sin(at[0] * 2.1 + salt) * Math.sin(at[2] * 1.7 + at[1] * 2.3);
        const c = GREY.clone().lerp(PINK, patch * 0.7).multiplyScalar(0.88 + 0.2 * fleck);
        if (v > 0.3) c.lerp(LICHEN, Math.max(0, patch - 0.45) * 1.1);
        tone.push(c.lerp(WET, over < SPLASH ? 0.85 : Math.max(0, 0.85 - (over - SPLASH) * 5)));
        pts.push(at);
    }
    for (let i = 0; i < pts.length; i += 3) {
        const c = tone[i]!.clone().add(tone[i + 1]!).add(tone[i + 2]!).multiplyScalar(1 / 3);
        m.tri(pts[i]!, pts[i + 1]!, pts[i + 2]!, c, [p.getX(i), p.getY(i), p.getZ(i)]);
    }
    g.dispose();
}

/** The steps up to it: how far out from its middle (of `r`), how wide (of `r`), how high (of `h`). */
export const STEPS = [[1.25, 0.6, 0.3], [0.78, 0.62, 0.64]] as const;

/** The stone in water at `level` with its bottom at `ground`, into `m`. */
export function stone(m: MeshBuilder, s: Stone, level: number, ground: number) {
    const foot = ground - 0.6;
    block(m, s.x, s.z, s.r, level, level + s.h, foot, 1);
    STEPS.forEach(([out, wide, high], i) => {
        const a = s.to + (i ? 0.25 : -0.15);
        block(m, s.x - Math.sin(a) * s.r * out, s.z - Math.cos(a) * s.r * out, s.r * wide, level, level + s.h * high, foot, i + 2);
    });
}
