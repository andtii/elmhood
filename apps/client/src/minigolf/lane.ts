import { MeshBuilder } from '@elmhood/town-kit';
import type { Material } from 'three';
import { buildHole } from './build.ts';
import { decorate, lampsView, moverView, TOWER_AT } from './deco.ts';
import { towerCopy } from './tower.ts';
import type { Hole, HolePlace } from './course.ts';
import type { Labels } from './labels.ts';

/** The hall and the close-up use the same local models, placements and clock. */
export function lane(m: MeshBuilder, h: Hole, p: HolePlace, labels: Labels, mat: Material, lit: Material, dark: Material) {
    const frame = buildHole(m, h, p, labels);
    decorate(m, frame, h, labels);
    const views = (h.movers ?? []).map((mv) => moverView(mv, h, frame, mat));
    const lamps = lampsView(h, frame, lit, dark);
    if (lamps) views.push(lamps);
    const tower = h.theme === 'tower' ? towerCopy(frame, ...TOWER_AT) : null;
    return { frame, views, tower };
}
