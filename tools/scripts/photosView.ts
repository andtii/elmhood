// Where to stand in the game to see what a photo shows (`pnpm photos compare`, AGENTS.md section
// 34). Pure, tested.
import { toSwedish } from '../../packages/protocol/src/events.ts';
import type { Photo } from '../../packages/protocol/src/photos.ts';
import { bearingOf, sidesOf, yawOf, type Pt } from '../../packages/protocol/src/photoview.ts';
import { inRing } from '../../packages/protocol/src/ring.ts';

/** How much a phone's ordinary camera sees along a picture's long side (degrees). */
export const LONG_FOV = 65;
/** How high a phone is held (m), as apps/client/src/player/pin.ts has it. */
const HELD = 1.55;
const DEG = Math.PI / 180;

/** The game's camera (player/pin.ts `Pin`), and how the place was come by. */
export type View = { x: number; z: number; yaw: number; pitch: number; fov: number; from: 'the phone' | 'guessed' | 'given' };

/** `x,z,bearing[,pitch]`, as `--pose` has it. */
export type GivenPose = { x: number; z: number; bearing: number; pitch?: number };

export function parsePose(s: string): GivenPose | null {
  const v = s.split(',').map((t) => (t.trim() === '' ? NaN : Number(t)));
  if (v.length < 3 || v.length > 4 || v.some((n) => !Number.isFinite(n))) return null;
  const [x, z, bearing, pitch] = v as [number, number, number, number | undefined];
  return { x, z, bearing, ...(pitch !== undefined && { pitch }) };
}

/** A w × h picture's height in degrees, when its long side is `long` degrees. */
export const heightFov = (w: number, h: number, long = LONG_FOV) =>
  h >= w ? long : (2 * Math.atan((Math.tan((long / 2) * DEG) * h) / w)) / DEG;

/** Where a photo was taken from, as well as can be told; null when nothing tells. */
export function viewOf(p: Photo, b: { footprint: Pt[]; height: number; roof?: { height: number } } | null, o: { long?: number; pose?: GivenPose } = {}): View | null {
  const fov = heightFov(p.w, p.h, o.long);
  if (o.pose) return { x: o.pose.x, z: o.pose.z, yaw: yawOf(o.pose.bearing), pitch: (o.pose.pitch ?? 0) * DEG, fov, from: 'given' };

  const side = b && sidesOf(b.footprint).find((s) => s.i === p.side);
  // the middle of the side it shows (its walls' corners), or of the house
  const pts = side ? side.walls.flatMap((w) => [w.a, w.b]) : b ? b.footprint : [];
  const cx = pts.reduce((s, q) => s + q[0], 0) / pts.length, cz = pts.reduce((s, q) => s + q[1], 0) / pts.length;
  const tall = b ? b.height + (b.roof?.height ?? 0) : 0;
  const lookUp = (d: number) => Math.atan2(tall / 2 - HELD, d);

  // a fix inside the house is no place to stand
  if (p.x !== undefined && p.z !== undefined && !(b && inRing(b.footprint, p.x, p.z))) {
    if (p.bearing === undefined && !b) return null;
    const bearing = p.bearing ?? bearingOf(cx - p.x, cz - p.z);
    const pitch = p.pitch !== undefined ? p.pitch * DEG : b ? lookUp(Math.hypot(cx - p.x, cz - p.z)) : 0;
    return { x: p.x, z: p.z, yaw: yawOf(bearing), pitch, fov, from: 'the phone' };
  }
  if (!side) return null;
  // straight out from the side, far enough off to see all of it
  const half = Math.tan((fov / 2) * DEG);
  const d = Math.min(40, Math.max(5, (side.width * 0.55 * p.h) / (half * p.w), (tall * 0.55) / half));
  return { x: cx + side.nx * d, z: cz + side.nz * d, yaw: yawOf(side.bearing + 180), pitch: lookUp(d), fov, from: 'guessed' };
}

/** The game's `?date=` and `?time=` for when a photo was taken: the same season and light. Never
 *  dusk, though: a phone brightens that, the game doesn't, and colours are what is compared. */
export function momentOf(at: number): { date: string; time: string } {
  const s = new Date(toSwedish(at)).toISOString(), date = s.slice(0, 10), month = Number(s.slice(5, 7));
  const [early, late] = month >= 11 || month <= 1 ? ['10:30', '13:00'] : ['08:00', '16:30'];
  const time = s.slice(11, 16);
  return { date, time: time < early! ? early! : time > late! ? late! : time };
}
