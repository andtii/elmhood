// Disc golf baskets: the measurements of the one in Älmhult, a DiscGolfPark Pro Target, and where
// they stand. A tile says where (`discBaskets.add`); the client draws them and hangs their chains
// (apps/client/src/discgolf/Baskets.tsx), which swing and catch discs (chains.ts there).
//
// PDGA certification 19-84 (pdga.com, read 2026-12-12): rim 84 cm up, tray 19 cm deep and 67 cm
// wide inside, 51 cm from the rim to the rack, rack 53 cm wide, 14 outer and 14 inner chains, 14
// spokes. The maker: pole 54 mm, chains 5 mm thick. The band's height, the rings the chains end in
// and their slack are measured on the maker's photos.

/** All in metres, over the ground at the pole's foot; R: a radius from the pole's middle. */
export const BASKET = {
  poleR: 0.027, top: 1.475,
  /** the tray: its floor, its rim, and its radius at each (to the middle of the wire) */
  floor: 0.65, rim: 0.84, floorR: 0.318, rimR: 0.34,
  /** the band round the rack: from, to, radius; the rack's wires inside it */
  band0: 1.35, band1: 1.46, bandR: 0.275, rack: 1.385,
  /** strands in each tier, and spokes in the tray */
  strands: 14, spokes: 14,
  /** where a tier's strands hang from and the ring on the pole they end in, and their links */
  outer: { r: 0.255, y: 1.352, endR: 0.034, endY: 0.72, links: 21 },
  inner: { r: 0.155, y: 1.352, endR: 0.034, endY: 0.805, links: 18 },
  /** a link's inside length: how far from one to the next; its wire */
  pitch: 0.035, wire: 0.005,
} as const;

/** A basket: the foot of its pole on the ground; `yaw`: which way the text on its band looks (0 = north, −z). */
export type DiscBasket = { x: number; y: number; z: number; yaw: number };

/** The baskets of the loaded tiles; `version` goes up when one comes or goes. */
export const discBaskets = {
  list: [] as DiscBasket[],
  version: 0,
  /** Puts up baskets; call what it returns when the tile goes. */
  add(baskets: DiscBasket[]): () => void {
    this.list = [...this.list, ...baskets];
    this.version++;
    return () => { this.list = this.list.filter((b) => !baskets.includes(b)); this.version++; };
  },
};
