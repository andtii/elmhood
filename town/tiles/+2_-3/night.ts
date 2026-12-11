// The 9-hole course after dark: lamps along the park's paths, and a quiet neon glow on the tees,
// the baskets and the hole signs (course.ts draws the glowing strips) so it can be played at
// night. Nothing here runs per frame of its own: the lamps' light, halos and glass follow the
// town's lamps (sky/lamps.ts), and the glow's brightness is read from the same night value just
// before it is drawn.
import { AdditiveBlending, Color, Mesh, MeshBasicMaterial, type BufferGeometry, type Object3D } from 'three';
import { LocalFrame, MeshBuilder, frameBox } from '@elmhood/town-kit';
import type { GenTile } from '@elmhood/town-kit';
import { addLamps, bulb, lampHalos, removeLamps, type Lamp } from '../../../apps/client/src/sky/lamps.ts';
import { lampMap } from '../../../apps/client/src/sky/worldShading.ts';
import { distToLine } from '../../../apps/client/src/world/nature/clearings.ts';
import { NINE_BOARD, NINE_HOLES, type XZ } from './discgolf9.ts';

type H = (x: number, z: number) => number;

/** The paths through the park round the course (OSM ways): the main dirt path the course is laid
 *  along, the footway from the east, and the paths between them. */
const PATHS = ['w299120688', 'w553030145', 'w395180058', 'w395180051', 'w395180042', 'w802866052'];
/** A lamp every so many metres along a path, this far out from its middle. */
const EVERY = 30, OUT = 1.7;
/** No lamp this near a fairway, a tee or a basket, or the course map board. */
const KEEP_OFF = 4;

const POLE = new Color('#2f3833'), HEAD = new Color('#1e2422');

/** The things that glow at night, and what lights them; course.ts and pathLamps fill it. */
export type Night = { glow: MeshBuilder; glass: MeshBuilder; lamps: Lamp[] };
export const night = (): Night => ({ glow: new MeshBuilder(), glass: new MeshBuilder(), lamps: [] });

/** The neon's colours: the tee's frame, the basket's band, its chains, a sign's frame. */
export const NEON = { tee: new Color('#36d6b8'), band: new Color('#ffbf3d'), chains: new Color('#9fe3ff'), sign: new Color('#36d6b8') };

const offCourse = (p: XZ) =>
    Math.hypot(p[0] - NINE_BOARD[0], p[1] - NINE_BOARD[1]) > KEEP_OFF &&
    NINE_HOLES.every((h) => distToLine(p, h.fairway) > KEEP_OFF);

/** Park lamps along this tile's stretch of the paths: drawn into `solid`, bumped into in `walk`,
 *  their glass into `n.glass` and their light into `n.lamps`. */
export function pathLamps(tile: GenTile, h: H, solid: MeshBuilder, walk: MeshBuilder, n: Night) {
    for (const road of tile.roads) {
        if (!PATHS.includes(road.edge.split(':')[0]!)) continue;
        const pts = road.pts as XZ[];
        let len = 0;
        for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
        if (len < EVERY / 2) continue;
        // evenly along the piece, the first and last half a step in from its ends
        const count = Math.max(1, Math.round(len / EVERY));
        for (let k = 0; k < count; k++) {
            let s = ((k + 0.5) / count) * len;
            for (let i = 1; i < pts.length; i++) {
                const a = pts[i - 1]!, b = pts[i]!, L = Math.hypot(b[0] - a[0], b[1] - a[1]);
                if (s > L && i < pts.length - 1) { s -= L; continue; }
                const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, t = Math.min(s, L);
                // on the right going along the way, alternating sides would look fussy on a trail
                const p: XZ = [a[0] + ux * t - uz * OUT, a[1] + uz * t + ux * OUT];
                if (offCourse(p)) lampPost(p, Math.atan2(uz, ux), h, solid, walk, n);
                break;
            }
        }
    }
}

/** A park lamp: a slim pole and a small lantern hanging over the path. */
function lampPost(p: XZ, along: number, h: H, solid: MeshBuilder, walk: MeshBuilder, n: Night) {
    const f = new LocalFrame(p[0], p[1], along, h(...p));
    frameBox(solid, f, -0.06, 0.06, -0.06, 0.06, -0.3, 3.9, POLE);
    frameBox(walk, f, -0.08, 0.08, -0.08, 0.08, 0, 2.2, POLE);
    frameBox(solid, f, -0.03, 0.03, -0.55, 0.06, 3.82, 3.88, POLE);             // the arm over the path
    frameBox(solid, f, -0.13, 0.13, -0.68, -0.42, 3.88, 3.96, HEAD);            // the lantern's lid
    frameBox(n.glass, f, -0.1, 0.1, -0.65, -0.45, 3.72, 3.88, POLE);             // its glass
    const [x, y, z] = f.P(0, -0.55, 3.7);
    n.lamps.push({ x, y, z, r: 9, k: 0.55 });
}

/** The night's meshes for one tile, and its lamps added to the town's; dispose when the tile goes. */
export function nightLayer(key: string, n: Night): { objects: Object3D[]; dispose(): void } {
    const objects: Object3D[] = [], made: { dispose(): void }[] = [];
    const add = (geo: BufferGeometry, mat: MeshBasicMaterial, name: string) => {
        const mesh = new Mesh(geo, mat);
        mesh.name = name;
        objects.push(mesh);
        made.push(geo, mat);
        return mesh;
    };
    // the neon: added light, as bright as the night is dark (nothing by day)
    const glowMat = new MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, blending: AdditiveBlending, depthWrite: false, opacity: 0 });
    const glow = add(n.glow.geometry(), glowMat, 'discgolf-glow');
    glow.renderOrder = 5;
    glow.onBeforeRender = () => { glowMat.opacity = Math.min(1, lampMap.w * 1.1); };
    // the lamps' glass, the colour of every lamp's in town
    const glassMat = new MeshBasicMaterial({ toneMapped: false });
    glassMat.color = bulb.value;
    add(n.glass.geometry(), glassMat, 'discgolf-lamp-glass');
    let halos: ReturnType<typeof lampHalos> | null = null;
    const heads = n.lamps.filter((l) => l.r > 6);
    if (heads.length) { halos = lampHalos(heads); objects.push(halos); }
    addLamps(key, n.lamps);
    return {
        objects,
        dispose() { removeLamps(key); halos?.geometry.dispose(); made.forEach((m) => m.dispose()); },
    };
}
