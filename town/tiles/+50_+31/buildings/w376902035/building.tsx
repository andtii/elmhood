// Virestads friskola, Pehr Hörbergs väg 14 (OSM w376902035): one long block of wings under a flat roof,
// its door on the north where town/areas/virestad/places.gen.json has it. Drawn from the data; colours
// and materials guessed. See refs.md.
import { Color } from 'three';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';
import { drawBlock } from '../../blocks.ts';

export default detail('Virestads friskola', (s) => drawBlock(s, {
    top: 7, storey: 3.2, walls: 'brick',
    wall: new Color('#9a5a44'), plinth: new Color('#7c7a75'), frame: new Color('#efede4'), door: new Color('#3f5a48'),
    roof: new Color('#3c3d3f'), fascia: new Color('#efede4'),
    // the school's door in the places' file
    doors: [[12602.06, -7812.18, 1.8]],
    win: [1.4, 1.3, 3.2],
}));
