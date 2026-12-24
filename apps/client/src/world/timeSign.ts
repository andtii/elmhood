// A blue sign on two posts that says when something goes next (the boat's jetties, the balloon's field): made when the
// player comes near, painted anew when what it says changes, let go again.
import type { Group, MeshStandardMaterial, Object3D } from 'three';
import { me } from '../state.ts';
import { dropPostSign, postSign } from './postSign.ts';
import { standOn } from './ground/standOn.ts';

/** How far off one is made and let go (m). */
const NEAR = 160;
/** `title` large, `name` small to its right; one or two rows: what, and when. */
export type SignText = { title: string; name: string; rows: readonly (readonly [string, string])[] };

function paint(d: CanvasRenderingContext2D, { title, name, rows }: SignText) {
    d.fillStyle = '#1f4d73'; d.fillRect(0, 0, 512, 256);
    d.strokeStyle = '#eef0ea'; d.lineWidth = 6; d.strokeRect(9, 9, 494, 238);
    d.fillStyle = '#eef0ea'; d.textBaseline = 'middle';
    d.font = '700 46px system-ui, sans-serif'; d.fillText(title, 34, 54);
    d.font = '400 28px system-ui, sans-serif'; d.textAlign = 'right'; d.fillText(name, 478, 56);
    d.fillRect(34, 88, 444, 3);
    rows.forEach(([what, when], i) => {
        const y = rows.length > 1 ? 130 + i * 68 : 162;
        d.textAlign = 'right'; d.font = '700 44px system-ui, sans-serif'; d.fillText(when, 478, y);
        const room = 430 - d.measureText(when).width;
        d.textAlign = 'left'; d.font = '500 38px system-ui, sans-serif'; d.fillText(what, 34, y, room);
    });
}

/** The signs of one feature, under `root`; `posts`: its material for wood. */
export class TimeSigns {
    private readonly made = new Map<string, { sign: Group; text: string }>();
    constructor(private readonly root: Object3D, private readonly posts: MeshStandardMaterial) {}
    /** Once a second or so: the sign `key` at (x, z), its board facing along `yaw`. */
    keep(key: string, x: number, z: number, yaw: number, say: () => SignText) {
        const have = this.made.get(key);
        if (Math.hypot(x - me.position.x, z - me.position.z) > NEAR) { if (have) this.drop(key); return; }
        const s = say(), text = JSON.stringify(s), y = standOn(x, z)?.y;
        if (y === undefined) return;
        if (have) have.sign.position.y = y;
        if (have?.text === text) return;
        if (have) this.drop(key);
        const sign = postSign({ w: 1.7, y: 1.55, at: 0.82, top: 1.98 }, this.posts, (d) => paint(d, s));
        sign.position.set(x, y, z); sign.rotation.y = yaw;
        this.root.add(sign);
        this.made.set(key, { sign, text });
    }
    private drop(key: string) { dropPostSign(this.made.get(key)!.sign); this.made.delete(key); }
    dispose() { for (const k of [...this.made.keys()]) this.drop(k); }
}
