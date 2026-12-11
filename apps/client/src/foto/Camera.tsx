// The viewfinder: one tap a photo, so a walk round a house goes quickly, and each photo knows where
// it was taken from. The phone's own camera app can't tell us that.
import { component } from 'sigx';
import { Icon } from '../hud/icons.tsx';
import { missingText, Outline, sideLabel } from './Outline.tsx';
import { poseNow } from './phone.ts';
import { goOn, stopName, type Round } from './round.ts';
import { addFiles, addPhoto, covered, keepDraft, shapeOf, st, ui } from './state.ts';
import { sidesOf, sideSeen } from '@elmhood/protocol';

const SIZE = { width: { ideal: 3840 }, height: { ideal: 2160 } };
type Zoom = { min: number; max: number };

/** Pictures the phone already has. */
export const FilePick = (p: { label: string; cls?: string; before?: () => void }) => (
    <label class={`foto-btn ${p.cls ?? ''}`}>
        {p.label}
        <input type="file" accept="image/*" multiple hidden onChange={(e: Event) => {
            const el = e.target as HTMLInputElement, files = [...(el.files ?? [])];
            el.value = '';
            p.before?.();
            void addFiles(files).then(() => { if (st.draft?.shots.length) ui.screen = 'review'; });
        }} />
    </label>
);

/** On a round: which stop we are at, and what the next photo shows. */
const RoundBar = (p: { r: Round }) => {
    const go = (by: 1 | -1) => { goOn(p.r, by); keepDraft(); };
    return (
        <div class="foto-round">
            <div class="foto-stop">
                <button class="foto-btn icon" aria-label="Förra" disabled={p.r.n <= 1} onClick={() => go(-1)}>‹</button>
                <b>{stopName(p.r)}</b>
                <button class="foto-btn icon yellow" aria-label="Nästa" onClick={() => go(1)}>›</button>
            </div>
            {p.r.marks.length > 0 && <div class="foto-marks">{p.r.marks.map((m) => <button key={m} class={`foto-btn${m === p.r.mark ? ' yellow' : ''}`} aria-pressed={m === p.r.mark ? 'true' : 'false'} onClick={() => { p.r.mark = m; keepDraft(); }}>{m}</button>)}</div>}
        </div>
    );
};

export const Camera = component((ctx) => {
    const cam = ctx.signal({ why: '', flash: 0, wide: false, hasWide: false, look: 0 });
    let video: HTMLVideoElement | null = null, stream: MediaStream | null = null, gone = false, taking = false, ultra = '';

    const stop = () => { for (const t of stream?.getTracks() ?? []) t.stop(); stream = null; };
    const show = () => {
        if (!video || !stream || video.srcObject === stream) return;
        video.srcObject = stream;
        video.play().catch(() => {});
    };
    const open = async (device = '') => {
        stop();
        if (!navigator.mediaDevices?.getUserMedia) { cam.why = 'Kameran går bara att använda på en säker sida (https).'; return; }
        try {
            const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: device ? { deviceId: { exact: device }, ...SIZE } : { facingMode: { ideal: 'environment' }, ...SIZE } });
            if (gone) { for (const t of s.getTracks()) t.stop(); return; }
            stream = s;
            cam.why = '';
            show();
        } catch (e) {
            cam.why = (e as Error).name === 'NotAllowedError' ? 'Sidan får inte använda kameran. Tillåt den i webbläsarens inställningar, eller välj bilder du redan har.' : `Kameran startar inte (${(e as Error).message}).`;
            return;
        }
        // the 0.5× lens, for narrow yards: Android zooms out to it, an iPhone has it as a camera of its own
        const zoom = (stream.getVideoTracks()[0]!.getCapabilities?.() as { zoom?: Zoom } | undefined)?.zoom;
        if (!device) ultra = (await navigator.mediaDevices.enumerateDevices()).find((d) => d.kind === 'videoinput' && /ultra/i.test(d.label))?.deviceId ?? '';
        cam.hasWide = !!ultra || (zoom?.min ?? 1) < 1;
    };
    const widen = async () => {
        cam.wide = !cam.wide;
        const track = stream?.getVideoTracks()[0], zoom = (track?.getCapabilities?.() as { zoom?: Zoom } | undefined)?.zoom;
        if (ultra) await open(cam.wide ? ultra : '');
        else if (track && zoom) await track.applyConstraints({ advanced: [{ zoom: cam.wide ? zoom.min : 1 } as MediaTrackConstraintSet] }).catch(() => {});
    };
    const take = async () => {
        if (taking || !video?.videoWidth) return;
        taking = true;
        cam.flash++;
        navigator.vibrate?.(30);
        try { await addPhoto(video, video.videoWidth, video.videoHeight, 'camera', Date.now()); } catch (e) { ui.msg = (e as Error).message; }
        taking = false;
    };
    const onKey = (e: KeyboardEvent) => { if (e.code === 'Space') { e.preventDefault(); void take(); } };
    // the phone stops the camera while the page is hidden
    const onShow = () => { if (!document.hidden && !stream?.active) void open(); };
    window.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onShow);
    const turn = window.setInterval(() => { cam.look++; }, 400);
    void open();
    ctx.onUnmounted(() => { gone = true; stop(); clearInterval(turn); window.removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', onShow); });

    return () => {
        void ui.tick; void cam.look;
        const v = st.draft, shape = shapeOf(v), pose = poseNow();
        const n = v?.shots.length ?? 0, done = covered(v);
        return (
            <div class="foto-cam">
                <video ref={(el: HTMLVideoElement | null) => {
                    video = el;
                    if (el) { el.muted = true; el.setAttribute('playsinline', ''); show(); }
                }} />
                <i class={`foto-flash${cam.flash ? (cam.flash % 2 ? ' a' : ' b') : ''}`} />
                <header class="foto-cam-top">
                    <button class="foto-btn icon" aria-label="Till kartan" onClick={() => { ui.screen = 'map'; }}><Icon name="map" /></button>
                    <div class="foto-cam-what">
                        <b>{v?.label}</b>
                        {v?.round && <span>{(() => { const here = v.shots.filter((s) => s.meta.stop === stopName(v.round!)).length; return here === 1 ? '1 bild här' : `${here} bilder här`; })()}</span>}
                        {shape && <span>{sideLabel(sidesOf(shape.ring), sideSeen(shape.ring, pose), shape.front)}</span>}
                        {shape && n > 0 && <small>{missingText(shape.ring, done, shape.front)}</small>}
                    </div>
                    {shape && <Outline ring={shape.ring} covered={done} at={pose} size={72} />}
                </header>
                {cam.why && <div class="foto-cam-why"><p>{cam.why}</p><FilePick label="Välj bilder" cls="yellow" /></div>}
                {v?.round && !cam.why && <RoundBar r={v.round} />}
                <footer class="foto-cam-bottom">
                    {cam.hasWide ? <button class="foto-btn icon" aria-label="Vidvinkel" onClick={() => void widen()}>{cam.wide ? '1×' : '0,5×'}</button> : <span class="foto-gap" />}
                    <button class="foto-shutter" aria-label="Ta en bild" onClick={() => void take()} />
                    <button class="foto-btn yellow" disabled={!n} onClick={() => { ui.screen = 'review'; }}>{n ? `Klar (${n})` : 'Klar'}</button>
                </footer>
            </div>
        );
    };
});
