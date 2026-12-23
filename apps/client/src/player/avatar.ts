// What every figure in town is to those who move it (kuller/avatar.ts makes them), and a name tag.
import { CanvasTexture, SRGBColorSpace, Sprite, SpriteMaterial, type Group } from 'three';

export interface Avatar {
    group: Group;
    /** Advance the procedural animation: dt in s, horizontal speed in m/s, anim ('idle'|'walk'|'run'|'fly'|...),
     *  dir = direction of travel relative to facing (radians, rotation.y sense; 0 = forwards). */
    update(dt: number, speed: number, anim: string, dir?: number, playerId?: number): void;
    /** Whether the figure is speaking: its mouth moves, and its hands now and then. */
    talk(on: boolean): void;
    /** A lit flashlight in the right hand (flashlight/), or none. */
    torch(on: boolean): void;
    dispose(): void;
}

export function nameTag(text: string) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const g = c.getContext('2d')!;
    g.font = '600 30px system-ui, sans-serif';
    const w = Math.min(g.measureText(text).width + 28, 256);
    g.fillStyle = 'rgba(15,20,25,0.65)';
    g.beginPath(); g.roundRect((256 - w) / 2, 10, w, 44, 22); g.fill();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 128, 33, 230);
    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    const s = new Sprite(new SpriteMaterial({ map: tex, depthWrite: false }));
    s.scale.set(1.6, 0.4, 1);
    s.position.y = 2.15;
    return s;
}
