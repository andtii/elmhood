// Takes the selfie's picture out of the frame just drawn, and what is on the screen meanwhile: the
// picture's edges, the countdown, the button, and the card with the place's name to save.
import { component } from 'sigx';
import { useFrame, useThree } from '@sigx/three';
import { Vector3 } from 'three';
import { TOUCH } from '../device.ts';
import { jpegOf } from '../canvas.ts';
import { burst } from '../ambience/synth.ts';
import { where } from '../hud/Corner.tsx';
import { view } from '../hud/view.ts';
import { avatarGroups } from '../net/RemotePlayers.tsx';
import { remotes } from '../net/net.ts';
import { serverNow } from '../net/clock.ts';
import { me } from '../state.ts';
import { aimText, crop, dayText, fileName, FRIENDS_IN, placeName } from './frame.ts';
import { closeSelfie, isFriend, phone, savePicture, selfie, shoot } from './state.ts';
import './selfie.css';

/** The picture's long side on the card, and the card's edges (px). */
const LONG = 1200, EDGE = 44, FOOT = 132;

/** The picture as a card: a white edge, the place's name and the day under it. */
async function card(src: HTMLCanvasElement, w: number, h: number): Promise<void> {
    const c = document.createElement('canvas'), now = serverNow();
    c.width = w + EDGE * 2; c.height = h + EDGE + FOOT;
    const g = c.getContext('2d')!;
    g.fillStyle = '#FBF7EF'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(src, EDGE, EDGE, w, h);
    src.width = src.height = 0;   // an iPad has little room for large canvases
    const font = (px: number) => `600 ${px}px Fredoka, Nunito, system-ui, sans-serif`;
    await document.fonts?.load(font(46)).catch(() => {});
    const mid = EDGE + h + FOOT / 2 + 2, day = dayText(now);
    g.textBaseline = 'middle';
    g.fillStyle = '#5b6478'; g.font = font(26); g.textAlign = 'right';
    g.fillText(day, EDGE + w, mid - 15);
    g.fillStyle = '#C9503A';
    g.fillText('Elmhood', EDGE + w, mid + 19);
    const room = w - g.measureText(day).width - 40;
    g.textAlign = 'left'; g.fillStyle = '#2E3A5C';
    let px = 50;
    const place = placeName(where.text);
    do g.font = font(px); while (g.measureText(place).width > room && (px -= 2) > 24);
    g.fillText(place, EDGE, mid, room);
    const jpeg = await jpegOf(c);
    c.width = c.height = 0;
    if (!selfie.on) return;
    if (!jpeg) { closeSelfie('Det gick inte att ta bilden. Försök igen.'); return; }
    selfie.name = fileName(now);
    selfie.url = URL.createObjectURL(jpeg);
}

/** In the canvas: which friends are in the picture, and the picture itself. */
export const SelfieCamera = component(() => {
    const three = useThree(), v = new Vector3();
    let lookIn = 0;
    useFrame((_, dt) => {
        if (!selfie.on) return;
        if (!view.photo) { closeSelfie(); return; }   // (P)
        const cam = three.camera!, gl = three.gl!, el = gl.domElement as HTMLCanvasElement;
        lookIn -= dt;
        if (lookIn <= 0) {
            lookIn = 0.25;
            const k = crop(el.width, el.height), mx = k.w / el.width, my = k.h / el.height;
            let near = 0, inPic = 0;
            for (const [id, r] of remotes) {
                const g = avatarGroups.get(id);
                if (!g?.visible || !isFriend(r.pid) || Math.hypot(g.position.x - me.position.x, g.position.z - me.position.z) > FRIENDS_IN) continue;
                near++;
                v.copy(g.position).setY(g.position.y + 1.4).project(cam);
                if (v.z < 1 && Math.abs(v.x) < mx && Math.abs(v.y) < my) inPic++;
            }
            if (selfie.near !== near) selfie.near = near;
            if (selfie.inPic !== inPic) selfie.inPic = inPic;
        }
        if (!phone.snap || !three.scene) return;
        phone.snap = false;
        // drawn once more and taken at once: the canvas is empty again when the frame is over
        gl.render(three.scene, cam);
        const k = crop(el.width, el.height), f = LONG / Math.max(k.w, k.h), c = document.createElement('canvas');
        c.width = Math.round(k.w * f); c.height = Math.round(k.h * f);
        c.getContext('2d')!.drawImage(el, k.x, k.y, k.w, k.h, 0, 0, c.width, c.height);
        burst(3200, 1.4, 0.05, 0.05, 0.004); burst(1500, 1.2, 0.09, 0.04, 0.03);
        void card(c, c.width, c.height).catch(() => closeSelfie('Det gick inte att ta bilden. Försök igen.'));
    });
    return () => null;
});

export const SelfieHud = component((ctx) => {
    const size = ctx.signal({ w: innerWidth, h: innerHeight });
    const onSize = () => { size.w = innerWidth; size.h = innerHeight; };
    // the keys are the selfie's, but for turning (A, D), the mic (U) and out of it as out of photo mode (P);
    // the gamepad's buttons come through Player.tsx
    const onKey = (e: KeyboardEvent) => {
        if (!selfie.on || e.ctrlKey || e.metaKey) return;
        const ours = e.code === 'Escape' || e.code === 'Enter' || e.code === 'Space';
        if (!ours && (!/^(Key|Digit)/.test(e.code) || /^Key[ADPU]$/.test(e.code))) return;
        e.stopImmediatePropagation();
        if (!ours) return;
        e.preventDefault();
        if (e.code === 'Escape') closeSelfie(); else if (!e.repeat) shoot();
    };
    window.addEventListener('resize', onSize);
    window.addEventListener('keydown', onKey, true);
    ctx.onUnmounted(() => { window.removeEventListener('resize', onSize); window.removeEventListener('keydown', onKey, true); closeSelfie(); });
    return () => {
        if (!selfie.on) return selfie.note ? <div class="selfie-note" role="status">{selfie.note}</div> : null;
        const k = crop(size.w, size.h);
        if (selfie.url) return (
            <div class="selfie done">
                <img src={selfie.url} alt={`Selfie: ${placeName(where.text)}`} />
                <p>Bilden finns bara här tills du sparar den.{TOUCH ? ' Du kan också hålla fingret på den.' : ''}</p>
                <div class="selfie-row">
                    <button class="selfie-btn main" onClick={savePicture}>Spara på enheten</button>
                    <button class="selfie-btn" onClick={shoot}>Ta en till</button>
                    <button class="selfie-btn" onClick={() => closeSelfie()}>Klar</button>
                </div>
            </div>
        );
        return (
            <div class="selfie">
                <div class="selfie-frame" style={{ left: `${k.x}px`, top: `${k.y}px`, width: `${k.w}px`, height: `${k.h}px` }} />
                {selfie.count > 0 && <div class="selfie-count" aria-live="assertive">{selfie.count}</div>}
                <div class="selfie-foot">
                    <p>{selfie.count ? 'Vinka!' : aimText(selfie.inPic, selfie.near)}</p>
                    <div class="selfie-row">
                        <button class="selfie-btn main" disabled={selfie.count > 0} onClick={shoot}>Ta bilden{TOUCH ? '' : <kbd>Mellanslag</kbd>}</button>
                        <button class="selfie-btn" onClick={() => closeSelfie()}>Avbryt</button>
                    </div>
                </div>
            </div>
        );
    };
});
