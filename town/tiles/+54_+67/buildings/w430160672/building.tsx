// One of the sawmill's halls east of Eneryda (OSM w430160672): sheet metal under a flat roof, drawn from the
// data; colours guessed. See refs.md.
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';
import { hall, hallCollider } from '../../sawmill.ts';

export const collider = hallCollider;

export default detail('sawmill w430160672', (s) => hall(s, [13557.2, -16805.3]));
