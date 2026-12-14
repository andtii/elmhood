// Osby's water tower (OSM w808930425, man_made=water_tower): a plain round tower, 11.2 m across as OSM
// maps it. No picture of it was found (none on Commons, none on Mapillary that shows it), so its height,
// shape and colour are a guess: a pale concrete cylinder of 30 m with a flat top. See refs.md. Seen over
// the roofs from much of Osby, so a landmark (AGENTS.md section 6); buildings/w808930425/building.tsx
// draws nothing and has what is solid of it.
import { Color, Group, Mesh } from 'three';
import { LocalFrame, MeshBuilder, createBuildingMaterial, cylinder, disc } from '@elmhood/town-kit';
import type { Landmark } from '../../../apps/client/src/world/landmark.ts';

/** Its middle (world, the middle of OSM's ring) and its base (tile.gen.json), written down: the landmark is
 *  drawn before its tile is there. */
export const TOWER = { x: -9065.1, y: 96.28, z: 18408 };
/** Its radius as mapped; how far its wall goes below the base (the ground falls 0.7 m across it); its height (a guess). */
export const R = 5.6, LOW = -1.2, HEIGHT = 30;

const CONCRETE = new Color('#cfccc4'), RIM = new Color('#b9b6ae'), ROOF = new Color('#6d6f70'), DOOR = new Color('#5d6468'), STEP = new Color('#9a978f');

function tower(): MeshBuilder {
    const m = new MeshBuilder(), f = new LocalFrame(TOWER.x, TOWER.z, 0, TOWER.y), N = 24;
    cylinder(m, f, 0, 0, R, LOW, HEIGHT, 0, Math.PI * 2, CONCRETE, N);
    // a slightly wider coping at the top, and the flat roof inside it
    cylinder(m, f, 0, 0, R + 0.15, HEIGHT - 0.6, HEIGHT, 0, Math.PI * 2, RIM, N);
    disc(m, f, 0, 0, R + 0.15, HEIGHT, 0, Math.PI * 2, ROOF, N);
    // a steel door at its foot, facing south (+v), on a concrete step
    const D = R + 0.03;
    m.quad(f.P(-0.55, D, 0.15), f.P(0.55, D, 0.15), f.P(0.55, D, 2.25), f.P(-0.55, D, 2.25), DOOR, [0, 0, 1]);
    m.quad(f.P(-0.8, R - 0.2, 0.15), f.P(-0.8, R + 1, 0.15), f.P(0.8, R + 1, 0.15), f.P(0.8, R - 0.2, 0.15), STEP, [0, 1, 0]);
    return m;
}

function build() {
    const geo = tower().geometry(), mat = createBuildingMaterial(), mesh = new Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    const object = new Group();
    object.name = 'osby-vattentorn';
    object.add(mesh);
    return { object, dispose() { geo.dispose(); mat.dispose(); } };
}

export const landmark: Landmark = { ...TOWER, build };
