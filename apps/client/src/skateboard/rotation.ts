import { wrapAngle } from '@elmhood/protocol';

/** Spin the rider round the board's centre, independent of travel and camera. */
export type Spin = { degrees: number; held: number };
export const newSpin = (): Spin => ({ degrees: 0, held: 0 });

export function stepSpin(s: Spin, steer: number, dt: number) {
    if (Math.abs(steer) > .48) {
        s.held += dt;
        // A short tap selects the flip or grab without committing to a spin.
        if (s.held > .09) s.degrees = Math.max(-540, Math.min(540, s.degrees - Math.sign(steer) * dt * 390));
    } else {
        s.held = 0;
        s.degrees += (Math.round(s.degrees / 180) * 180 - s.degrees) * Math.min(1, dt * 14);
    }
}

export function catchSpin(s: Spin) {
    const turns = Math.round(Math.abs(s.degrees) / 180);
    return { clean: Math.abs(Math.abs(s.degrees) - turns * 180) <= 79, degrees: turns * 180, reverse: turns % 2 === 1 };
}

/** A 15 degree step fits one digit. Old clients still recognise sb poses.
 * Only rotate the model, never steer the capsule by the spin. */
export function poseWithTurn(anim: string, radians: number) {
    const step = (Math.round(wrapAngle(radians) * 12 / Math.PI) + 24) % 24;
    return step ? anim + '~' + step.toString(24) : anim;
}
export function readTurn(anim: string) {
    if (anim.at(-2) !== '~') return 0;
    const step = parseInt(anim.slice(-1), 24);
    return Number.isFinite(step) ? step * Math.PI / 12 : 0;
}
export const basePose = (anim: string) => anim.at(-2) === '~' ? anim.slice(0, -2) : anim;
