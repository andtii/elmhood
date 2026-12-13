// Zone A, top left: you (your figure's colours, your name, how many are in town); a click opens
// the menu. Under it the debug readout (tile, position, fps) when that is on (F3;
// the performance overlay, meter/, takes its place).
import { component } from 'sigx';
import { hud } from '../state.ts';
import { creator } from '../kuller/creatorState.ts';
import { savedLook } from '../kuller/look.ts';
import { togglePanel, isOpen } from './panels.ts';
import { view } from './view.ts';

export const Corner = component(() => () => {
    void creator.version;
    const look = savedLook();
    const avatar = { background: look?.jacket ?? '#C9503A', boxShadow: `inset 0 9px 0 ${look?.knit ?? '#F2C14E'}` };
    return (
        <div class="hud-tl">
            <button class={isOpen('menu') ? 'chip you on' : 'chip you'} title="Du: meny" aria-label={`${hud.name}: öppna menyn`} onClick={() => togglePanel('menu')}>
                <span class="you-avatar" style={avatar} />
                <span class="lbl you-name">{hud.name}</span>
                <span class="you-count"><span class={hud.connected ? 'dot on' : 'dot'} />{hud.connected ? `${hud.players}` : 'frånkopplad'}{hud.connected && <span class="lbl"> i stan</span>}</span>
            </button>
            {view.debug && !view.perf && <div class="hud-debug">tile {hud.tile} · {hud.pos} · {hud.fps} fps</div>}
        </div>
    );
});
