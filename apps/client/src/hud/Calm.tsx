// Calm mode, photo mode, the first-visit hints and the HUD's own keys (P photo, H help, F3 debug,
// Esc closes the open panel). Calm mode's rule is in calm.ts.
import { hands, fingers } from '../input/playing.ts';
import { Key } from '../hud/Key.tsx';
import { component } from 'sigx';
import { boardUi } from '../skateboard/ui.ts';
import { hud, me } from '../state.ts';
import { mapState } from '../map/store.ts';
import { searchUi } from '../search/Search.tsx';
import { emotes } from '../emotes/state.ts';
import { voiceHud } from '../voice/mic.ts';
import { creator } from '../kuller/creatorState.ts';
import { CalmRule } from './calm.ts';
import { closePanel, gameKey, panels, togglePanel } from './panels.ts';
import { selfie } from '../selfie/state.ts';
import { hintsDone, toggleDebug, togglePhoto, view } from './view.ts';

/** Walking this long (s, all told) is enough of a first lesson: the hints go for good. */
const HINTS_FOR = 8;

export const CalmWatch = component((ctx) => {
    const rule = new CalmRule();
    let pointerAt = -1e9, walked = 0, last = performance.now();
    const onPointer = () => { if (!hud.locked) pointerAt = performance.now(); };
    const tick = () => {
        const now = performance.now(), dt = (now - last) / 1000;
        last = now;
        const moving = Math.hypot(me.velocity.x, me.velocity.z) > 0.4 || (hud.flying && me.velocity.lengthSq() > 0.2);
        if (moving && view.hints) { walked += dt; if (walked > HINTS_FOR) hintsDone(); }
        const busy = !!panels.open || mapState.open || searchUi.isOpen() || emotes.open || voiceHud.speaking || creator.open;
        const calm = view.calmOn && rule.step({ now, moving, pointerAt, busy });
        if (view.calm !== calm) view.calm = calm;
    };
    const timer = window.setInterval(tick, 150);
    const onKey = (e: KeyboardEvent) => {
        if (!gameKey(e)) return;
        if (e.code === 'KeyP') togglePhoto();
        else if (e.code === 'KeyH') { hintsDone(); togglePanel('help'); }
        else if (e.code === 'F3') { e.preventDefault(); toggleDebug(); }
        else if (e.code === 'Escape') { if (view.photo) togglePhoto(false); else closePanel(); }
    };
    window.addEventListener('mousemove', onPointer);
    window.addEventListener('keydown', onKey);
    ctx.onUnmounted(() => { clearInterval(timer); window.removeEventListener('mousemove', onPointer); window.removeEventListener('keydown', onKey); });
    return () => null;
});

/** In photo mode the only thing on screen: a way back, which fades after a moment. */
export const PhotoExit = component(() => () => view.photo && !selfie.on && (
    <button class="chip photo-exit" onClick={() => togglePhoto(false)}>Avsluta fotoläge<Key k="P" pad="B" /></button>
));

/** The first visit on a desktop: four keys, until the player has walked a little or opened help. */
export const Hints = component(() => () => (view.hints && !fingers() && !hud.locked && !boardUi.riding) && (hands() === 'pad' ? (
    <div class="hud-hints" aria-label="Tips">
        <span><Key k="W" pad="LStick" /> gå</span>
        <span><Key k="Klick" pad="RStick" /> titta runt</span>
        <span><Key k="Mellanslag" /> hoppa</span>
        <span class="more">allt annat i menyn <Key k="" pad="Start" /></span>
    </div>
) : (
    <div class="hud-hints" aria-label="Tips">
        <span><kbd>Klick</kbd> styr med musen</span>
        <span><kbd>W</kbd> gå</span>
        <span><kbd>Mellanslag</kbd> hoppa</span>
        <span><kbd>E</kbd> hälsa</span>
        <span class="more">alla tangenter <kbd>H</kbd></span>
    </div>
)));
