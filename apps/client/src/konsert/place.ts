// Where the concert's stage stands: a trailer on the lawn of the park by Södra Parkgatan (Älmhult), its side open to the
// east, along the lawn and away from the houses. Pure, tested on the park as it is. A guess: there is no stage in life.

/** The middle of the trailer, and the way its front faces (as a player's yaw: forward is (-sin, -cos)). */
export const STAGE = { x: 266.4, z: 11.5, yaw: -Math.PI / 2 - 0.12 };
/** The deck: its width, depth and height (m); the dance floor laid before it: how deep, and as wide as the deck. */
export const DECK = { w: 6.6, d: 3.6, h: 0.95 }, FLOOR = 4;

/** A point `right` m to the right of the stage's middle as the band sees it, `ahead` m out from its middle, in the world. */
export function fromStage(right: number, ahead: number): { x: number; z: number } {
    const s = Math.sin(STAGE.yaw), c = Math.cos(STAGE.yaw);
    return { x: STAGE.x + c * right - s * ahead, z: STAGE.z - s * right - c * ahead };
}
/** The same the other way: where a point of the world is from the stage. */
export function toStage(x: number, z: number): { right: number; ahead: number } {
    const dx = x - STAGE.x, dz = z - STAGE.z, s = Math.sin(STAGE.yaw), c = Math.cos(STAGE.yaw);
    return { right: dx * c - dz * s, ahead: -dx * s - dz * c };
}
/** On the dance floor, or just before it: where one can dance along. */
export const byFloor = (x: number, z: number) => { const p = toStage(x, z); return Math.abs(p.right) < DECK.w / 2 + 1.5 && p.ahead > DECK.d / 2 && p.ahead < DECK.d / 2 + FLOOR + 3; };

/** Where the stage itself is to stand: it doesn't roll in over somebody. */
export const onStageSpot = (x: number, z: number) => { const p = toStage(x, z); return Math.abs(p.right) < DECK.w / 2 + 1.5 && Math.abs(p.ahead) < DECK.d / 2 + 0.6; };

/** Where the townsfolk who come stand on the grass, behind the dance floor, each a little off the straight rows. */
export const CROWD: { x: number; z: number }[] = Array.from({ length: 12 }, (_, i) => {
    const row = Math.floor(i / 4), k = i % 4;
    return fromStage((k - 1.5) * 1.55 + (row % 2 ? 0.6 : -0.1) + 0.25 * Math.sin(i * 2.3), DECK.d / 2 + FLOOR + 1 + row * 1.5 + 0.3 * Math.cos(i * 1.7));
});
/** Where the sign about the next one stands, by the park's path, and the way its board faces. */
export const SIGN = { ...fromStage(-4.9, 3.4), yaw: STAGE.yaw + 0.5 };
/** Where the map's mark lands one: behind the crowd, facing the stage. */
export const LAND = { ...fromStage(-1, DECK.d / 2 + FLOOR + 6.5), yaw: STAGE.yaw + Math.PI };
