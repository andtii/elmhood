// Whether a point lies in a ring. Imported by its path too (workers, the tools), so it stands on its own.

/** Is (x, z) inside `ring` (world x, z; the first point not repeated)? Even-odd, so a ring that crosses itself has
 *  holes. On the ring itself it is one or the other. A ring with holes: in it and in none of them. */
export function inRing(ring: readonly (readonly number[])[], x: number, z: number): boolean {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const a = ring[i]!, b = ring[j]!, az = a[1]!, bz = b[1]!;
        if ((az > z) !== (bz > z) && x < ((b[0]! - a[0]!) * (z - az)) / (bz - az) + a[0]!) inside = !inside;
    }
    return inside;
}
