// The head of a departure board (the trains' and the buses'): from where, whether it is live, and on a touch screen a way
// to close it that can be seen.
import { TOUCH } from '../device.ts';
import { Icon } from '../hud/icons.tsx';
import { closePanel } from '../hud/panels.ts';

export function BoardHead(p: { panel: 'trains' | 'buses'; title: string; live: boolean; tag: string; note?: string }) {
    return (
        <div class="trains-head">
            <b>{p.title}</b>
            <span class={p.live ? 'tag live' : 'tag sample'} title={p.note}>{p.tag}</span>
            {TOUCH && <button class="trains-x" aria-label="Stäng" onClick={() => closePanel(p.panel)}><Icon name="close" size={18} /></button>}
        </div>
    );
}
