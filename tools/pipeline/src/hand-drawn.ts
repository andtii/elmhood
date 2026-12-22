// Buildings Lantmäteriet has and OSM lacks (build-lm-houses.ts) that a tile already draws by hand: they are left out, or
// they would stand there twice. Each says where it is and in which file of the tile. Found by drawing all hand-made content
// and looking for roofs inside the outlines; a line that matches none of theirs any more stops the build.
import type { XZ } from './osm.ts';

/** `at`: a point in it; `by`: the file in town/tiles/ that draws it. */
export type HandDrawn = { at: XZ; by: string; what: string };

export const HAND_DRAWN: HandDrawn[] = [
  { at: [705.6, 110.6], by: '+2_-1/landmark.ts', what: 'Vattentornet' },
  { at: [1126.2, -146], by: '+4_+0/buildings/w260626004/building.tsx', what: 'the canopy between Haganässkolan and its sports hall' },
  { at: [1426, -199], by: '+5_+0/buildings/w260545487/building.tsx', what: 'the canopy between the shops of the Willys row' },
  { at: [1550, 28], by: '+6_-1/buildings/w260544413/building.tsx', what: 'IKEA\'s yellow canopy' },
  { at: [1565, -210.5], by: '+6_+0/buildings/w508261735/building.tsx', what: 'the canopy along Handelsvägen 6' },
  { at: [1630, -205], by: '+6_+0/buildings/w508261733/building.tsx', what: 'the canopies and porches of the 157 row' },
  { at: [222.5, 117.6], by: '+0_-1/buildings/w552873175/building.tsx', what: 'the petrol station\'s payment hut' },
  // the row of small roofs beside IKEA's plant hall: its front there, with the trolleys' shelter, is drawn
  ...([[1631.8, 142], [1634, 138.5], [1637, 135.8], [1639.9, 133.1], [1642.8, 130.4], [1646.5, 128.4]] as XZ[]).map((at): HandDrawn => ({ at, by: '+6_-1/buildings/w260544413/building.tsx', what: 'a small roof by IKEA\'s plant hall' })),
];
