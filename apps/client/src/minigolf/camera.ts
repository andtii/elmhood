/** Where the camera is behind a ball lying at (x, y, z), and what it looks at, both in three's axes; `zoom` over 1 on a narrow screen. */
export const behind = (x: number, y: number, z: number, zoom = 1) => ({ eye: [x, z + 1.88 * zoom, -y + 2.86 * zoom] as const, at: [x, z, -y - 1.76 * zoom] as const });
