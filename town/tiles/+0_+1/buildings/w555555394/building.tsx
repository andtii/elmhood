// Handverksgatan 20 (OSM w555555394): a yellow-brick block of flats on the corner of Hantverksgatan
// and Kvarngatan, with green board-clad bays and balconies. The design is shared in
// ../../brickflats.tsx; the positions of the bays, balconies and entrance (u, metres south of the
// block's centre, along the street front; v, metres west, along the south gable) are this
// building's. See refs.md.
import { brickFlats } from '../../brickflats.tsx';

export default brickFlats([
    { kind: 'bay', side: 'w', from: -11.6, to: -6.8 },
    { kind: 'entrance', side: 'w', from: -7.6, label: '20' },
    { kind: 'balcony', side: 'w', from: -2.6, to: 0.8 },
    { kind: 'bay', side: 'w', from: 0.8, to: 5.6 },
    { kind: 'bay', side: 's', from: -2.0, to: 0.9 },
    { kind: 'balcony', side: 's', from: -6.0, to: -2.6 },
    { kind: 'balcony', side: 'e', from: -2.0, to: 1.4 },
]);
