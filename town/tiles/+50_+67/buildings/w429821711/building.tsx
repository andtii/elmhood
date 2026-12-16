// Eneryda's hall by Eneborgsvägen (OSM w429821711): a long block of two storeys under a flat roof,
// its double doors to the service road on the west. Drawn from the data; colours guessed. See refs.md.
import { Color } from 'three';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';
import { drawBlock } from '@elmhood/town-kit';

export default detail('Eneryda hall', (s) => drawBlock(s, {
    top: 6, storey: 3, walls: 'boards',
    wall: new Color('#c9c6bd'), plinth: new Color('#7c7a75'), frame: new Color('#efede4'), door: new Color('#5a4a3a'),
    roof: new Color('#3c3d3f'), fascia: new Color('#efede4'),
    doors: [[12727.7, -16763.5, 1.8]],
    win: [1.4, 1.3, 3.4],
}));
