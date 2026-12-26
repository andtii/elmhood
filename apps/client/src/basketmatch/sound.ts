// The basketball match's sounds, made on the spot. The ball, the steel and the net are the shooting
// game's (basket/sound.ts); here are a live game's own: soles that squeak, hands, the horn, the whistle.
import { basketball as K } from '@elmhood/sports';
import { synth } from '../ambience/synth.ts';
import { bkSounds } from '../basket/sound.ts';

const { tone, hiss } = synth({ tone: .006, hiss: .008 });

export function squeak() {
    const f = 1500 + Math.random() * 900;
    tone(f, .07, .028, 'triangle', 0, 1.35);
    hiss(.06, .035, 3800, 5);
}
const whistle = (len: number) => { for (let i = 0; i < 3; i++) tone(2750 + i * 45, len, .045, 'sine', i * .012, .985); hiss(len, .05, 3100, 7); };
const horn = (len: number) => { tone(155, len, .17, 'sawtooth', 0, .99); tone(233, len, .1, 'square', 0, .99); };

/** `near`: how loud it is from where the camera looks (0..1). */
export function liveSound(k: number, ours: boolean, mine: boolean, near: number) {
    switch (k) {
        case K.DRIBBLE: bkSounds.bounce(mine ? 4.2 : 3, .55 + near * .45); break;
        case K.BOUNCE: bkSounds.bounce(4, near); break;
        case K.SHOT: bkSounds.throw(1.4); break;
        case K.PERFECT: if (mine) { tone(988, .1, .06); tone(1480, .2, .06, 'sine', .07); } break;
        case K.PASS: hiss(.09, .16, 1500, 1.4); break;
        case K.TAKE: tone(210, .05, .1, 'triangle', 0, .7); hiss(.03, .08, 1900, 2); break;
        case K.JUMP: squeak(); break;
        case K.LEAP: squeak(); hiss(.35, .1, 800, 1.1, .05, .2); break;
        case K.STEAL: hiss(.05, .3, 2600, 1.6); tone(320, .07, .13, 'triangle', 0, .6); break;
        case K.BLOCK: hiss(.07, .42, 1100, 1.1); tone(140, .16, .28, 'sine', 0, .6); bkSounds.cheer(.25, ours ? .8 : .4); break;
        case K.RIM: bkSounds.rim(2.6); break;
        case K.GLASS: bkSounds.board(3); break;
        case K.TWO: bkSounds.swish(1.3); bkSounds.cheer(.45, ours ? 1 : .5); break;
        case K.THREE: bkSounds.swish(1.6); bkSounds.cheer(1, ours ? 1.2 : .6); break;
        case K.SLAM: bkSounds.rim(6, 1.6); tone(85, .3, .38, 'sine', 0, .55); bkSounds.swish(1); bkSounds.cheer(1, ours ? 1.4 : .7); break;
        case K.TOSS: whistle(.3); break;
        case K.OUT: whistle(.22); break;
        case K.LATE: horn(.5); break;
        case K.EXTRA: horn(.8); bkSounds.cheer(.6, .8); break;
        case K.END: horn(1.4); bkSounds.cheer(ours ? 1 : .3, 1.2); break;
    }
}
