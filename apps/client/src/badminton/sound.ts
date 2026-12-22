import { synth } from '../ambience/synth.ts';
import { badminton as B } from '@elmhood/sports';

const { tone, hiss } = synth({ tone: .005, hiss: .004 });

export function badSound(k: number, mine: boolean) {
    if (k >= B.POINT) {
        tone(305, .06, .16);
        if (k === B.CLOSE) tone(225, .08, .18, 'triangle', .09);
        tone(mine ? 880 : 485, .2, .14, 'sine', .19);
    } else {
        const hard = k === B.SMASH, soft = k === B.DROP;
        hiss(hard ? .12 : .055, hard ? .58 : .2, soft ? 4300 : 2400, 1.2);
        tone(soft ? 2250 : hard ? 1180 : 1680, .052, soft ? .15 : .31, 'triangle', 0, .65);
        if (hard) tone(265, .13, .29, 'triangle', .015, .44);
    }
}
