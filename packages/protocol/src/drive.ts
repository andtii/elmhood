// A player who drives a car, as the others and the server's cars know it: by what they say they do.
// Written as plain TypeScript that the Velt server compiles too.

/** `anim` of a player in a car of their own (apps/client/src/taxi/). */
export const DRIVE_ANIM = 'drive';
/** ...with one of the townsfolk in the back seat. */
export const FARE_ANIM = 'taxi';
/** Whether somebody whose `anim` this is sits at the wheel. */
export function atWheel(anim: string): boolean {
  return anim == DRIVE_ANIM || anim == FARE_ANIM;
}
/** Half the length and width of such a car (m): what the town's cars stop for (packages/traffic). */
export const DRIVE_HALF_LEN = 2.35;
export const DRIVE_HALF_WID = 0.92;
