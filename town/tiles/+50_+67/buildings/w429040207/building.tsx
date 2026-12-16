// Virestadsvägen 7 (OSM w429040207): three storeys of flats under a flat roof, two stairwell doors on
// the long north-east side. Drawn from the data; colours, materials and doors guessed. See refs.md.
import { Color } from 'three';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';
import { drawBlock } from '@elmhood/town-kit';

export default detail('Virestadsvägen 7', (s) => drawBlock(s, {
    top: 9.5, storey: 2.9, walls: 'brick',
    wall: new Color('#9a5a44'), plinth: new Color('#7c7a75'), frame: new Color('#efede4'), door: new Color('#3d4a52'),
    roof: new Color('#3c3d3f'), fascia: new Color('#5a5c5e'),
    doors: [[12548.3, -16837.0, 1.2], [12539.2, -16832.3, 1.2]],
    win: [1.2, 1.3, 2.9],
}));
