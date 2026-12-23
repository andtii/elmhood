// The performance overlay (Prestanda in the menu, ?perf=1): frames a second, hitches, what is
// drawn and what the time goes to, twice a second. For measuring on one's own phone or computer;
// nothing of it runs while it is off.
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import { copy } from '../copy.ts';
import { deviceLine, TOUCH } from '../device.ts';
import { hud, me } from '../state.ts';
import { view, setPerfSmall } from '../hud/view.ts';
import { Icon } from '../hud/icons.tsx';
import { frames, heapMB, n1, now, report, start, stop, systems, test, trial } from './meter.ts';
import { tiles } from './timing.ts';
import './meter.css';

/** In the canvas: measures while the overlay is on. */
export const MeterProbe = component((ctx) => {
    const three = useThree();
    ctx.onUnmounted(stop);
    return () => {
        if (view.perf) start(three as unknown as Parameters<typeof start>[0]); else stop();
        return null;
    };
});

/** The frames of the last 10 s, 200 px wide: each column the longest frame in its time; a line at 16.7 and 50 ms. */
function draw(c: HTMLCanvasElement) {
    const g = c.getContext('2d')!, w = c.width, h = c.height, y = (ms: number) => h - Math.min(1, ms / 70) * h;
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#F6EFE433';
    g.fillRect(0, y(16.7), w, 1); g.fillRect(0, y(50), w, 1);
    const per = 10_000 / w;
    let x = w - 1, acc = 0, most = 0;
    for (let k = 0; x >= 0; k++) {
        const ms = frames.ago(k);
        if (!ms) break;
        most = Math.max(most, ms); acc += ms;
        while (acc >= per && x >= 0) {
            g.fillStyle = most > 50 ? '#ff6b57' : most > 25 ? '#F2C14E' : '#7fe08a';
            g.fillRect(x, y(most), 1, h - y(most));
            x--; acc -= per;
            if (acc < per) most = 0;
        }
    }
}

const Panel = component((ctx) => {
    const s = ctx.signal({ lines: [] as string[], fps: '', copied: '', testing: false });
    let canvas: HTMLCanvasElement | null = null;
    const look = () => {
        const q = frames.summary(1000), a = frames.summary(), last = now.last.at(-1), heap = heapMB();
        s.fps = `${Math.round(q.fps)} fps`;
        s.testing = !!trial.at;
        s.lines = trial.at ? (view.perfSmall ? ['mäter'] : ['Mäter del för del. Stå still.', '', trial.at]) : view.perfSmall ? [`${n1(q.avg)} ms`] : [
            `${n1(a.avg)} ms · värst 1 % ${n1(a.worst)} ms`,
            `js ${n1(now.js)} ms · gpu ${Number.isNaN(now.gpu) ? 'okänt' : `${n1(now.gpu)} ms`}`,
            `hack ${a.hitches} på 10 s, ${now.hitches} i allt`,
            last ? `  ${last.ms.toFixed(0)} ms: ${last.what}` : '  inga än',
            `${now.draws} ritanrop · ${n1(now.tris / 1e6)} M trianglar`,
            `${now.programs} program · ${now.geometries} geo · ${now.textures} tex`,
            `${hud.tilesLoaded} rutor${tiles.coming ? ` +${tiles.coming}` : ''} · bygge ${tiles.ms.toFixed(0)} ms${Number.isNaN(heap) ? '' : ` · ${heap} MB`}`,
            ...[0, 2, 4].map((k) => systems().slice(k, k + 2).map(([name, v]) => `${name} ${n1(v)}`).join(' · ')),
            `ruta ${hud.tile} · ${me.position.x.toFixed(0)}, ${me.position.z.toFixed(0)}`,
        ];
        if (canvas) draw(canvas);
    };
    look();
    const timer = window.setInterval(look, 500);
    ctx.onUnmounted(() => clearInterval(timer));
    const take = async () => {
        s.copied = await copy(report()) ? 'Kopierat' : 'Gick inte';
        window.setTimeout(() => { s.copied = ''; }, 2000);
    };
    const measure = async () => { const done = test(); look(); await done; look(); s.copied = 'Klart: kopiera'; window.setTimeout(() => { s.copied = ''; }, 8000); };
    const ref = (c: HTMLCanvasElement | null) => { canvas = c; };
    return () => (
        <section class={view.perfSmall ? 'hud-perf small' : 'hud-perf'} aria-label="Prestanda">
            <header>
                <b>{s.fps}</b>
                {view.perfSmall ? <span>{s.lines[0]}</span> : <>
                    <button disabled={s.testing} aria-label="Mät vad bilden kostar, del för del (ungefär en minut)" onClick={measure}>Mät</button>
                    <button disabled={s.testing} onClick={take}>{s.copied || 'Kopiera rapport'}</button>
                </>}
                <button aria-label={view.perfSmall ? 'Visa mer' : 'Visa mindre'} onClick={() => { setPerfSmall(!view.perfSmall); look(); }}><Icon name={view.perfSmall ? 'down' : 'up'} size={14} /></button>
            </header>
            {!view.perfSmall && <canvas ref={ref} width={200} height={28} />}
            {!view.perfSmall && <pre>{s.lines.join('\n')}</pre>}
            {!view.perfSmall && !TOUCH && <p class="perf-who">{deviceLine()}</p>}
        </section>
    );
});

/** In the HUD, zone A, under you. */
export const Meter = component(() => () => view.perf && <Panel />);
