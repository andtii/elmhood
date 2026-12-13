// How much of hand-made content is drawn: a detailed building has up to thirty thousand triangles,
// most of them sills, rails and casings a few centimetres wide, far below a pixel from across the
// square. A MeshBuilder's geometry has its triangles in order of width (town-kit's
// mesh-builder.ts), so leaving out those too narrow to see is a matter of how many to draw.
// What else a tile draws (a shop's sign, a pane) is left out whole when it is too low to see.
import { Vector3, type BufferGeometry, type InstancedMesh, type Mesh, type MeshBasicMaterial, type Object3D, type PerspectiveCamera, type ShaderMaterial, type SkinnedMesh } from 'three';
import { WIDTHS } from '@elmhood/town-kit';

/** What is narrower than this many pixels is left out... */
const PIXELS = 0.6;
/** ...but nothing wider than this (m), however far away. */
const WIDEST = WIDTHS[0];
/** The shadow map's texels are about this wide (m): what is narrower throws no shadow of its own. */
const SHADOW_WIDTH = 0.1;
/** Signs' letters are not to be read beyond this (m). */
const SIGNS = 170;
/** A single sign or poster lower than this many pixels, and any other small thing lower than that... */
const SIGN_PIXELS = 2, THING_PIXELS = 1;
/** ...when it is a mesh of at most this many triangles: each is a draw call of its own, whatever its size. */
const SMALL = 40;

/** How many of a geometry's indices draw everything at least `width` m wide. */
export function drawnAt(wide: readonly number[], total: number, width: number): number {
    for (let i = 0; i < WIDTHS.length; i++) if (WIDTHS[i] <= width) return wide[i];
    return total;
}

/** How tall or wide a thing looks at most, whichever is less (m): a sign its height, a mat its breadth.
 *  Infinity for what isn't one small thing. */
export function narrow(g: BufferGeometry): number {
    if (g.userData.narrow !== undefined) return g.userData.narrow as number;
    let n = Infinity;
    if ((g.index ?? g.attributes.position).count <= SMALL * 3) {
        if (!g.boundingBox) g.computeBoundingBox();
        const { min, max } = g.boundingBox!, x = max.x - min.x, y = max.y - min.y, z = max.z - min.z;
        // (lying flat, or standing, whichever way it is turned)
        n = y < 0.1 ? Math.min(x, z) : Math.min(y, Math.hypot(x, z));
    }
    return (g.userData.narrow = n);
}

/** ?lod=off: everything, for comparing. */
const OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('lod') === 'off';

const centre = new Vector3(), eye = new Vector3();

/** Sets what the meshes under `root` draw, as seen by `camera` in a picture `height` pixels tall. */
export function fitDetail(root: Object3D, camera: PerspectiveCamera, height: number) {
    if (OFF) return;
    camera.getWorldPosition(eye);
    /** metres across a pixel, at a metre's distance */
    const pixel = (2 * Math.tan((camera.fov * Math.PI) / 360)) / Math.max(1, height);
    root.traverse((o) => {
        const mesh = o as Mesh, geo = mesh.geometry as BufferGeometry | undefined;
        if (!mesh.isMesh || !geo?.boundingSphere) return;
        const s = geo.boundingSphere, d = Math.max(0, mesh.localToWorld(centre.copy(s.center)).distanceTo(eye) - s.radius);
        const wide = geo.userData.wide as number[] | undefined;
        if (wide) {
            const total = geo.index!.count;
            geo.setDrawRange(0, drawnAt(wide, total, Math.min(WIDEST, d * pixel * PIXELS)));
            if (!geo.userData.shadow) {
                geo.userData.shadow = drawnAt(wide, total, SHADOW_WIDTH);
                // (its own range comes back right after)
                let range = total;
                mesh.onBeforeShadow = () => { range = geo.drawRange.count; geo.drawRange.count = Math.min(range, geo.userData.shadow); };
                mesh.onAfterShadow = () => { geo.drawRange.count = range; };
            }
        } else if (mesh.name === 'signs') {
            if (d > SIGNS) mesh.layers.disable(0); else mesh.layers.enable(0);
        } else if (!(mesh as Partial<InstancedMesh>).isInstancedMesh && !(mesh as Partial<SkinnedMesh>).isSkinnedMesh && !Array.isArray(mesh.material) && !(mesh.material as Partial<ShaderMaterial>).isShaderMaterial) {
            const n = narrow(geo);
            if (n === Infinity) return;
            const low = ((mesh.material as MeshBasicMaterial).map ? SIGN_PIXELS : THING_PIXELS) * d * pixel;
            if (n * mesh.matrixWorld.getMaxScaleOnAxis() < low) mesh.layers.disable(0); else mesh.layers.enable(0);
        }
    });
}
