// A building as the mid layer has it (midblocks.ts): boxes that together have its own outline, height and colours, so nothing is seen to
// change when its tile comes. An L is two boxes, a hall has its higher part, elements of concrete under sheet metal are a box of their own,
// and a wall is as dark as its windows make it from afar. Pure, tested.
import { FacadeStyle, coloursOf, cutRects, facadeStyle, houseLook, isHouse, plainStyle, raisedOf, roofParts, type GenBuilding } from '../../packages/town-kit/src/index.ts';
import { roofTint, type MidBuilding } from '../../apps/client/src/world/mid/format.ts';

type RGB = [number, number, number];
/** (three.js' own: the tools don't have it by name) */
type Color = ReturnType<typeof coloursOf>['wall'];
const bytes = (c: Color): RGB => { const h = c.getHex(); return [h >> 16, (h >> 8) & 255, h & 255]; };

/** How much of a wall is glass, by what the building is, and how glass looks from afar: the sky in it, and the dark behind. */
const GLASS: Partial<Record<number, number>> = { [FacadeStyle.House]: 0.12, [FacadeStyle.BrickHouse]: 0.12, [FacadeStyle.Apartments]: 0.2, [FacadeStyle.Shop]: 0.4, [FacadeStyle.Office]: 0.38, [FacadeStyle.Industrial]: 0.06, [FacadeStyle.Church]: 0.1 };
const PANE = 0x3b434a;
/** The shade under the eaves and the dirt by the ground (building-material.ts), over a whole wall: as measured in pictures of the same halls near and far. */
const SHADE = 0.88;
export const wallAfar = (wall: Color, style: number): Color => wall.clone().lerp(wall.clone().setHex(PANE), GLASS[style] ?? 0).multiplyScalar(SHADE);

/** A piece of an outline so small (m²), or so small a part of it, isn't seen. */
const LEAST = 14, SHARE = 0.03, MOST = 8;
/** An outline fills so much of its box when one box is enough. */
const BOX = 0.95;

const CANOPIES = new Set(['roof', 'carport']);
const HIPPED = new Set(['hipped', 'mansard', 'pyramidal', 'half_hipped', 'half-hipped']);

/** Its boxes, the largest first; none when it is too small to see from afar. */
export function midShapes(b: GenBuilding): MidBuilding[] {
    const { cx, cz, angle, len, wid } = b.obb;
    if (len * wid < 12 || !(b.height > 0)) return [];
    const { wall, roof } = coloursOf(b), style = plainStyle(isHouse(b) ? houseLook(b).style : facadeStyle(b)), tint = roofTint(...bytes(roof)), rgb = bytes(wallAfar(wall, style));
    // (a roof on posts: one sees in under it)
    if (CANOPIES.has(b.kind)) return [{ cx, cz, angle, len, wid, base: b.base + b.height, height: 0.1, roof: 0, roofH: 0, rgb: bytes(roof), tint }];
    const c = Math.cos(angle), s = Math.sin(angle), at = (u: number, v: number) => ({ cx: cx + u * c - v * s, cz: cz + u * s + v * c });
    const box = { angle, base: b.base, height: b.height, rgb, tint }, whole = { ...box, cx, cz, len, wid };
    const out: MidBuilding[] = [], pitched = b.roof.height > 0, hip = HIPPED.has(b.roof.shape);
    const parts = pitched && !hip && b.rect < BOX ? roofParts(b) : null, rects = !pitched && b.rect < BOX ? cutRects(b.footprint.map(([x, z]) => [(x - cx) * c + (z - cz) * s, -(x - cx) * s + (z - cz) * c])) : null;
    if (parts && parts.length > 1) for (const p of parts) {
        const m = (p.u0 + p.u1) / 2;
        out.push({ ...box, cx: p.cx + m * Math.cos(p.angle), cz: p.cz + m * Math.sin(p.angle), angle: p.angle, len: p.u1 - p.u0, wid: 2 * p.W, roof: 1, roofH: p.h });
    } else if (rects) for (const r of rects) out.push({ ...box, ...at((r.u0 + r.u1) / 2, (r.v0 + r.v1) / 2), len: r.u1 - r.u0, wid: r.v1 - r.v0, roof: 0, roofH: 0 });
    else {
        // (an outline too odd to cut is a box with as much ground as it has)
        const k = pitched || b.rect >= BOX ? 1 : Math.sqrt(Math.max(0.4, b.rect));
        out.push({ ...whole, len: len * k, wid: wid * k, roof: !pitched ? 0 : hip ? 2 : 1, roofH: pitched ? Math.min(b.roof.height, wid * 0.6) : 0 });
    }
    const all = out.reduce((n, o) => n + o.len * o.wid, 0), kept = out.sort((p, q) => q.len * q.wid - p.len * p.wid).filter((o, i) => !i || i < MOST && o.len * o.wid > Math.max(LEAST, all * SHARE));
    // concrete elements up to the high windows: the wall is another colour there
    const low = b.lower?.of === 'panels' && b.lower.h > 2 ? b.lower : null, grey = low && bytes(wall.clone().set(low.colour).multiplyScalar(SHADE));
    const tall = kept.flatMap((o): MidBuilding[] => (low ? [{ ...o, height: low.h, roof: 0, roofH: 0, rgb: grey! }, { ...o, base: b.base + low.h, height: b.height - low.h }] : [o]));
    const high = raisedOf(b);
    if (high) tall.push({ ...box, ...at((high.u[0] + high.u[1]) / 2, (high.v[0] + high.v[1]) / 2), len: high.u[1] - high.u[0], wid: high.v[1] - high.v[0], base: b.base + b.height, height: high.up, roof: 0, roofH: 0 });
    // (all but the first go with it; those on the ground begin a little under it, as that one does)
    return tall.map((o, i) => (!i ? o : { ...o, more: true, ...(o.base === b.base && { base: o.base - 0.5, height: o.height + 0.5 }) }));
}
