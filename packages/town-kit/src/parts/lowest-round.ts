/** The lowest ground along a building's ring (its frame's u and v), also between its corners, where the land may dip: its walls begin below that. */
export function lowestRound(ring: readonly (readonly [number, number])[], ground: (u: number, v: number) => number): number {
    let low = Infinity;
    ring.forEach(([u, v], i) => {
        const [p, q] = ring[(i + 1) % ring.length]!, n = Math.max(1, Math.ceil(Math.hypot(p - u, q - v)));
        for (let k = 0; k < n; k++) low = Math.min(low, ground(u + ((p - u) * k) / n, v + ((q - v) * k) / n));
    });
    return low;
}
