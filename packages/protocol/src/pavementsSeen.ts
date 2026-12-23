// What somebody has seen of the streets' pavements, one line a street: the map says little of them. A street that isn't here
// has them as the map says, else on both sides in a built-up area, of asphalt with a stone kerb, as nearly every street has.
import type { SeenPavement } from './pavements.ts';

export const PAVEMENTS_SEEN: SeenPavement[] = [
  // the middle of town: a few streets are laid with slabs, the others have asphalt as everywhere
  ...['Södra Torggatan', 'Drottninggatan', 'Norra Esplanaden'].map((street): SeenPavement => ({ town: 'almhult', street, of: 'slabs', seen: '2026-05' })),
  { town: 'almhult', street: 'Köpmangatan', of: 'slabs', near: [215, -232, 35], seen: '2026-05' },
  // still to be looked at; the last is Köpmangatan west of the railway
  ...['Stortorget', 'Stationsplan', 'Örtengrensgränd'].map((street): SeenPavement => ({ town: 'almhult', street, of: 'slabs', seen: 'not yet: as it was' })),
  { town: 'almhult', street: 'Köpmangatan', of: 'slabs', near: [-80, -220, 35], seen: 'not yet: as it was' },
  // seen in 2026-05 to be as every other street, so without a line: Eriksgatan, Knutsgatan, Linnégatan, Norra Torggatan, Södra
  // Esplanaden, Handverksgatan, Storgatan, Oxtorget, Oxtorgsgatan, Prinsgatan, Kyrkogatan, Skolgatan, Södra Krongatan, Östra
  // Esplanaden
  { town: 'almhult', street: 'Hökstigen', sides: [], kerb: false, seen: '2011' },
  { town: 'almhult', street: 'Falkstigen', sides: [], kerb: false, seen: '2026-05' },
  { town: 'almhult', street: 'Ugglestigen', sides: [], kerb: false, seen: '2011-06' },
  { town: 'almhult', street: 'Örnstigen', sides: [], kerb: false, seen: '2026-05' },
  { town: 'almhult', street: 'Rödhakestigen', sides: [], kerb: false, seen: '2026-05' },
  { town: 'almhult', street: 'Blåmesstigen', sides: [], kerb: false, seen: '2026-05' },
  { town: 'almhult', street: 'Sparvgatan', sides: ['S'], seen: '2026-05' },
  { town: 'almhult', street: 'Ljungvägen', sides: ['S'], kerb: false, near: [-1515, 1020, 30], seen: '2026-05' },
  // its three side ends, west to east: the lawns begin at the asphalt
  ...([[-1460, 983, 28], [-1384, 1003, 10], [-1298, 970, 30]] as const).map(([x, z, r]): SeenPavement => ({ town: 'almhult', street: 'Ljungvägen', sides: [], kerb: false, near: [x, z, r], seen: '2026-05' })),
  // Ljungvägen's east part, without its short side streets and loops
  ...([[-1430, 1025, 20], [-1381, 1018, 12], [-1334, 1003, 30], [-1287, 1017, 13]] as const).map(([x, z, r]): SeenPavement => ({ town: 'almhult', street: 'Ljungvägen', sides: ['S'], kerb: false, near: [x, z, r], seen: '2026-05' })),
  { town: 'almhult', street: 'Björnstigen', sides: [], kerb: false, seen: '2011-06' },
  { town: 'almhult', street: 'Gärdesgatan', sides: ['W'], near: [155, 620, 145], seen: '2026-05' },
  { town: 'almhult', street: 'Kungsgatan', sides: ['E'], near: [238, 575, 90], seen: '2026-05' },
  { town: 'almhult', street: 'Radhusvägen', sides: ['W'], seen: '2026-05' },
  { town: 'almhult', street: 'Södra Parkgatan', sides: ['S'], seen: '2026-05' },
  { town: 'almhult', street: 'Dalgatan', sides: ['E'], near: [290, 670, 200], seen: '2026-05' },
  { town: 'almhult', street: 'Östergatan', sides: ['W'], near: [365, 690, 225], seen: '2026-05' },
  // Fjällgatan: its side street north with the loop, the loop at its west end, then the street
  { town: 'almhult', way: 'w394649820', sides: [], kerb: false, seen: '2026-05' },
  { town: 'almhult', way: 'w70376147', sides: [], kerb: false, near: [-1484, 834, 14], seen: '2026-05' },
  // (west of its side street no kerb along the north side)
  { town: 'almhult', way: 'w70376147', sides: ['S'], kerb: false, near: [-1428, 855, 30], seen: '2026-05' },
  { town: 'almhult', way: 'w70376147', sides: ['S'], near: [-1345, 845, 102], seen: '2026-05' },
  // its loop at the east end, asphalt up to the plots' walls
  { town: 'almhult', way: 'w394649819', sides: [], kerb: false, seen: '2026-05' },
  // its east end from Västra Ringvägen to the loop: the south side, a block wall and no pavement along the other
  { town: 'almhult', way: 'w70376147', sides: ['S'], near: [-1194, 868, 22], seen: '2026-05' },
  // Ljungvägen's turning loop in the west: a guess, as every other turning place that was seen there has neither
  { town: 'almhult', way: 'w507835362', sides: [], kerb: false, seen: 'not yet: as the others' },
  // Ljungvägen's turning place in the east
  { town: 'almhult', way: 'w507835363', sides: [], kerb: false, seen: '2026-05' },
  // the side street south from Ljungvägen
  { town: 'almhult', way: 'w70376277', sides: ['E'], near: [-1306, 1050, 20], seen: '2026-05' },
  // Granvägen past its pairs of homes, the lawns meet the asphalt; Frodegatan and Sölvegatan at their corner
  { town: 'almhult', way: 'w69879235', sides: [], kerb: false, near: [115, 838, 25], seen: '2026-05' },
  { town: 'almhult', street: 'Frodegatan', sides: ['NW'], near: [66, 965, 20], seen: '2026-05' },
  { town: 'almhult', street: 'Sölvegatan', sides: ['SW'], seen: '2026-05' },
  // from its loop west to the bend by the railway: gravel drives, hedges and lawns begin at the asphalt
  { town: 'almhult', way: 'w70165583', sides: [], kerb: false, near: [190, 958, 25], seen: '2026-05' },
  // where the street of homes meets its loop; the loop itself nobody has looked at
  { town: 'almhult', street: 'Östra Gölshultsvägen', sides: [], kerb: false, near: [265, 970, 25], seen: '2026-05' },
  { town: 'almhult', street: 'Vinbärsvägen', sides: [], kerb: false, near: [-788, -1298, 30], seen: '2020-04' },
  // Norregårdsgatan's loop and the street between its two easternmost rows: a low edging of rough stone under the hedges, no pavement
  { town: 'almhult', way: 'w300906331', sides: [], kerb: false, seen: '2026-05' },
  { town: 'almhult', way: 'w300906304', sides: [], kerb: false, near: [-823, -648, 37], seen: '2026-05' },
  { town: 'almhult', street: 'Haganäsleden', sides: [], seen: '2023-06' },
];
