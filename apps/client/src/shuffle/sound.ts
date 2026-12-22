import { synth } from '../ambience/synth.ts';

const { tone, hiss } = synth({ tone: .002, hiss: .012 });
export const shufSounds = {
    push(power: number) {
        hiss(.22, .09 + .08 * power, 1050);
        tone(215, .13, .06, 'triangle', 0, .56);
    },
    glide(speed: number) { hiss(.2, .043 * speed, 650 + speed * 950, .7, 0, .04); },
    clack(v: number, g = 1) {
        const gain = Math.min(.18, .04 + v * .06) * g;
        tone(1930, .09, gain, 'triangle');
        tone(3170, .055, gain * .65);
        tone(530, .075, gain, 'sine', .007, .72);
    },
    drop(g = 1) {
        tone(153, .19, .13 * g, 'triangle', 0, .56);
        tone(102, .12, .07 * g, 'triangle', .095, .65);
    },
    glass() {
        tone(1175, .42, .07);
        tone(1760, .54, .045, 'sine', .085);
    },
};
