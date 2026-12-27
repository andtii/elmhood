// What the boards with times have in common, drawn on a canvas in units of their own: colours, a title over them, the columns'
// heads, and text cut where its column ends. The station's monitors (hall/monitorDraw.ts), the board of passing trains (trains/passBoard.ts).
export type G = CanvasRenderingContext2D;
export const HEAD = 'Fredoka, system-ui, sans-serif', BODY = 'Nunito, system-ui, sans-serif';
export const BACK = '#131A30', DIM = '#A9B4D0', SOFT = '#C9D1E6', SKY = '#A9D8EE', GOLD = '#F2C14E', RULE = '#3B4770';

let fonts: Promise<unknown> | null = null;
/** Once the fonts are here (a canvas doesn't wait for them by itself). */
export const fontsReady = () => (fonts ??= Promise.all([document.fonts.load(`600 40px ${HEAD}`, 'Åäö'), document.fonts.load(`600 40px ${BODY}`, 'Åäö')]).catch(() => null));

export function write(g: G, text: string, x: number, y: number, width = Infinity) {
    let s = text;
    while (g.measureText(s).width > width && s.length > 2) s = `${s.slice(0, -2).trimEnd()}…`;
    g.fillText(s, x, y);
}

/** Clears the board, `w` × `h`, and writes its title and what stands to the right of it; `warn`: in gold. */
export function head(g: G, title: string, right: string, w: number, warn = false, h = 700) {
    g.fillStyle = BACK; g.fillRect(0, 0, w, h);
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.fillStyle = '#FFFFFF'; g.font = `600 52px ${HEAD}`; g.fillText(title, 36, 72);
    g.fillStyle = warn ? GOLD : SKY; g.font = `600 28px ${BODY}`; g.textAlign = 'right'; g.fillText(right, w - 36, 68); g.textAlign = 'left';
}

export const heads = (g: G, y: number, l: [string, number][]) => { g.fillStyle = DIM; g.font = `600 24px ${BODY}`; for (const [t, x] of l) g.fillText(t, x, y); };
