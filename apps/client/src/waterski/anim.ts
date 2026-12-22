// What the others are told of somebody on water skis: a player's `anim`, with a trick after it as on a trampoline
// (trampoline/tricks.ts), and in the water behind the boat.
export const SKI = 'wski', SKI_WAIT = 'wski-wait';
export const isWaterski = (anim: string) => anim.startsWith(SKI);
