// Virestads förskola, Lappalänsvägen 2 (OSM w376902018): a folded block under a flat roof, its door on the
// north-west where town/areas/virestad/places.gen.json has it. Drawn from the data; colours and materials
// guessed. See refs.md.
import { Color } from 'three';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';
import { drawBlock } from '../../blocks.ts';

export default detail('Virestads förskola', (s) => drawBlock(s, {
    top: 7, storey: 3.2, walls: 'boards',
    wall: new Color('#e3c46a'), plinth: new Color('#7c7a75'), frame: new Color('#efede4'), door: new Color('#3f5a48'),
    roof: new Color('#3c3d3f'), fascia: new Color('#efede4'),
    // the preschool's door in the places' file
    doors: [[12459.42, -7592.42, 1.8]],
    win: [1.4, 1.3, 3.2],
}));
