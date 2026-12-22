// A touch screen held upright: the camera's view angle (three.js counts it top to bottom) is the
// desktop's 65°, which leaves a tall narrow slice of the town, about 41° across on a phone. Here the
// angle grows until the view is SIDE_MIN° across, up to TALL_MAX°, so a phone sees the street on
// both sides. Wider screens (and every desktop) keep the angle they have. Pure; Player.tsx applies it.

/** The desktop's view angle, top to bottom (Game.tsx's Canvas camera). */
export const BASE_FOV = 65;
/** How wide (°) an upright screen should see at least. */
export const SIDE_MIN = 55;
/** Never taller than this (°): beyond it the edges stretch. */
export const TALL_MAX = 85;

const rad = (d: number) => (d * Math.PI) / 180, deg = (r: number) => (r * 180) / Math.PI;

/** The view angle (top to bottom, °) for a screen `aspect` (width / height) wide. */
export function portraitFov(aspect: number, base = BASE_FOV): number {
    if (!(aspect > 0) || aspect >= 1) return base;
    const side = deg(2 * Math.atan(Math.tan(rad(base / 2)) * aspect));
    if (side >= SIDE_MIN) return base;
    const tall = deg(2 * Math.atan(Math.tan(rad(SIDE_MIN / 2)) / aspect));
    return Math.round(Math.min(TALL_MAX, Math.max(base, tall)) * 10) / 10;
}

/** One absolute angle for the town camera, independent of last frame or a photo pin. */
export function townFov(aspect: number, touch: boolean, lens: number) {
    return (touch ? portraitFov(aspect) : BASE_FOV) + lens;
}
