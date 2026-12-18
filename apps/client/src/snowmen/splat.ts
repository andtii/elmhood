// A snowball that hits the player: a few soft white blobs on the screen's edge that melt away in a
// second and a half. Plain DOM over the canvas, never in the way: no pointer events, outside `.hud`
// (so the HUD's overlap check doesn't count it).

let layer: HTMLDivElement | null = null;

function ensure(): HTMLDivElement | null {
    if (typeof document === 'undefined') return null;
    if (layer?.isConnected) return layer;
    layer = document.createElement('div');
    layer.className = 'snow-splat';
    layer.setAttribute('aria-hidden', 'true');
    Object.assign(layer.style, { position: 'fixed', inset: '0', pointerEvents: 'none', overflow: 'hidden', zIndex: '5' });
    document.body.appendChild(layer);
    return layer;
}

/** Splats the screen from the side the ball came from (`side`: −1 left, 1 right, 0 the middle). */
export function splat(side: number) {
    const root = ensure();
    if (!root) return;
    const cx = 50 + side * 28 + (Math.random() - 0.5) * 16, cy = 30 + Math.random() * 30;
    for (let i = 0; i < 6; i++) {
        const b = document.createElement('div'), r = i === 0 ? 15 : 4 + Math.random() * 7;
        const x = cx + (i === 0 ? 0 : (Math.random() - 0.5) * 22), y = cy + (i === 0 ? 0 : (Math.random() - 0.5) * 22);
        Object.assign(b.style, {
            position: 'absolute', left: `${x}vmin`, top: `${y}vh`, width: `${r * 2}vmin`, height: `${r * 2}vmin`,
            marginLeft: `${-r}vmin`, marginTop: `${-r}vmin`, borderRadius: '50%',
            background: 'radial-gradient(circle at 40% 38%, rgba(255,255,255,0.95) 0 45%, rgba(240,246,252,0.75) 62%, rgba(240,246,252,0) 72%)',
            transform: 'scale(0.4)', opacity: '0.95', transition: 'transform 0.18s ease-out, opacity 1.3s ease-in 0.35s',
        });
        root.appendChild(b);
        requestAnimationFrame(() => { b.style.transform = 'scale(1) translateY(1.5vmin)'; b.style.opacity = '0'; });
        setTimeout(() => b.remove(), 1900);
    }
}
