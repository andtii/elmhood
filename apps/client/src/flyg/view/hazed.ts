import type { Material } from 'three';
import { LIGHT, shared } from './glsl.ts';

/** A material of three's own (the houses', the models') seen through the same haze as the land. */
export function hazed<T extends Material>(m: T): T {
    const was = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m);
    m.onBeforeCompile = (s, r) => {
        was.call(m, s, r); Object.assign(s.uniforms, { uSun: shared.uSun, uEye: shared.uEye, uTime: shared.uTime });
        s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vHaze;\nvoid main() {').replace(/}\s*$/, '#ifdef USE_INSTANCING\nvHaze = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;\n#else\nvHaze = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#endif\n}');
        const names = LIGHT.replace('uniform float uTime;', s.fragmentShader.includes('uniform float uTime;') ? '' : 'uniform float uTime;');
        s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec3 vHaze;\n${names}\nvoid main() {`).replace('#include <fog_fragment>', 'gl_FragColor.rgb = haze(gl_FragColor.rgb, vHaze);');
    };
    m.customProgramCacheKey = () => `${key()}|flyg`; return m;
}

