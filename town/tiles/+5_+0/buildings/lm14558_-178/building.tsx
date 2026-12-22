// The glass bus shelter by Handelsplatsen's stop: the map has it as a small shed. The streets' own shelter (town-kit's
// busShelter), as long and deep as its outline, in near-black, open to the road.
import { Color, Mesh } from 'three';
import { MeshBuilder, busShelter, type GenBuilding, type Yard } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';
import { glass } from '../../../../../apps/client/src/world/props/streetThings.ts';

const BLACK = new Color('#1c2322');

/** Its frame with u along the outline has v to the north-west, where the road is. */
function shelter(g: GenBuilding, y: Yard['y'], m = new MeshBuilder(), panes = new MeshBuilder(), solid = new MeshBuilder()) {
    const { cx, cz, angle, len, wid } = g.obb;
    busShelter({ m, solid, y, month: 6 }, panes, cx, cz, angle, len, wid, { steel: BLACK, lining: BLACK });
    return { panes, solid };
}

export const collider = (g: GenBuilding) => shelter(g, () => g.ground ?? g.base).solid.trimesh();

export default detail('bus shelter', (s) => { shelter(s.g, () => s.g.ground ?? s.g.base, s.m); }, (s) => {
    const geo = shelter(s.g, () => s.g.ground ?? s.g.base).panes.geometry(), object = new Mesh(geo, glass);
    object.renderOrder = 1;
    return { object, dispose: () => geo.dispose() };
});
