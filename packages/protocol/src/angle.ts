// Angles, for the page and the tools. (Not for the server: Velt has no sin or cos; a game's step
// has `turn` in packages/gamekit/src/num.ts.)

/** An angle (radians) the short way round: -PI..PI. */
export function wrapAngle(a: number): number { return Math.atan2(Math.sin(a), Math.cos(a)); }
