// What somebody has seen of the streets' pavements, one line a street: the map says little of them. A street that isn't here
// has them as the map says, else on both sides in a built-up area, of asphalt with a stone kerb, as nearly every street has.
import type { SeenPavement } from './pavements.ts';

export const PAVEMENTS_SEEN: SeenPavement[] = [
  // the middle of town, laid with slabs
  ...['Stortorget', 'Norra Torggatan', 'Södra Torggatan', 'Stationsplan', 'Köpmangatan', 'Norra Esplanaden', 'Södra Esplanaden', 'Drottninggatan', 'Linnégatan', 'Knutsgatan', 'Örtengrensgränd', 'Eriksgatan']
    .map((street): SeenPavement => ({ town: 'almhult', street, of: 'slabs', seen: 'not yet: as it was' })),
  { town: 'almhult', street: 'Hökstigen', sides: [], kerb: false, seen: '2011' },
  { town: 'almhult', street: 'Falkstigen', sides: [], kerb: false, seen: '2026-05' },
  { town: 'almhult', street: 'Södra Parkgatan', sides: ['S'], seen: '2026-05' },
  { town: 'almhult', street: 'Haganäsleden', sides: [], seen: '2023-06' },
];
