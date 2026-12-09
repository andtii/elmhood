// Handverksgatan 22A and 22B (OSM w555555395): a yellow-brick block of flats on the east side of
// Hantverksgatan, with green board-clad bays and balconies. The design is shared in
// ../../brickflats.tsx; the positions of the bays, balconies and entrances along the street front
// (u, metres south of the block's centre) are this building's. See refs.md.
import { brickFlats } from '../../brickflats.tsx';

export default brickFlats([
    { kind: 'bay', side: 'w', from: -13.6, to: -8.8 },
    { kind: 'bay', side: 'w', from: 0.8, to: 5.8 },
    { kind: 'entrance', side: 'w', from: 4.6, label: '22' },
    { kind: 'balcony', side: 'w', from: 5.8, to: 9.2 },
    { kind: 'bay', side: 'w', from: 10.4, to: 15.2 },
    { kind: 'balcony', side: 'w', from: -18.6, to: -15.0 },
    { kind: 'balcony', side: 'e', from: -9.0, to: -5.6 },
    { kind: 'balcony', side: 'e', from: 9.0, to: 12.4 },
]);
