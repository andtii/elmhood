// On a touch screen only (App.tsx mounts it when TOUCH): a note when the world won't come up, with
// what went wrong (trouble.ts) and buttons to copy it or try again. Says nothing while all is well.
import { component } from 'sigx';
import { hud, travel } from '../state.ts';
import { listen, loadingWorld, reloaded, report, trouble, worldLoaded } from './trouble.ts';
import './trouble.css';

/** How long going out into town may take before we say so (s). */
const WAIT = 35;

export const Trouble = component((ctx) => {
    listen();
    const s = ctx.signal({ slow: false, shut: false, copied: false, joinedAt: 0 });
    // once the world has come up it isn't 'not loading' again: between the towns (a train ride,
    // trains/riding.ts) there are no tiles underfoot, and that is how it should be
    let loadedOnce = false, jumpSince = 0;
    const tick = setInterval(() => {
        if (!hud.joined) { s.joinedAt = 0; return; }
        if (!s.joinedAt) { s.joinedAt = performance.now(); loadingWorld(); }
        // a jump that waits this long for its ground is told of, whenever it is
        if (travel.target) jumpSince ||= performance.now(); else jumpSince = 0;
        if (jumpSince && performance.now() - jumpSince > WAIT * 1000) { s.slow = true; return; }
        if (hud.tilesLoaded > 0) { worldLoaded(); loadedOnce = true; s.slow = false; return; }
        if (loadedOnce) { s.slow = false; return; }
        if (performance.now() - s.joinedAt > WAIT * 1000) s.slow = true;
    }, 1000);
    ctx.onUnmounted(() => clearInterval(tick));

    const why = () => trouble.lost ? 'grafiken släpptes (WebGL)' : s.slow ? 'världen laddas inte' : trouble.restarted ? 'sidan startade om' : '';
    const copy = async () => {
        const text = report(why());
        try { await navigator.clipboard.writeText(text); } catch {
            const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select(); document.execCommand('copy'); t.remove();
        }
        s.copied = true;
    };

    return () => {
        const w = why();
        if (!w || s.shut) return null;
        return (
            <div class="trouble" role="alertdialog" aria-label="Något gick snett">
                <b>{trouble.lost ? 'Grafiken tog slut' : s.slow ? 'Världen vill inte ladda' : 'Sidan startade om'}</b>
                <p>{trouble.lost ? 'Telefonen fick troligen slut på minne. Försök igen, eller stäng andra flikar först.'
                    : trouble.restarted && !s.slow ? `${reloaded() ? 'Laddade du inte om själv, så fick' : 'Kanske fick'} telefonen slut på minne medan världen laddades. Försök igen, eller stäng andra flikar först.`
                    : 'Något stoppar världen på den här telefonen. Kopiera felet och skicka det till oss, så lagar vi det.'}</p>
                {trouble.errors.length > 0 && <pre>{trouble.errors.slice(0, 4).join('\n')}</pre>}
                <div class="trouble-btns">
                    <button onClick={copy}>{s.copied ? 'Kopierat!' : 'Kopiera felet'}</button>
                    <button class="go" onClick={() => location.reload()}>Försök igen</button>
                    <button class="x" aria-label="Stäng" onClick={() => { s.shut = true; trouble.restarted = null; }}>✕</button>
                </div>
            </div>
        );
    };
});
