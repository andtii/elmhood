// What kind of device this is, decided once at start: touch-first devices (phones, iPads) get
// touch controls and a lighter renderer (fewer pixels, smaller shadow map, nearer tile radius).
const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
// iPadOS reports itself as a Mac: tell it apart by its touch points
const iPad = /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;

/** A touch-first device: show the on-screen controls. */
export const TOUCH = coarse || iPad || /iPhone|iPad|Android/.test(navigator.userAgent);
/** A phone-sized screen (shortest side under 600 CSS px). */
export const PHONE = TOUCH && Math.min(screen.width, screen.height) < 600;
/** Render resolution cap: retina iPads would otherwise draw 4-5 M pixels a frame. */
export const DPR: [number, number] = TOUCH ? [1, PHONE ? 1.5 : 1.25] : [1, 2];
