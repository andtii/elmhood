// The top of what one stands on at a point, for a tile.tsx (its `topAt` prop): the generated street
// surface over the terrain there (pavement, kerb, refuge island, raised plaza, footway), as the
// physics has it, no higher than OVER over the terrain (standOn.ts); else the terrain. Asked while
// the tile.tsx builds, after its tile's ground is solid (Tile.tsx mounts it then).
import { standOn } from './standOn.ts';

/** `topAt` for a tile whose terrain is `heightAt`. */
export function topAtOf(heightAt: (x: number, z: number) => number) {
    return (x: number, z: number) => standOn(x, z)?.y ?? heightAt(x, z);
}
