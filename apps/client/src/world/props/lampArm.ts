// The arm of a street lamp, from the top of its pole out over the street: its shape, for the model (furniture.ts) and for the birds that sit on it.
/** How far out the arm goes (m), and how thick it is. */
export const ARM_OUT = 1.6, ARM_R = 0.04;
/** The arm's middle over the pole's top, `t` (0..1) of the way out. */
export const armAt = (t: number) => Math.sin(t * Math.PI * 0.5) * 0.45 - t * t * 0.15;
