// A building from above with the sides already photographed in green: what is left to walk to.
import { sideNameSv, sidesOf, type Pt, type Side } from '@elmhood/protocol';

/** What people call a side: the front, the back, or by the compass. */
export function sideLabel(sides: Side[], i: number | null, front: number | null): string {
    const s = sides.find((x) => x.i === i);
    if (!s) return 'Vilken sida?';
    const n = sideNameSv(s), name = n[0]!.toUpperCase() + n.slice(1);
    if (front === null) return name;
    return s.i === front ? `Framsidan (${n.replace(' sidan', '')})` : s.i === (front + 2) % 4 ? `Baksidan (${n.replace(' sidan', '')})` : name;
}

/** "Saknas: baksidan, östra sidan", or that every side has a photo. */
export function missingText(ring: Pt[], covered: Set<number>, front: number | null): string {
    const sides = sidesOf(ring), left = sides.filter((s) => !covered.has(s.i));
    if (!left.length) return 'Alla sidor är med';
    const name = (s: Side) => (s.i === front ? 'framsidan' : front !== null && s.i === (front + 2) % 4 ? 'baksidan' : sideNameSv(s));
    return `Saknas: ${left.map(name).join(', ')}`;
}

export function Outline(p: { ring: Pt[]; covered: Set<number>; at?: { x?: number; z?: number }; size?: number }) {
    const xs = p.ring.map((q) => q[0]), zs = p.ring.map((q) => q[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
    const span = Math.max(maxX - minX, maxZ - minZ), pad = span * 0.18, w = span + 2 * pad;
    const x0 = (minX + maxX) / 2 - w / 2, z0 = (minZ + maxZ) / 2 - w / 2;
    return (
        <svg class="outline" viewBox={`${x0} ${z0} ${w} ${w}`} width={p.size ?? 84} height={p.size ?? 84} aria-hidden="true">
            <polygon points={p.ring.map((q) => q.join(',')).join(' ')} fill="#F6EFE433" />
            {sidesOf(p.ring).map((s) => s.walls.map((e) => (
                <line x1={e.a[0]} y1={e.a[1]} x2={e.b[0]} y2={e.b[1]} stroke={p.covered.has(s.i) ? '#5fd07f' : '#F6EFE4'} stroke-opacity={p.covered.has(s.i) ? 1 : 0.55}
                    stroke-width={w * (p.covered.has(s.i) ? 0.06 : 0.035)} stroke-linecap="round" />
            )))}
            {p.at?.x !== undefined && p.at.z !== undefined && (
                <circle cx={Math.max(x0 + w * 0.05, Math.min(x0 + w * 0.95, p.at.x))} cy={Math.max(z0 + w * 0.05, Math.min(z0 + w * 0.95, p.at.z))} r={w * 0.05} fill="#4aa3ff" stroke="#fff" stroke-width={w * 0.015} />
            )}
        </svg>
    );
}
