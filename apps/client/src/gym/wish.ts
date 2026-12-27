// "Spela" in Alla spel (games/places.ts): one is taken to the gym, and the pass begins once one stands there.
const WAITS = 30_000;
let until = 0;
export const wishGym = () => { until = performance.now() + WAITS; };
/** Whether a pass was asked for from afar, once. */
export function takeWish(): boolean {
    const yes = performance.now() < until;
    until = 0;
    return yes;
}
