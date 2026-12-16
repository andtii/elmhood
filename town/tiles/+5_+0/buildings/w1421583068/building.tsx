// The canopy along the Willys row (OSM w1421583068): a flat metal roof on two rows of steel posts,
// open underneath, a little way out from the shop fronts. Wider than in OSM; see refs.md.
import { Color } from 'three';
import { MeshBuilder, postsAlong, shopCanopy, shopCanopyFrame, type GenBuilding, type ShopCanopy } from '@elmhood/town-kit';
import { detail } from '../../../../../apps/client/src/world/detailKit.tsx';
import { CANOPY, ENTRANCES, rowFrame } from '../../row.ts';

const COLOURS = { roof: new Color('#a6abae'), edge: new Color('#b9bdbf'), under: new Color('#7d8386'), post: new Color('#8f9699') };
const { u0, u1, v0, v1, y0: y } = CANOPY, EVEN = [u0 + 0.25, u1 - 0.25, 5.6] as const;
/** The posts: both rows, none in the way into a shop; the beams evenly. */
const STRETCH: ShopCanopy = { u0, u1, v0, v1, y, foot: y + 0.6, posts: postsAlong(...EVEN, ENTRANCES.map((e) => e.u)), beams: postsAlong(...EVEN) };

/** You walk under it: only the posts and the roof are solid. */
export function collider(_: GenBuilding) {
    const m = new MeshBuilder();
    shopCanopyFrame(m, rowFrame(), STRETCH, COLOURS);
    return m.trimesh();
}

export default detail('willys-canopy', ({ m }) => shopCanopy(m, rowFrame(), STRETCH, COLOURS));
