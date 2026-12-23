// Where one stands to a portal in the town. Pure.

/** Its middle, the way it faces, and how far to each side of its middle one still walks into it (m). */
export type PortalPlace = { x: number; z: number; yaw: number; half: number };

export function placeOf({ x: px, z: pz, yaw, half }: PortalPlace) {
    /** the way its face looks */
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    /** How far (x, z) is before its face (+), behind it (-), and to its side. */
    const local = (x: number, z: number) => { const dx = x - px, dz = z - pz; return { ahead: dx * fx + dz * fz, side: dx * fz - dz * fx }; };
    return {
        local,
        /** Near enough before it to be offered it. */
        at(x: number, z: number): boolean { const p = local(x, z); return p.ahead > -0.5 && p.ahead < 7 && Math.abs(p.side) < 3.5; },
        /** In it: walking into it takes one through. */
        inside(x: number, z: number): boolean { const p = local(x, z); return Math.abs(p.ahead) < 0.6 && Math.abs(p.side) < half; },
        /** The point `m` metres before its face. */
        before: (m: number) => ({ x: px + fx * m, z: pz + fz * m }),
    };
}
