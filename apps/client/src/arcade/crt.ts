// The look of a picture tube: the screens' one material, unlit. Scanlines and the shadow mask's
// stripes up close (gone where they would be finer than a few pixels, so nothing shimmers far
// off), the tube's curve on a game's screen, darker corners and a faint sheen on the glass. Every
// screen quad carries `crt`: where on its screen a point is, 0..1 across and up.
import { MeshBasicMaterial, type Texture } from 'three';

export type CrtLook = { lines: number; curve: number; bright: number };

export function crtMaterial(map: Texture, look: CrtLook): MeshBasicMaterial {
    const mat = new MeshBasicMaterial({ map, toneMapped: false });
    mat.defines = { NO_WEATHER: '' };
    mat.customProgramCacheKey = () => 'arcade-crt';
    mat.onBeforeCompile = (sh) => {
        sh.uniforms.uLines = { value: look.lines };
        sh.uniforms.uCurve = { value: look.curve };
        sh.uniforms.uBright = { value: look.bright };
        sh.vertexShader = sh.vertexShader
            .replace('#include <common>', '#include <common>\nattribute vec2 crt;\nvarying vec2 vCrt;')
            .replace('#include <uv_vertex>', '#include <uv_vertex>\n\tvCrt = crt;');
        sh.fragmentShader = sh.fragmentShader
            .replace('#include <common>', '#include <common>\nvarying vec2 vCrt;\nuniform float uLines;\nuniform float uCurve;\nuniform float uBright;')
            .replace('#include <map_fragment>', /* glsl */`
#ifdef USE_MAP
	vec2 q = vCrt, muv = vMapUv;
	if (uCurve > 0.0) {
		// the tube bulges: the picture is pulled in towards the corners
		vec2 c = q * 2.0 - 1.0;
		c *= 1.0 + uCurve * dot(c.yx, c.yx);
		q = c * 0.5 + 0.5;
		muv = q;
	}
	vec4 tex = texture2D( map, muv );
	float inside = step(0.0, q.x) * step(q.x, 1.0) * step(0.0, q.y) * step(q.y, 1.0);
	// scanlines and the mask, faded out where they would be finer than about 3 px
	float line = q.y * max(uLines, 1.0);
	float near = uLines > 0.0 ? clamp(1.6 - fwidth(line) * 4.0, 0.0, 1.0) : 0.0;
	float scan = 1.0 - 0.38 * near * (0.5 - 0.5 * cos(line * 6.2831853));
	float col = q.x * max(uLines, 1.0) * 0.75 * 3.0;
	float k = mod(floor(col), 3.0);
	vec3 mask = mix(vec3(1.0), vec3(k == 0.0 ? 1.0 : 0.78, k == 1.0 ? 1.0 : 0.78, k == 2.0 ? 1.0 : 0.78), near * 0.6);
	// the corners darker, the glass catching a little light
	float vig = pow(clamp(16.0 * q.x * q.y * (1.0 - q.x) * (1.0 - q.y), 0.0, 1.0), 0.22);
	float sheen = 0.05 * smoothstep(0.22, 0.0, abs(vCrt.x * 0.7 - vCrt.y + 0.45)) + 0.025 * smoothstep(0.5, 1.0, vCrt.y);
	diffuseColor.rgb *= tex.rgb * scan * mask * vig * uBright * inside;
	diffuseColor.rgb += sheen;
#endif
`);
    };
    return mat;
}
