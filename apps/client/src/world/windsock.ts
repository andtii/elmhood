// A windsock, in rings of two colours, thinner towards its end and hanging a little: on the water tower's roof (glide/Site.tsx) and
// at the airfield (airplane/Field.tsx).
import { Color } from 'three';
import type { LocalFrame, MeshBuilder } from '@elmhood/town-kit';

const SOCK = new Color('#f07a2a'), WHITE = new Color('#f6efe4');

/** Into `m`, in frame `f`: its mouth at (0, 0, `up`), blowing along `dir` (rad from u towards v), `len` long, `r` wide at the mouth; `hang`: how far its end hangs down (m). */
export function windsock(m: MeshBuilder, f: LocalFrame, up: number, dir: number, len: number, r: number, hang: number) {
    const c = Math.cos(dir), s = Math.sin(dir), at = (i: number) => (i / 4) * len, wide = (i: number) => r * (1 - 0.1125 * i);
    const P = (a: number, w: number, t: number) => f.P(c * a - s * w * Math.cos(t), s * a + c * w * Math.cos(t), up - hang * (a / len) ** 2 + w * Math.sin(t));
    for (let i = 0; i < 4; i++) for (let k = 0; k < 8; k++) {
        const t0 = (k / 8) * Math.PI * 2, t1 = ((k + 1) / 8) * Math.PI * 2, t = (t0 + t1) / 2;
        m.quad(P(at(i), wide(i), t0), P(at(i + 1), wide(i + 1), t0), P(at(i + 1), wide(i + 1), t1), P(at(i), wide(i), t1), i % 2 ? WHITE : SOCK, f.N(-s * Math.cos(t), c * Math.cos(t), Math.sin(t)));
    }
}
