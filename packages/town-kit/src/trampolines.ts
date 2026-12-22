// The mats of the kit's trampolines (yard.ts). In the game one bounces on them and they give, so the client draws them
// itself (apps/client/src/trampoline/): while `take` is set, a trampoline hands it its mat instead of drawing it, as the
// hoops do their bicycles (bike-places.ts).

/** The middle of a mat; `y`: its height above the sea. */
export type TrampolineMat = { x: number; y: number; z: number };

export const trampolines: { take: ((m: TrampolineMat) => void) | null } = { take: null };
