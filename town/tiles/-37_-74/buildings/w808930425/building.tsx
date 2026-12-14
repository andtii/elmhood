// Osby's water tower (OSM w808930425): the tile's landmark (../../landmark.ts) draws it, near and far
// alike, so nothing is drawn here; this replaces the generated block (a low house) and gives the tower
// its solid: a cylinder as tall as the landmark's. See ../../refs.md.
import { component } from 'sigx';
import { Color } from 'three';
import { LocalFrame, MeshBuilder, cylinder, disc, type GenBuilding } from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { HEIGHT, LOW, R, TOWER } from '../../landmark.ts';

export function collider(g: GenBuilding) {
    const m = new MeshBuilder(), f = new LocalFrame(TOWER.x, TOWER.z, 0, g.base), c = new Color(0, 0, 0);
    cylinder(m, f, 0, 0, R, LOW, HEIGHT, 0, Math.PI * 2, c, 16);
    disc(m, f, 0, 0, R, HEIGHT, 0, Math.PI * 2, c, 16);
    return m.trimesh();
}

export default component<BuildingDetailProps>(() => () => null);
