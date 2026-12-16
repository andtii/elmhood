// Enelyckans förskola and Eneryda's school, Eneborgsvägen 12 (OSM w429821708): one long, folded block
// under a flat roof, the preschool's door on the east, the school's on the west. Drawn from the
// data; colours and materials guessed. See refs.md.
import { Color } from 'three';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';
import { drawBlock } from '@elmhood/town-kit';

export default detail('Enelyckans förskola', (s) => drawBlock(s, {
    top: 7, storey: 3.2, walls: 'boards',
    wall: new Color('#e6d296'), plinth: new Color('#7c7a75'), frame: new Color('#efede4'), door: new Color('#3f5a48'),
    roof: new Color('#3c3d3f'), fascia: new Color('#efede4'),
    // the doors town/places.gen.json gives the preschool and the school
    doors: [[12711.2, -16632.5, 1.8], [12675.42, -16605.85, 1.8]],
    win: [1.4, 1.3, 3.2],
}));
