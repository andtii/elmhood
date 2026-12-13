// Zone A, top left: you (your figure's colours, your name, how many are in town); a click opens
// the menu. Under it the debug readout (tile, position, fps) when that is on (F3;
// the performance overlay, meter/, takes its place).
import { component } from 'sigx';
import { hud } from '../state.ts';
import { creator } from '../kuller/creatorState.ts';
import { savedLook } from '../kuller/look.ts';
import { togglePanel, isOpen } from './panels.ts';
import { view } from './view.ts';
import { me } from '../state.ts';
import { loadWhere, town, whereAt } from './where.ts';
import { nearest } from '../elljus/track.ts';

/** Where the player is, looked at twice a second; a new place shows the corner a few seconds even in calm mode. */
export const where = { text: '', fresh: false };
let freshUntil = 0;

export const Corner = component((ctx) => {
    const ui = ctx.signal({ tick: 0 });
    void loadWhere();
    const timer = window.setInterval(() => {
        if (!town.loaded) return;
        const x = me.position.x, z = me.position.z, track = nearest(x, z);
        // on the lit track: its name (it lies in the woods, where no street is)
        const t = track && track.d < 40 ? `På ${track.track.name}` : whereAt(x, z, town.streets, town.places);
        const now = performance.now();
        if (t !== where.text) { where.text = t; freshUntil = now + 4000; ui.tick++; }
        const fresh = now < freshUntil;
        if (fresh !== where.fresh) { where.fresh = fresh; ui.tick++; }
    }, 500);
    ctx.onUnmounted(() => clearInterval(timer));
    return () => corner(ui.tick);
});

const corner = (_tick: number) => {
    void creator.version;
    const look = savedLook();
    const avatar = { background: look?.jacket ?? '#C9503A', boxShadow: `inset 0 9px 0 ${look?.knit ?? '#F2C14E'}` };
    return (
        <div class={where.fresh ? 'hud-tl where-new' : 'hud-tl'}>
            <button class={isOpen('menu') ? 'chip you on' : 'chip you'} title="Du: meny" aria-label={`${hud.name}: öppna menyn`} onClick={() => togglePanel('menu')}>
                <span class="you-avatar" style={avatar} />
                <span class="lbl you-name">{hud.name}</span>
                <span class="you-count"><span class={hud.connected ? 'dot on' : 'dot'} />{hud.connected ? `${hud.players}` : 'frånkopplad'}{hud.connected && <span class="lbl"> i stan</span>}</span>
            </button>
            {where.text && <div class="hud-where" aria-live="polite">📍 {where.text}</div>}
            {view.debug && !view.perf && <div class="hud-debug">tile {hud.tile} · {hud.pos} · {hud.fps} fps</div>}
        </div>
    );
};
