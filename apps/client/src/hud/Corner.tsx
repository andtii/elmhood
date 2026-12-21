// Zone A, top left: you (your figure's colours, your name, how many are in town); a click opens
// the menu. A guest, where accounts can be made, has "Bli medlem" under it (account/members.ts). Under it the debug readout (tile, position, fps) when that is on (F3;
// the performance overlay, meter/, takes its place).
import { component } from 'sigx';
import { hud } from '../state.ts';
import { creator } from '../kuller/creatorState.ts';
import { savedLook } from '../kuller/look.ts';
import { togglePanel, isOpen, panels } from './panels.ts';
import { view } from './view.ts';
import { me } from '../state.ts';
import { townAt, townData, whereAt } from './where.ts';
import { nearest } from '../elljus/track.ts';
import { rail } from '../world/rail/railData.ts';
import { lineGraph } from '../trains/lineGraph.ts';
import { AdvCorner } from '../adventure/AdventureHud.tsx';
import { canSignIn, isAccount } from '../account/store.ts';
import { askToJoin } from '../account/members.ts';

/** Where the player is, looked at twice a second; a new place shows the corner a few seconds even in calm mode. */
export const where = { text: '', fresh: false };
let freshUntil = 0;

export const Corner = component((ctx) => {
    const ui = ctx.signal({ tick: 0 });
    // the addresses wait 8 s after joining, as the map's do, so a phone starts quickly
    let timer = 0;
    const start = window.setTimeout(() => { timer = window.setInterval(look, 500); }, 8000);
    const look = () => {
        const x = me.position.x, z = me.position.z, town = townData(townAt(x, z));
        if (!town) return;
        const track = nearest(x, z);
        // on the lit track: its name (it lies in the woods, where no street is)
        const t = track && track.d < 40 ? `På ${track.track.name}` : whereAt(x, z, town.streets, town.places, undefined, [...rail.stops, ...(lineGraph.data?.stops ?? [])]);
        const now = performance.now();
        if (t !== where.text) { where.text = t; freshUntil = now + 4000; ui.tick++; }
        const fresh = now < freshUntil;
        if (fresh !== where.fresh) { where.fresh = fresh; ui.tick++; }
    };
    ctx.onUnmounted(() => { clearTimeout(start); clearInterval(timer); });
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
                <span class="you-count"><span class={hud.connected ? 'dot on' : 'dot'} />{hud.connected ? `${hud.players}` : 'frånkopplad'}{hud.connected && <span class="lbl"> inne nu</span>}</span>
            </button>
            {/* not while a panel is open, as the place below: it would meet it */}
            {canSignIn() && !isAccount() && !panels.open && !view.perf && (
                <button class="chip join-chip" title="Bli medlem: chatta, prata, topplistor, vänner och din egen figur" onClick={() => askToJoin()}>
                    <span class="join-guest">gäst</span><span class="lbl">Bli medlem</span><span aria-hidden="true">★</span>
                </button>
            )}
            <AdvCorner />
            {/* not while a panel or the performance overlay is open: it would meet them */}
            {where.text && !panels.open && !view.perf && <div class="hud-where" aria-live="polite">📍 {where.text}</div>}
            {view.debug && !view.perf && <div class="hud-debug">tile {hud.tile} · {hud.pos} · {hud.fps} fps</div>}
        </div>
    );
};
