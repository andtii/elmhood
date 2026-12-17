// A snag's timing game (twists.ts, `timing`): a mark runs back and forth over a bar; press J (or
// the button) while it is in the green field. Hit it as many times as the step asks; a miss only
// says "nästan". At the bottom of the screen, where the prompts go, while you stand at its spot.
import { component } from 'sigx';
import { TOUCH } from '../device.ts';
import { gameKey } from '../hud/panels.ts';
import { promptTakenByOthers } from '../hud/promptFree.ts';
import { adv, line } from './store.ts';
import { activeQuests, stepOf } from './quests.ts';
import { timingWon } from './Snags.tsx';
import { hitSound, missSound } from './sound.ts';

/** The step under way, if it is the timing game the player stands at. */
function step() {
    const q = adv.timing ? activeQuests(adv.save).find((x) => x.id === adv.timing) : undefined;
    const st = q && stepOf(q, adv.save.quests[q.id]);
    return st?.k === 'timing' ? st : undefined;
}

export const Timing = component((ctx) => {
    const g = ctx.signal({ pos: 0, c: 0.6, w: 0.22, hits: 0, miss: 0, of: '' });
    let dir = 1, speed = 0.7, raf = 0, last = performance.now();
    const frame = (now: number) => {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        raf = requestAnimationFrame(frame);
        if (!step()) { if (g.of) { g.of = ''; g.hits = 0; } return; }
        if (g.of !== adv.timing) { g.of = adv.timing; g.hits = 0; speed = 0.7; g.w = 0.22; g.c = 0.6; }
        let p = g.pos + dir * speed * dt;
        if (p > 1) { p = 2 - p; dir = -1; }
        if (p < 0) { p = -p; dir = 1; }
        g.pos = p;
    };
    raf = requestAnimationFrame(frame);

    const press = () => {
        const st = step();
        if (!st) return;
        if (Math.abs(g.pos - g.c) <= g.w / 2) {
            g.hits++;
            hitSound(g.hits);
            if (g.hits >= st.hits) { timingWon(adv.timing); g.hits = 0; return; }
            // the next is a little harder: narrower, faster, somewhere else
            speed *= 1.25; g.w = Math.max(0.12, g.w * 0.85);
            g.c = 0.15 + ((g.c * 7.31 + 0.37) % 1) * 0.7;
        } else {
            missSound();
            g.miss = performance.now();
            line('Nästan! Försök igen.', 1200);
        }
    };
    const onKey = (e: KeyboardEvent) => {
        if (e.code !== 'KeyJ' || !gameKey(e) || promptTakenByOthers() || !step()) return;
        e.preventDefault();
        if (!e.repeat) press();
    };
    window.addEventListener('keydown', onKey);
    ctx.onUnmounted(() => { cancelAnimationFrame(raf); window.removeEventListener('keydown', onKey); });

    return () => {
        const st = step();
        if (!st || !adv.on) return null;
        const missed = performance.now() - g.miss < 300;
        return (
            <div class={missed ? 'adv-timing miss' : 'adv-timing'} onPointerDown={(e: Event) => e.stopPropagation()}>
                <div class="adv-timing-head"><b>{st.title}</b><span>{g.hits}/{st.hits}</span></div>
                <div class="adv-bar" role="presentation">
                    <i class="zone" style={{ left: `${(g.c - g.w / 2) * 100}%`, width: `${g.w * 100}%` }} />
                    <i class="mark" style={{ left: `${g.pos * 100}%` }} />
                </div>
                <button class="adv-btn go" onClick={press}>{st.verb} när den är i det gröna{!TOUCH && <kbd>J</kbd>}</button>
            </div>
        );
    };
});
