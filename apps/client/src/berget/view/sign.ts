// A painted board in the mountain's light: what is written is drawn by the browser on a canvas.
import { CanvasTexture, Mesh, PlaneGeometry, ShaderMaterial, SRGBColorSpace, type Texture } from 'three';
import { LIGHT, shared } from './glsl.ts';

/** Any picture lit as the snow round it is. */
export const lit = (t: Texture) => new ShaderMaterial({ uniforms: { ...shared, t: { value: t } }, vertexShader: 'varying vec3 vP, vN; varying vec2 vU; void main(){ vU = uv; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: LIGHT + 'uniform sampler2D t; varying vec3 vP, vN; varying vec2 vU; void main(){ vec3 n = normalize(vN), c = texture(t, vU).rgb * (SUNLIGHT * max(dot(n, uSun), 0.0) * nearSun(vP, n, 1.0) + skylight(n, 1.0) + lamplight(vP, n) + 0.55 * uNight); gl_FragColor = vec4(pressed(air(c, vP)), 1.0); }' });

const FONT = '"Schibsted Grotesk", system-ui, sans-serif';
export type Line = { text: string; size: number; weight?: number; y: number };
/** A board `w` × `h` metres: a ground, a frame inside its edge, lines of text (size and y in shares of its height). */
export function board(w: number, h: number, back: string, ink: string, lines: Line[], made: { dispose(): void }[]): Mesh {
    const cv = document.createElement('canvas'), H = 400, W = Math.round((H * w) / h); cv.width = W; cv.height = H; const x = cv.getContext('2d')!;
    x.fillStyle = back; x.fillRect(0, 0, W, H); x.strokeStyle = ink; x.lineWidth = 9; x.strokeRect(17, 17, W - 34, H - 34); x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (const l of lines) { let s = l.size * H; x.font = `${l.weight ?? 700} ${s}px ${FONT}`; const k = (W - 90) / x.measureText(l.text).width; if (k < 1) { s *= k; x.font = `${l.weight ?? 700} ${s}px ${FONT}`; } x.fillText(l.text, W / 2, l.y * H); }
    const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
    const m = lit(t), g = new PlaneGeometry(w, h); made.push(t, m, g); return new Mesh(g, m);
}
