// The IKEA logo as a sign (Signs in @elmhood/town-kit): a yellow oval on blue with the name in it.
import type { SignStyle } from '@elmhood/town-kit';

export const ikeaLogo: SignStyle = {
    bg: '#0b57a4',
    draw: (c, w, h) => {
        c.fillStyle = '#fbd914';
        c.beginPath();
        c.ellipse(w / 2, h / 2, w * 0.47, h * 0.45, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#0b57a4';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = `900 ${h * 0.5}px "Arial Black", Verdana, Arial, sans-serif`;
        c.fillText('IKEA', w / 2, h * 0.53, w * 0.8);
    },
};
