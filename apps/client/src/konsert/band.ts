// The band on the stage: four made-up Kuller figures, new ones for each concert, who play when the shared clock says so.
import { Group, Mesh, type BufferGeometry } from 'three';
import { makeKullerAvatar } from '../kuller/avatar.ts';
import { FB } from '../kuller/figure.ts';
import { randomLook, type CharacterLook } from '../kuller/look.ts';
import { figureMaterial } from '../kuller/material.ts';
import { rng } from '../world/nature/rand.ts';
import { BAND, guitar, stick } from './model.ts';
import { DECK } from './place.ts';
import type { Now } from './program.ts';

/** How high a sitting figure's seat is over its feet (m), as the arcade's guests; the stool's. */
const SIT_TOP = 0.42, STOOL = 0.5;
/** Beats a second: the figures' own dance keeps the same. */
const BEAT = 2;
type Player = { a: ReturnType<typeof makeKullerAvatar>; seed: number };

/** What the four of concert `n` look like: each their own, all in the band's colour. */
export function looks(n: number): CharacterLook[] {
    const r = rng(7001 + n * 13), colours = ['#C9503A', '#3B4A6B', '#6FA06A', '#F2C14E', '#8C5BA8'], c = colours[Math.floor(r() * colours.length)]!;
    return BAND.map((_, i) => {
        const l = randomLook(r);
        l.jacket = c; l.top = i % 2 ? 'tshirt' : 'jacket'; l.bottom = 'trousers'; l.hat = i === 3 ? 'cap' : 'none';
        l.accessories = l.accessories.filter((a) => a === 'glasses' || a === 'beard');
        return l;
    });
}

export class Band {
    readonly root = new Group();
    private readonly players: Player[];
    private readonly geos: BufferGeometry[] = [];

    constructor(readonly n: number) {
        this.players = looks(n).map((look, i) => {
            const a = makeKullerAvatar(look, undefined, 0.13 + i * 0.23), at = BAND[i]!;
            a.group.position.set(at.x, DECK.h + 0.02 + (i === 3 ? STOOL - SIT_TOP : 0), at.z);
            a.group.rotation.y = i === 1 ? 0.22 : i === 2 ? -0.22 : 0;
            this.root.add(a.group);
            const hang = (g: BufferGeometry, bone: number, down = 0) => { const m = new Mesh(g, figureMaterial); m.position.y = -down; a.bones[bone]!.add(m); this.geos.push(g); };
            // (the body's bone has its origin at the hip)
            if (i === 1 || i === 2) hang(guitar(i === 2), FB.body, a.bones[FB.body]!.position.y);
            if (i === 3) { hang(stick(), FB.handR); hang(stick(), FB.handL); }
            return { a, seed: i * 1.7 };
        });
    }

    /** One frame: `now` is what happens on stage. */
    update(dt: number, now: Now) {
        const play = now.what === 'play', beat = now.t * Math.PI * BEAT;
        this.players.forEach(({ a, seed }, i) => {
            // they take turns to jump about; the singer nearly always does
            const wild = play && Math.sin(now.t * 0.21 + seed) > (i === 0 ? -0.5 : 0.25);
            a.update(dt, 0, i === 3 ? 'sit' : play ? (wild ? 'dance' : 'still') : i === 0 || Math.sin(now.t * 1.3 + seed) > 0 ? 'wave' : 'idle', 0);
            if (!play) return;
            const r = a.bones[FB.handR]!.position, l = a.bones[FB.handL]!.position;
            if (i === 0) r.set(0.07, 1.27 + 0.01 * Math.sin(beat), -0.36);
            else if (i === 3) { r.set(0.2, 0.72 + 0.09 * Math.max(0, Math.sin(beat * 2)), -0.38); l.set(-0.24, 0.7 + 0.09 * Math.max(0, -Math.sin(beat * 2)), -0.36); }
            else { r.set(0.12, 0.8 + 0.055 * Math.sin(beat * 2), -0.35); l.set(i === 1 ? -0.36 : -0.46, (i === 1 ? 1.0 : 1.05) + 0.015 * Math.sin(now.t * 1.7), -0.33); }
        });
    }

    dispose() { for (const p of this.players) p.a.dispose(); for (const g of this.geos) g.dispose(); this.root.removeFromParent(); }
}
