// The man at the synth beside the bodega: he plays while the song is on (singer.ts), with his hands on the beat (lido.ts `hands`),
// and between the songs he waves and rests.
import { Group } from 'three';
import { makeKullerAvatar } from '../kuller/avatar.ts';
import { FB } from '../kuller/figure.ts';
import { randomLook } from '../kuller/look.ts';
import { rng } from '../world/nature/rand.ts';
import { BEAT, hands, PLAYER } from './lido.ts';
import { MID } from './place.ts';

/** The keys lie so high and so far before him (m). */
const KEYS = { y: 1.03, z: -0.36 };

export class KeysMan {
    /** (a frame of his own, not the beach's place: who stands on the beach gets a glass in the hand, kuller/avatar.ts) */
    readonly object = new Group();
    private readonly a: ReturnType<typeof makeKullerAvatar>;
    private t = 0;
    constructor(ground: (x: number, z: number) => number) {
        const look = randomLook(rng(4711)), x = MID.x + PLAYER.u, z = MID.z + PLAYER.v;
        look.top = 'tshirt'; look.jacket = '#C9503A'; look.bottom = 'trousers'; look.hat = 'cap'; look.accessories = ['glasses', 'beard'];
        this.a = makeKullerAvatar(look, undefined, 0.37);
        this.object.position.set(x, ground(x, z) + 0.025, z); this.object.rotation.y = PLAYER.yaw;
        this.object.add(this.a.group);
    }
    /** `song`: how far into the song it is (s), NaN between two. */
    tick(dt: number, song: number) {
        this.t += dt;
        const on = !Number.isNaN(song), { a } = this;
        a.update(dt, 0, on ? 'still' : this.t % 11 < 3 ? 'wave' : 'idle', 0);
        const beat = on ? song * BEAT * Math.PI : 0;
        a.group.rotation.set(0, on ? 0.09 * Math.sin(beat / 2) : 0, on ? 0.035 * Math.sin(beat) : 0);
        a.group.position.y = on ? 0.018 * Math.abs(Math.sin(beat)) : 0;
        if (!on) return;
        const h = hands(song);
        a.bones[FB.handR]!.position.set(h.rx, KEYS.y + h.ry, KEYS.z); a.bones[FB.handL]!.position.set(h.lx, KEYS.y + h.ly, KEYS.z);
    }
    dispose() { this.a.dispose(); this.object.removeFromParent(); }
}
