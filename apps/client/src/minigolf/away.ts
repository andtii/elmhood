// When a course is let go of (Minigolf.tsx): the player is far from it. Pure, tested.

/** A course is made when the player is nearer than this (m), and let go of when they are farther than FAR:
 *  nothing ahead of time, nothing kept. */
export const NEAR = 120, FAR = 200;
/** `inside`: in its hall; `round`: in a round of bangolf; `playing`: its screen is still up. Whoever is far off when their round goes
 *  (jumped away, then left it) has the screen up still: that closes first, in the same tick, and the course goes in the next. */
export const letGo = (far: number, s: { inside: boolean; round: boolean; playing: boolean }): boolean => far > FAR && !s.inside && !s.round && !s.playing;
