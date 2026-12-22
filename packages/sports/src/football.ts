import { clamp } from '../../gamekit/src/num.ts';
import type { SportRules } from './team.ts';

/** Football on a small pitch with low boards: four a side and a keeper, five-a-side goals. */
export const FOTBOLL: SportRules = {
    football: true, corner: 2, goalLine: 1.5, goalW: 4.2, goalH: 1.9, goalD: 0.9, team: 4,
    speed: 6, sprint: 7.8, accel: 20, reach: 0.42,
    shotMin: 13, shotMax: 27, passMax: 19, roll: 2, bounce: 0.6, shootFrom: 14,
    seconds: 300, overtime: 120,
    ball: 0.13, loft: 1.9, keeperReach: 1.15, keeperSpeed: 5.6,
};

// How much time the computer gives a lone side on the ball. Both human
// sides (or neither) always play at the normal tempo.
export function pressTempo(margin: number): number {
    return clamp(0.9 + margin * 0.1, 0.72, 1.06);
}

// Lateral acceleration in metres/s². Bend back towards the far corner.
// A tapped shot stays straight and low.
export function bend(y: number, charge: number): number {
    return -clamp(y, -1, 1) * charge * 9;
}
