// What `pnpm card` makes of the icon (apps/client/public/favicon.svg). Pure, tested (card.test.ts).

/** The icon with round corners as it is, filling its square (iOS rounds it), or so that a circle of
 *  four fifths of it holds the face (Android cuts it as it likes). */
export function iconSvg(svg: string, kind: 'round' | 'full' | 'maskable'): string {
    if (kind === 'round') return svg;
    const full = svg.replace('width="64" height="64" rx="14"', 'width="64" height="64"');
    if (full === svg) throw new Error('favicon.svg: no rounded square to take the corners off');
    return kind === 'full' ? full : full.replace('viewBox="0 0 64 64"', 'viewBox="-10 -18 84 84"').replace(/<clipPath.*<\/clipPath>/, '').replace(' clip-path="url(#r)"', '').replace('<rect width="64" height="64"', '<rect x="-20" y="-20" width="104" height="104"');
}

/** An .ico that holds one PNG. */
export function icoOf(png: Buffer, size: number): Buffer {
    const head = Buffer.alloc(22);
    head.writeUInt16LE(1, 2); head.writeUInt16LE(1, 4);            // an icon, one picture
    head[6] = size % 256; head[7] = size % 256;
    head.writeUInt16LE(1, 10); head.writeUInt16LE(32, 12);         // planes, bits a pixel
    head.writeUInt32LE(png.length, 14); head.writeUInt32LE(22, 18);
    return Buffer.concat([head, png]);
}
