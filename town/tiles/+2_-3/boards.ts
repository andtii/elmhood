// What is painted on the text boards in park.ts:
//   - drawCourse: Älmhult Discgolfpark's board at the first tee. Sage green, the name top left, the
//     club badge faint top right, six panels of rules and welcome text in Swedish and English
//     (drawn as headings and lines of small print), and the sponsor column on the right;
//   - drawBanner: the white sponsor banner below it;
//   - drawDogPark: the name board at Hundleksparken's gate.
const SANS = 'Helvetica, Arial, sans-serif';

export function drawCourse(c: CanvasRenderingContext2D, w: number, h: number) {
    const col = w * 0.79;
    c.fillStyle = '#a3b382'; c.fillRect(0, 0, col, h);                 // main board
    c.fillStyle = '#dfe5cf'; c.fillRect(col + w * 0.01, 0, w - col - w * 0.01, h); // sponsor column
    c.fillStyle = '#3d4a33';
    c.font = `700 ${h * 0.085}px ${SANS}`; c.textBaseline = 'top'; c.textAlign = 'left';
    c.fillText('Älmhult', w * 0.03, h * 0.05);
    c.fillText('Discgolfpark', w * 0.03, h * 0.14);
    // the badge, faint, top right of the main board
    const bx = col * 0.86, by = h * 0.15, br = h * 0.11;
    c.globalAlpha = 0.35;
    c.strokeStyle = '#3d4a33'; c.lineWidth = br * 0.12;
    c.beginPath(); c.arc(bx, by, br, 0, Math.PI * 2); c.stroke();
    c.font = `700 ${br * 0.42}px ${SANS}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('★★★', bx, by - br * 0.25);
    c.font = `700 ${br * 0.3}px ${SANS}`; c.fillText('ÄLMHULT', bx, by + br * 0.2);
    c.globalAlpha = 1;
    // six panels: welcome, rules and good luck, in Swedish and English
    const heads = [['Välkommen!', 'Welcome!', 'Grundregler'], ['Lycka till och ha kul!', 'Good luck and have fun!', 'Banregler']];
    const pw = col * 0.3, ph = h * 0.3, gx = col * 0.025, top = h * 0.33;
    for (let r = 0; r < 2; r++) for (let k = 0; k < 3; k++) {
        const x = gx + k * (pw + gx), y = top + r * (ph + h * 0.03);
        c.fillStyle = '#c3cea8'; c.fillRect(x, y, pw, ph);
        c.fillStyle = '#34402c'; c.textAlign = 'left'; c.textBaseline = 'top';
        c.font = `700 ${ph * 0.13}px ${SANS}`;
        c.fillText(heads[r][k], x + pw * 0.06, y + ph * 0.08, pw * 0.88);
        c.fillStyle = 'rgba(52,64,44,0.55)';
        for (let l = 0; l < 5; l++) c.fillRect(x + pw * 0.06, y + ph * (0.32 + l * 0.12), pw * (l === 4 ? 0.5 : 0.86), ph * 0.035);
    }
    // sponsor column: heading and a stack of logo plates
    c.fillStyle = '#34402c'; c.textAlign = 'center'; c.textBaseline = 'top';
    c.font = `700 ${h * 0.06}px ${SANS}`;
    const cx = col + (w - col) / 2;
    c.fillText('Sponsorer', cx, h * 0.04);
    const tint = ['#4a7fbf', '#2f2f2f', '#c8452f', '#3f8f4a', '#d9a02f', '#6a4fa0', '#2f6f8f'];
    for (let i = 0; i < 7; i++) {
        const y = h * (0.14 + i * 0.12), x0 = col + w * 0.025, pw2 = w - col - w * 0.04;
        c.fillStyle = '#ffffff'; c.fillRect(x0, y, pw2, h * 0.095);
        c.fillStyle = tint[i]; c.fillRect(x0 + pw2 * 0.25, y + h * 0.025, pw2 * 0.5, h * 0.045);
    }
}

export function drawBanner(c: CanvasRenderingContext2D, w: number, h: number) {
    c.fillStyle = '#f4f4f0'; c.fillRect(0, 0, w, h);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `italic 800 ${h * 0.42}px ${SANS}`;
    const word1 = 'disc', word2 = 'sport';
    const w1 = c.measureText(word1).width, w2 = c.measureText(word2).width, x0 = w / 2 - (w1 + w2) / 2;
    c.textAlign = 'left';
    c.fillStyle = '#5a8f2e'; c.fillText(word1, x0, h * 0.4);
    c.fillStyle = '#3b3b3b'; c.fillText(word2, x0 + w1, h * 0.4);
    c.textAlign = 'center';
    c.fillStyle = '#4a4a4a'; c.font = `italic 600 ${h * 0.14}px Georgia, serif`;
    c.fillText('The Discgolfers Supplier', w / 2, h * 0.78);
}

function waymark(c: CanvasRenderingContext2D, w: number, h: number, label: string) {
    c.fillStyle = '#2f5a3a'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#e9efe4'; c.lineWidth = h * 0.05; c.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12);
    c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `700 ${h * 0.34}px ${SANS}`;
    c.fillText(label, w / 2, h * 0.52, w * 0.9);
}

export const drawDogPark = (c: CanvasRenderingContext2D, w: number, h: number) => waymark(c, w, h, 'Hundleksparken');
export const drawNextTee = (c: CanvasRenderingContext2D, w: number, h: number) => waymark(c, w, h, '← HÅL 9  50 M');
