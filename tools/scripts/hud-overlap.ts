// The rule behind the `hud` step of the browser check (browser-check.ts): no two HUD pieces may
// overlap, and every piece must be inside the window. Pieces come from the page
// (apps/client/src/hud/boxes.ts via __elmhood.hud()). Pure, tested in hud-overlap.test.ts.

export type Box = { name: string; x: number; y: number; w: number; h: number };

/** How far two boxes may touch (CSS px) before it counts: shadows and rounding. */
export const TOLERANCE = 2;

/** What is wrong with these pieces in a window vw × vh, one line each; empty when all is well. */
export function hudProblems(boxes: Box[], vw: number, vh: number, tol = TOLERANCE): string[] {
    const out: string[] = [];
    const px = (v: number) => `${Math.round(v)}`;
    const at = (b: Box) => `${b.name} (${px(b.x)},${px(b.y)} ${px(b.w)}×${px(b.h)})`;
    for (const b of boxes) {
        const off = [
            b.x < -tol && `${px(-b.x)} px past the left edge`,
            b.y < -tol && `${px(-b.y)} px past the top edge`,
            b.x + b.w > vw + tol && `${px(b.x + b.w - vw)} px past the right edge`,
            b.y + b.h > vh + tol && `${px(b.y + b.h - vh)} px past the bottom edge`,
        ].filter(Boolean);
        if (off.length) out.push(`${at(b)} is ${off.join(' and ')}`);
    }
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i], b = boxes[j];
        const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
        const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
        if (ox > tol && oy > tol) out.push(`${at(a)} overlaps ${at(b)} by ${px(ox)}×${px(oy)} px`);
    }
    return out;
}
