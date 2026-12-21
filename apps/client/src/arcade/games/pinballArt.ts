// Screen-printed layers. The renderer caches these at the cabinet's pixel density.
type G = CanvasRenderingContext2D;
export function sky(g: G, ...colours: string[]) {
    const grad = g.createLinearGradient(0, 0, 0, 285);
    colours.forEach((c, i) => grad.addColorStop(i / (colours.length - 1), c));
    g.fillStyle = grad;
    g.fillRect(0, 0, 240, 320);
}
export function shape(g: G, colour: string, path: string) {
    g.fillStyle = colour;
    const outline = new Path2D(path);
    g.fill(outline);
}
export function disc(g: G, x: number, y: number, r: number, colour: string | CanvasGradient) {
    g.beginPath();
    g.arc(x, y, r, 0, 2 * Math.PI);
    g.fillStyle = colour;
    g.fill();
}

export function lake(g: G) {
    sky(g, '#060f32', '#363384', '#ee739a', '#12446b', '#050e24');
    for (let i = 1; i < 145; i++) disc(g, i * 83 % 213, i * i * 13 % 141, i % 4 * .15, '#fafaffaa');
    disc(g, 151, 77, 28, '#ffe4aa');
    disc(g, 151, 77, 32, '#ffdcc136');
    for (let j = 0; j < 3; j++) {
        const c = ['#714188', '#292758', '#091733'][j]!;
        for (let x = 0; x < 218; x += 2) {
            const y = 110 + 16 * j + Math.sin(x / 24 + j) * 10 + Math.sin(x * 13) * 4;
            shape(g, c, `M${x} ${y - 10}l-4 18h2l-4 9h12l-4 -9h2Z`);
            g.fillRect(x, y + 9, 3, 160 - y);
        }
    }
    for (let i = 1; i < 380; i++) {
        const x = i * 73 % 215;
        g.fillStyle = Math.abs(x - 147) < 14 + i % 23 ? '#ffbad366' : '#52dcfa44';
        g.fillRect(x, 169 + i * 31 % 107, i % 12, .7);
    }
    shape(g, '#ffdc923d', 'M47 84L210 49V97Z');
    shape(g, '#101333', 'M18 168L33 143H57L89 168ZM34 83L45 69L56 83Z');
    shape(g, '#ffddbf', 'M39 88H51L56 145H34Z');
    shape(g, '#de395c', 'M38 99L52 94L53 106L37 112ZM36 124L54 118L55 130L35 138Z');
    g.fillStyle = '#fff499';
    g.fillRect(39, 82, 12, 7);
}

export function locomotive(g: G) {
    sky(g, '#201730', '#b53825', '#ffa635', '#682630', '#150e21');
    const ink = '#241526';
    g.save();
    g.translate(111, 121);
    for (let i = 0; i < 36; i++) {
        g.rotate(Math.PI / 18);
        shape(g, '#ffda6f42', 'M0 0L-6 -140H6Z');
    }
    g.restore();
    for (let i = 0; i < 17; i++) {
        disc(g, 80 + i * 7, 85 - i * 3 + 6 * Math.sin(i), 12 + i % 7, ink);
    }
    shape(g, ink, 'M19 157L71 143L154 148L208 164V193H19ZM85 88H137L128 105V129H94V105Z');
    shape(g, '#ae3826', 'M89 94H133L131 98H91ZM99 108H123V111H99Z');
    for (const x of [44, 178]) {
        disc(g, x, 161, 17, ink);
        disc(g, x, 161, 14, '#ffb440');
        disc(g, x, 161, 12, ink);
        for (let i = 0; i < 10; i++) disc(g, x + Math.cos(i * .628) * 9, 161 + Math.sin(i * .628) * 9, 2, '#c8532d');
    }
    disc(g, 111, 139, 34, ink);
    disc(g, 111, 139, 31, '#e78f49');
    disc(g, 111, 139, 29, '#39243a');
    for (let i = 0; i < 16; i++) disc(g, 111 + Math.cos(i * .393) * 26, 139 + Math.sin(i * .393) * 26, 1.4, '#faac51');
    shape(g, ink, 'M90 195L38 278H184L132 195Z');
    for (let i = 0; i < 9; i++) {
        g.fillStyle = '#894035';
        g.fillRect(88 - 5 * i, 202 + i * 9, 46 + 10 * i, 3);
    }
    shape(g, '#fa9044', 'M93 196L46 275H52L96 196ZM129 196L176 275H170L126 196Z');
}

export function parcel(g: G) {
    sky(g, '#091849', '#1067b2', '#093987', '#061638');
    for (let y = -80; y < 360; y += 12) {
        for (const d of [-110, 110]) shape(g, '#84dbff26', `M0 ${y}l220 ${d}v.5L0 ${y + .5}Z`);
    }
    for (const [x, y, scale] of [[48, 147, .8], [172, 142, 1], [92, 81, .65], [103, 140, 1.3], [71, 220, .55], [150, 233, .7]] as const) {
        g.save();
        g.translate(x, y);
        g.scale(scale, scale);
        shape(g, '#061433', 'M-34 -10L0 -27L34 -10V13L0 30L-34 13Z');
        shape(g, '#ffbd29', 'M-32 -10L0 -26L32 -10L0 6Z');
        shape(g, '#dc6532', 'M-32 -9L0 7V28L-32 12Z');
        shape(g, '#a83a28', 'M32 -9L0 7V28L32 12Z');
        shape(g, '#ffe89b', 'M-20 -16L12 0V22L20 18V-4L-12 -20Z');
        shape(g, '#fff2cd', 'M-25 0L-8 8V18L-25 10Z');
        g.restore();
    }
}
