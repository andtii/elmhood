// A place and a look as text, "x,z,yaw,pitch": what a link's ?pos= says, and what a device keeps of where one stood. World metres
// to the decimetre, angles in radians to the hundredth (yaw 0: north; pitch: up is +). The yaw and the pitch may be left out, as in
// links from before. Everything that writes or reads one does it here. Pure, tested.
import { wrapAngle } from '@elmhood/protocol';

export type Pos = { x: number; z: number; yaw?: number; pitch?: number };
/** How far down and up one can look. */
const DOWN = -1.4, UP = 1.2;

// (+ 0: never "-0.0")
const text = (v: number, digits: number) => (Number(v.toFixed(digits)) + 0).toFixed(digits);
export const writePos = ({ x, z, yaw, pitch }: Pos): string =>
    [text(x, 1), text(z, 1), ...(yaw === undefined ? [] : [text(wrapAngle(yaw), 2), ...(pitch === undefined ? [] : [text(pitch, 2)])])].join();

/** null: it says no place. */
export function readPos(said: string | null | undefined): Pos | null {
    const n = said?.split(',').map((v) => (v.trim() ? Number(v) : NaN));
    if (!n || n.length < 2 || !n.every(Number.isFinite)) return null;
    const [x, z, yaw, pitch] = n as [number, number, number?, number?];
    return { x, z, ...(yaw !== undefined && { yaw }), ...(pitch !== undefined && { pitch: Math.max(DOWN, Math.min(UP, pitch)) }) };
}
