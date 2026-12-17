// Going into Liatorp Adventures and out of it: the screen fades over, you are moved (to Greta when
// going in, back to where you stood when hopping out), and it fades back with the adventure's look
// on or off (adventure.css, body.adv-world). Walking out of Liatorp ends it without a move.
import { me, teleport, travel } from '../state.ts';
import { adv, enter, leave } from './store.ts';
import { whooshSound } from './sound.ts';
import { inLiatorp } from './zone.ts';

/** Where the adventure starts: by Greta, facing her. */
export const START = { x: 7799.5, z: -12580.5, yaw: 0.42 };

const FADE = 650, HOLD = 900, MAX_HOLD = 5000;

function cross(text: string, mid: () => void) {
    if (adv.fade) return;
    adv.fade = 'in'; adv.fadeText = text;
    whooshSound(text !== '');
    window.setTimeout(() => {
        mid();
        adv.fade = 'hold';
        const t0 = performance.now();
        // out again once landed (the ground there may need to load), but not too soon or too late
        const wait = () => {
            const dt = performance.now() - t0;
            if ((travel.target && dt < MAX_HOLD) || dt < HOLD) { window.setTimeout(wait, 100); return; }
            adv.fade = 'out';
            window.setTimeout(() => { if (adv.fade === 'out') adv.fade = ''; }, FADE);
        };
        wait();
    }, FADE);
}

/** Into the adventure, to Greta. */
export function goIn() {
    if (adv.on) return;
    cross('Liatorp Adventures', () => {
        adv.back = { x: me.position.x, z: me.position.z, yaw: me.yaw };
        enter();
        teleport(START.x, START.z, START.yaw, 'spot');
    });
}

/** Out of it, back to where you went in from (if that is still in Liatorp). */
export function hopOut() {
    if (!adv.on) return;
    cross('Vanliga Liatorp', () => {
        const b = adv.back;
        leave('Du hoppade ur Liatorp Adventures. Allt du gjort är sparat.');
        adv.declined = true;         // not asked again at once
        if (b && inLiatorp(b.x, b.z)) teleport(b.x, b.z, b.yaw, 'spot');
        adv.back = null;
    });
}
