// A Kuller figure behind the same Avatar interface as the old procedural person, so Player and
// RemotePlayers keep their movement, network and camera code. The face follows what the figure
// does: blowing into the hands looks cold, a long run looks tired, taking off looks surprised.
import { Group, Sprite } from 'three';
import type { Avatar } from '../player/avatar.ts';
import { nameTag } from '../player/avatar.ts';
import { buildFigure } from './figure.ts';
import { makeFigureAnimator, type Expression } from './animate.ts';
import type { CharacterLook } from './look.ts';

export function makeKullerAvatar(look: CharacterLook, name?: string, seed = 0, child = false): Avatar & { top: number } {
    const g = new Group();
    const fig = buildFigure(look, child);
    g.add(fig.mesh);
    const anim = makeFigureAnimator(fig.bones, fig.dims, fig.mesh, seed);
    anim.update(0, 0, 'idle');
    if (name) { const tag = nameTag(name); tag.position.y = fig.dims.top + 0.35; g.add(tag); }

    let ran = 0, rest = 0, surprised = 0, last = 'idle';
    const update = (dt: number, speed: number, a: string, dir?: number) => {
        if (a === 'fly' && last !== 'fly') surprised = 1.2;
        last = a;
        surprised = Math.max(0, surprised - dt);
        if (a === 'run') { ran += dt; rest = 0; } else if (a === 'idle' || a === 'blow') { rest += dt; if (rest > 4) ran = 0; }
        const e: Expression = surprised > 0 ? 'forvanad' : a === 'blow' ? 'frusen' : ran > 8 ? 'trott' : 'glad';
        if (anim.expression !== e) anim.setExpression(e);
        anim.update(dt, speed, a, dir);
    };
    return {
        group: g,
        top: fig.dims.top,
        update,
        dispose: () => {
            fig.mesh.geometry.dispose();
            fig.mesh.skeleton.dispose();
            g.traverse((o) => { if (o instanceof Sprite) { o.material.map?.dispose(); o.material.dispose(); } });
        },
    };
}

/** 0..1 from a string, so each person's idle timing differs a little. */
export function seedOf(s: string | number) {
    let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return (h % 1000) / 1000;
}
