import { synth } from '../ambience/synth.ts';
import type { PinballHit } from './games/flipper.ts';

const { tone, hiss } = synth({ tone: .002, hiss: .001 });

export function pinballSound(hit: PinballHit) {
    switch (hit) {
        case 'flip':
            hiss(.048, .22, 1850);
            tone(180, .07, .13, 'triangle', 0, .45);
            break;
        case 'launch':
            hiss(.19, .2, 680);
            tone(340, .17, .08, 'triangle', 0, .33);
            break;
        case 'pop':
            hiss(.07, .21, 420);
            tone(740, .22, .08);
            tone(1490, .09, .04);
            break;
        case 'bell':
            tone(523, 1.3, .11);
            tone(1048, .83, .052);
            tone(1564, .58, .035);
            break;
        case 'target':
            hiss(.05, .18, 2450);
            tone(988, .34, .075);
            break;
        case 'bonus':
            [659, 831, 988, 1319].forEach((hz, i) => tone(hz, .32, .09, 'sine', i * .07));
            break;
        case 'drain':
            tone(220, .45, .08, 'triangle', 0, .32);
            break;
    }
}
