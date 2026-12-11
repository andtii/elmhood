// Snow or rain over the title screen's town, as hard as it falls in Älmhult now: a 2D canvas of
// at most a few hundred specks, drawn only while something falls.

type Speck = { x: number; y: number; v: number; s: number; p: number };

export function makeFall(canvas: HTMLCanvasElement) {
    const g = canvas.getContext('2d');
    const specks: Speck[] = [];
    let w = 0, h = 0, drawn = false;
    const fresh = (top: boolean): Speck => ({ x: Math.random() * w, y: top ? -10 : Math.random() * h, v: 0.6 + Math.random() * 0.6, s: 0.6 + Math.random() * 1.4, p: Math.random() * 6.28 });

    return {
        /** `snow`, `rain`: 0..1 how hard; `wind`: −1..1 sideways. */
        update(dt: number, snow: number, rain: number, wind: number) {
            if (!g) return;
            const cw = canvas.clientWidth, ch = canvas.clientHeight;
            if (cw !== w || ch !== h) { w = canvas.width = cw; h = canvas.height = ch; specks.length = 0; }
            const want = Math.round(Math.min(1, snow + rain) * Math.min(320, w * h / 4000));
            if (!want && !drawn) return;
            while (specks.length < want) specks.push(fresh(false));
            if (specks.length > want) specks.length = want;
            g.clearRect(0, 0, w, h);
            drawn = want > 0;
            if (!drawn) return;
            const isSnow = snow >= rain;
            g.fillStyle = 'rgba(255,255,255,0.85)';
            g.strokeStyle = 'rgba(220,232,245,0.55)';
            g.lineWidth = 1.2;
            g.beginPath();
            for (const p of specks) {
                if (isSnow) {
                    p.p += dt * 1.6;
                    p.y += dt * 55 * p.v * (0.6 + p.s * 0.3);
                    p.x += dt * (Math.sin(p.p) * 14 + wind * 40);
                    g.moveTo(p.x + p.s * 1.6, p.y);
                    g.arc(p.x, p.y, p.s * 1.6, 0, 6.283);
                } else {
                    p.y += dt * 700 * p.v;
                    p.x += dt * wind * 120;
                    g.moveTo(p.x, p.y);
                    g.lineTo(p.x + wind * 4, p.y + 14 * p.v);
                }
                if (p.y > h + 10 || p.x < -20 || p.x > w + 20) Object.assign(p, fresh(true), { x: Math.random() * w });
            }
            if (isSnow) g.fill(); else g.stroke();
        },
    };
}
