// Where one fishes (Fiske.tsx, player/Player.tsx): the outer end of each bathing place's jetty
// (swim/places.ts), facing out over the water. Pure, tested in spots.test.ts.
import { BATHS } from '../swim/places.ts';
import { onJetty, over, type Jetty } from '../swim/jetty.ts';

/** `x, z`: where one stands; `yaw`: the way one faces (out over the water); `deck`: the deck it is on. */
export type Spot = { id: string; name: string; x: number; z: number; yaw: number; deck: Jetty };
/** One stands this far in from the end (m), and is offered to fish this near to the spot. */
export const IN = 0.7, REACH = 2.6;
/** The float lands this far out in front (m). */
export const CAST = 10;

/** The deck of each jetty that reaches farthest from where it begins on land, and its end. */
export const SPOTS: readonly Spot[] = BATHS.map((b) => {
    const land = b.decks[0]!;
    let best = land, far = -1;
    for (const d of b.decks) {
        const [x, z] = onJetty(d, d.len, 0), k = Math.hypot(x - land.x, z - land.z);
        if (k > far) { far = k; best = d; }
    }
    const [x, z] = onJetty(best, best.len - IN, 0);
    return { id: b.id, name: b.name, x, z, yaw: best.yaw, deck: best };
});

/** The spot one may fish from at (x, z), or null: near a jetty's end, on its deck. */
export function spotAt(x: number, z: number): Spot | null {
    for (const s of SPOTS) if (Math.hypot(x - s.x, z - s.z) <= REACH && over(s.deck, x, z, 0.3)) return s;
    return null;
}

/** Where the float lies, cast from (x, z) facing `yaw`. */
export const floatAt = (x: number, z: number, yaw: number): [number, number] => [x - Math.sin(yaw) * CAST, z - Math.cos(yaw) * CAST];
