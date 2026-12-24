// The doors hand-detailed buildings have built (Wall.door in hand.ts), and the shop windows by them (Wall.pane), so the client can open a
// shop's when somebody walks up to it (apps/client/src/places/doors.ts), and the pipeline can tell
// where the shops' doors are (tools/pipeline/src/hand-doors.ts). World coordinates.
import { COLD, litFrom, roomLight } from './window-light.ts';
import type { V3 } from './mesh-builder.ts';

export type HandDoor = {
  /** the middle of the threshold, just in front of the door leaf */
  x: number; y: number; z: number;
  /** out of the wall */
  nx: number; nz: number;
  w: number; h: number;
  double: boolean;
  /** how much of the leaf is glass, 0..1 */
  glazed: number;
  /** 0xrrggbb */
  colour: number;
  /** it leads into a room one can walk into: an opening without a leaf, which the client draws */
  way: boolean;
  /** the building's main door (DoorOptions.main) */
  main?: boolean;
};

/** By place: a building drawn again (its tile left and came back) replaces its own doors. */
export const handDoors = new Map<string, HandDoor>();

export function recordDoor(at: V3, n: V3, w: number, h: number, double: boolean, glazed: number, colour: number, way = false, main = false) {
  handDoors.set(`${at[0].toFixed(2)},${at[1].toFixed(2)},${at[2].toFixed(2)}`, { x: at[0], y: at[1], z: at[2], nx: n[0], nz: n[2], w, h, double, glazed, colour, way, ...(main ? { main } : {}) });
}

/** A large pane at the ground of a hand-detailed building, no home's: a shop's window, as a rule. Its middle at its lower edge, the way it
 *  faces, and how wide and high it is: where the light of an open shop falls out (apps/client/src/places/shopLamps.ts), and what one sees
 *  the shop through (paneRooms.ts there). */
export type HandPane = { x: number; y: number; z: number; nx: number; nz: number; w: number; h: number };
export const handPanes = new Map<string, HandPane>();
/** So wide and high a pane is one, with its lower edge no higher than this over the building's base (m). */
export const PANE = { w: 0.5, h: 1, y: 1.6 };
export function recordPane(at: V3, n: V3, w: number, h: number) {
  handPanes.set(`${at[0].toFixed(2)},${at[1].toFixed(2)},${at[2].toFixed(2)}`, { x: at[0], y: at[1], z: at[2], nx: n[0], nz: n[2], w, h });
}

/** The windows of the hand-detailed buildings' ground floors that were made (Wall.window), for the light they throw outside when they are lit:
 *  the middle of each, the way it faces, and the share of lit windows from which it is (window-light.ts). Kept when a building goes: it makes the same again. */
export const handWindows = new Map<string, readonly [x: number, y: number, z: number, nx: number, nz: number, from: number]>();
/** A window's middle is at most this high over the building's base to be one (m). */
export const LOW = 2.6;
export function recordWindow(at: V3, n: V3, seed: number) {
  if (roomLight(seed, seed) <= COLD) handWindows.set(`${at[0].toFixed(2)},${at[1].toFixed(2)},${at[2].toFixed(2)}`, [at[0], at[1], at[2], n[0], n[2], litFrom(seed, seed)]);
}
