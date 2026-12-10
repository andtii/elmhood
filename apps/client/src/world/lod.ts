// How much of hand-made content is drawn: a detailed building has up to thirty thousand triangles,
// most of them sills, rails and casings a few centimetres wide, far below a pixel from across the
// square. A MeshBuilder's geometry has its triangles in order of width (town-kit's
// mesh-builder.ts), so leaving out those too narrow to see is a matter of how many to draw.
import { Vector3, type BufferGeometry, type Mesh, type Object3D, type PerspectiveCamera } from 'three';
import { WIDTHS } from '@elmhood/town-kit';

/** What is narrower than this many pixels is left out... */
const PIXELS = 0.6;
/** ...but nothing wider than this (m), however far away. */
const WIDEST = WIDTHS[0];
/** The shadow map's texels are about this wide (m): what is narrower throws no shadow of its own. */
const SHADOW_WIDTH = 0.1;
/** Signs' letters are not to be read beyond this (m). */
const SIGNS = 170;

/** How many of a geometry's indices draw everything at least `width` m wide. */
export function drawnAt(wide: readonly number[], total: number, width: number): number {
    for (let i = 0; i < WIDTHS.length; i++) if (WIDTHS[i] <= width) return wide[i];
    return total;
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
        }
    });
}
