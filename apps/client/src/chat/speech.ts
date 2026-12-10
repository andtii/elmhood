// What somebody says, in a bubble over their head: a sprite in a group of its own on the avatar,
// drawn again when the text changes. The avatar's own dispose (which frees every Sprite under it)
// frees it too.
import { CanvasTexture, Group, Sprite, SpriteMaterial, SRGBColorSpace } from 'three';
import { wrap } from './rules.ts';

/** Canvas pixels per metre, as the name tags have. */
const PX = 160;
const FONT = '600 33px Nunito, system-ui, sans-serif', ROW = 41, MAX_W = 420, ROWS = 4, PAD_X = 20, PAD_Y = 14, TAIL = 16;
/** Metres above the name tag's middle, and where the voice chat's mark is, above that. */
const OVER_TAG = 0.26, OVER_TALK = 0.75;

type Bubble = { group: Group; sprite: Sprite; text: string; base: number };
const bubbles = new WeakMap<Group, Bubble>();

function draw(text: string): HTMLCanvasElement {
    const c = document.createElement('canvas');
    const g = c.getContext('2d')!;
    g.font = FONT;
    const lines = wrap(text, MAX_W, ROWS, (s) => g.measureText(s).width);
    const w = Math.ceil(Math.max(...lines.map((l) => g.measureText(l).width))) + PAD_X * 2, h = lines.length * ROW + PAD_Y * 2;
    c.width = w + 4; c.height = h + TAIL + 4; // resets the font
    g.font = FONT;
    g.translate(2, 2);
    g.fillStyle = 'rgba(246,239,228,0.96)';
    g.strokeStyle = 'rgba(46,58,92,0.35)';
    g.lineWidth = 2;
    const r = Math.min(24, h / 2), m = w / 2;
    g.beginPath();
    g.moveTo(r, 0); g.arcTo(w, 0, w, h, r); g.arcTo(w, h, 0, h, r);
    g.lineTo(m + 11, h); g.lineTo(m, h + TAIL); g.lineTo(m - 11, h);
    g.arcTo(0, h, 0, 0, r); g.arcTo(0, 0, w, 0, r);
    g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#2E3A5C'; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((l, i) => g.fillText(l, m, PAD_Y + ROW * (i + 0.5) + 1));
    return c;
}

function textured(text: string): { map: CanvasTexture; w: number; h: number } {
    const c = draw(text);
    const map = new CanvasTexture(c);
    map.colorSpace = SRGBColorSpace;
    return { map, w: c.width / PX, h: c.height / PX };
}

/** Show `text` over the avatar whose root is `g` ('': nothing). */
export function showSpeech(g: Group, text: string) {
    let b = bubbles.get(g);
    if (!text) { if (b) b.group.visible = false; return; }
    if (!b) {
        // over the name tag (a Sprite on the avatar itself), else over an ordinary head
        let base = 0;
        for (const c of g.children) if (c instanceof Sprite && c.name !== 'voice-talking') base = Math.max(base, c.position.y);
        const sprite = new Sprite(new SpriteMaterial({ depthWrite: false, toneMapped: false }));
        sprite.name = 'chat-speech';
        sprite.center.set(0.5, 0);
        const group = new Group();
        group.add(sprite);
        g.add(group);
        b = { group, sprite, text: '', base: base || 2 };
        bubbles.set(g, b);
    }
    if (b.text !== text) {
        b.text = text;
        const t = textured(text);
        b.sprite.material.map?.dispose();
        b.sprite.material.map = t.map;
        b.sprite.material.needsUpdate = true;
        b.sprite.scale.set(t.w, t.h, 1);
    }
    b.group.visible = true;
    const talking = g.children.some((c) => c.name === 'voice-talking' && c.visible);
    b.group.position.y = b.base + (talking ? OVER_TALK : OVER_TAG);
}
