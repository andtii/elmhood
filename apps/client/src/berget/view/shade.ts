// The sun's own picture of what is near the rider (depth), so things throw sharp shadows there; further
// off the mountain's baked shade takes over (glsl.ts: nearSun).
import { DepthTexture, HalfFloatType, LessEqualCompare, LinearFilter, Matrix4, NearestFilter, OrthographicCamera, UnsignedIntType, Vector3, WebGLRenderTarget, type Object3D, type Scene, type WebGLRenderer } from 'three';
import { SUN } from '../bake.ts';
import { shared } from './glsl.ts';
import { depthOnly } from './things.ts';

export function makeShade(size: number, reach: number) {
    const rt = new WebGLRenderTarget(size, size, { type: HalfFloatType, depthTexture: new DepthTexture(size, size, UnsignedIntType), minFilter: NearestFilter, magFilter: NearestFilter });
    rt.depthTexture!.compareFunction = LessEqualCompare; rt.depthTexture!.minFilter = rt.depthTexture!.magFilter = LinearFilter;
    const cam = new OrthographicCamera(-reach, reach, reach, -reach, 1, 400), mat = depthOnly(), sun = new Vector3(...SUN), mid = new Vector3(), bias = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1), q = new Vector3();
    shared.uShade.value = rt.depthTexture; shared.uShadeR.value = reach;
    return {
        /** Draws it round `at`; `not` is left out (what throws no shadow, or has it baked). */
        draw(r: WebGLRenderer, scene: Scene, at: Vector3, not: Object3D[]) {
            // step by whole points, or the edges would crawl
            cam.position.copy(at).addScaledVector(sun, 200); cam.lookAt(at); cam.updateMatrixWorld();
            const s = (2 * reach) / size; q.copy(at).applyMatrix4(cam.matrixWorldInverse);
            const right = new Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
            const u = at.dot(right), w = at.dot(up);
            mid.copy(at).addScaledVector(right, Math.round(u / s) * s - u).addScaledVector(up, Math.round(w / s) * s - w);
            cam.position.copy(mid).addScaledVector(sun, 200); cam.updateMatrixWorld();
            shared.uShadeM.value.multiplyMatrices(bias, new Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
            shared.uShadeMid.value.copy(at);
            const was = not.map((o) => o.visible); for (const o of not) o.visible = false;
            const t = r.getRenderTarget(); scene.overrideMaterial = mat;
            // nothing may read the picture while it is drawn
            const tex = shared.uShade.value; shared.uShade.value = null;
            r.setRenderTarget(rt); r.clear(); r.render(scene, cam); r.setRenderTarget(t);
            shared.uShade.value = tex; scene.overrideMaterial = null; not.forEach((o, i) => { o.visible = was[i]!; });
        },
        dispose() { rt.dispose(); mat.dispose(); },
    };
}
