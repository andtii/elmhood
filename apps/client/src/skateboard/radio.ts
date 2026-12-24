// The radio station of those who skate and ride BMX (Sport, by its `places`): it can be chosen while one has a
// board or a BMX, rolling or under the arm, and for a while after, so a tumble or a step off doesn't turn it off.
import { effect } from 'sigx';
import { atPlace } from '../radio/store.ts';
import { boardUi } from './ui.ts';

/** How long after the board is left the station stays (ms). */
export const AFTER = 15_000;

/** Which of the station's places somebody with this board is at: skateboard, longboard and kick scooter are one. */
const placeOf = (): '' | 'skate' | 'bmx' => (!boardUi.riding && !boardUi.carrying ? '' : boardUi.kind === 'bmx' ? 'bmx' : 'skate');

/** Follow the board; the returned function stops. */
export function boardRadio(): () => void {
    let at = '', leave: (() => void) | null = null, wait = 0, stopped = false;
    const go = () => { leave?.(); leave = null; at = ''; };
    const off = effect(() => {
        const p = placeOf();
        // (what the radio does of it isn't this effect's to follow)
        queueMicrotask(() => {
            if (stopped || p !== placeOf()) return;
            clearTimeout(wait);
            if (!p) { if (at) wait = window.setTimeout(go, AFTER); return; }
            if (p === at) return;
            const old = leave; leave = atPlace(p); at = p; old?.(); // the new one first: the station plays on from board to BMX
        });
    });
    return () => { stopped = true; off.stop(); clearTimeout(wait); go(); };
}
