// Rapier collision groups: 16 bits of membership, 16 bits of filter; two colliders meet when
// each one's membership is in the other's filter. Everything is in every group by default; only
//   - movers (other players, animals, commuters): their kinematic capsules are in group 1 only;
//     the local player's character controller and ground probe leave group 1 out (crowd.ts
//     handles people, softly). Loose props still hit the movers.
//   - a prop the local player carries (props/hands.ts) is in group 2 only; the player's own
//     capsule and its queries leave group 2 out, so it doesn't bump into what it carries.

const groups = (member: number, filter: number) => ((member << 16) | filter) >>> 0;

export const DEFAULT_GROUPS = groups(0xffff, 0xffff);
/** Movers' capsules: member of group 1 only, interact with everything. */
export const MOVER_GROUPS = groups(0x0002, 0xffff);
/** A carried prop: member of group 2 only, interacts with everything. */
export const HELD_GROUPS = groups(0x0004, 0xffff);
/** The local player's capsule: in every group, meets everything but what it carries. */
export const PLAYER_GROUPS = groups(0xffff, 0xfffb);
/** The local player's queries: from every group, against everything but movers and what it carries. */
export const PLAYER_QUERY_GROUPS = groups(0xffff, 0xfff9);
/** Looking for the ground: meets everything but the local player's own capsule. */
export const GROUND_QUERY_GROUPS = groups(0x0004, 0xffff);
