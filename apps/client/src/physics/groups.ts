// Rapier collision groups: 16 bits of membership, 16 bits of filter. Everything is in every
// group by default; only movers (other players, later animals) differ: their kinematic capsules
// are in group 1, and the local player's character controller and ground probe leave group 1
// out (crowd.ts handles people, softly). Loose props still hit the movers.

/** Movers' capsules: member of group 1 only, interact with everything. */
export const MOVER_GROUPS = (0x0002 << 16) | 0xffff;
/** The local player's queries: from every group, against everything but movers. */
export const PLAYER_QUERY_GROUPS = (0xffff << 16) | 0xfffd;
