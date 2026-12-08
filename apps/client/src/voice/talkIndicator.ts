// The speaking indicator: a small speech bubble with sound waves above an avatar's name tag.
// It is added to the avatar's group on first use and owns its texture and material, so the
// avatar's own dispose (which frees every Sprite in its group) frees it too.
import { Box3, CanvasTexture, Sprite, SpriteMaterial, SRGBColorSpace, type Group } from 'three';

const indicators = new WeakMap<Group, Sprite>();
const box = new Box3();

function makeIndicator(): Sprite {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const g = c.getContext('2d')!;
    g.fillStyle = 'rgba(15,20,25,0.7)';
    g.beginPath(); g.arc(32, 30, 26, 0, Math.PI * 2); g.moveTo(20, 50); g.lineTo(16, 62); g.lineTo(32, 54); g.fill();
    g.strokeStyle = '#7fe08a'; g.lineWidth = 5; g.lineCap = 'round';
    for (const [x, h] of [[20, 10], [32, 20], [44, 10]]) { g.beginPath(); g.moveTo(x, 30 - h / 2); g.lineTo(x, 30 + h / 2); g.stroke(); }
    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    const s = new Sprite(new SpriteMaterial({ map: tex, depthWrite: false }));
    s.name = 'voice-talking';
    s.scale.set(0.42, 0.42, 1);
    return s;
}

/** Show or hide the speaking indicator above the avatar whose root is `g`. */
export function showTalking(g: Group, on: boolean) {
    let s = indicators.get(g);
    if (!s) {
        if (!on) return;
        s = makeIndicator();
        // above the name tag if there is one (a Sprite child), else above the figure
        let top = 0;
        for (const c of g.children) if (c instanceof Sprite) top = Math.max(top, c.position.y + 0.45);
        if (!top) top = box.setFromObject(g).max.y - g.position.y + 0.35;
        s.position.y = top;
        g.add(s);
        indicators.set(g, s);
    }
    s.visible = on;
}
