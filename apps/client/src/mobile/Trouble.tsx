// With the light picture only: touch screens, an Xbox (App.tsx mounts it when LITE): a note when the world won't come up or the page started over, with
// what went wrong (trouble.ts) and buttons to copy it or try again. Says nothing while all is well.
import { component } from 'sigx';
import { hud, player, travel } from '../hudState.ts';
import { listen, reloaded, report, slowNow, trouble, Waited, worldUp } from './trouble.ts';
import { deviceLine, PHONE, TOUCH } from '../device.ts';
import { lightest, usualPicture } from '../start/trace.ts';
import { lightAt } from '../world/light/state.ts';
import './trouble.css';

const WHO = PHONE ? 'Telefonen' : TOUCH ? 'Surfplattan' : 'Webbläsaren';

export const Trouble = component((ctx) => {
    listen();
    const s = ctx.signal({ slow: false, shut: false, copied: false });
    // once the world has come up it isn't 'not loading' again: between the towns (a train ride,
    // trains/riding.ts) there are no tiles underfoot, and that is how it should be
    let loadedOnce = false;
    const world = new Waited(), jump = new Waited();
    const tick = setInterval(() => {
        // (joined, but still making a figure: there is no world to wait for yet, nor any ground for a link's jump)
        const on = hud.joined && hud.world, now = performance.now(), seen = !document.hidden;
        const since = world.tick(now, on, seen), waits = jump.tick(now, on && !!travel.target, seen);
        if (!on) { s.slow = false; return; }
        const p = player.me, up = worldUp(hud.tilesLoaded, !!p && lightAt(p.position.x, p.position.z));
        if (up) loadedOnce = true;
        const t = travel.target;
        // a jump that waits this long for its ground is told of, whenever it is
        s.slow = slowNow(since, waits, up, loadedOnce, !!t && lightAt(t.x, t.z));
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
                <p>{!trouble.lost && !s.slow && trouble.restarted?.mid ? `${WHO} fick troligen slut på minne mitt i spelet. ${hud.joined ? 'Du är tillbaka där du var. ' : ''}Kopiera felet och skicka det till oss, så lagar vi det.`
                    : trouble.lost ? `${WHO} fick troligen slut på minne. Försök igen, eller stäng andra flikar först.`
                    : trouble.restarted && !s.slow ? `${reloaded() ? 'Laddade du inte om själv, så stängde webbläsaren sidan' : 'Webbläsaren stängde sidan'} innan du var inne. Minnet tog kanske slut: stäng gärna andra flikar.`
                    : 'Något stoppar världen här. Kopiera felet och skicka det till oss, så lagar vi det.'}</p>
                {!trouble.lost && !s.slow && trouble.restarted && lightest && !PHONE && <p>Nu ritas den lättaste bilden. <button class="link" onClick={() => { usualPicture(); location.reload(); }}>Vanliga bilden</button></p>}
                {trouble.restarted?.start && <pre>{trouble.restarted.start}</pre>}
                {trouble.errors.length > 0 && <pre>{trouble.errors.slice(0, 4).join('\n')}</pre>}
                <p class="trouble-who">{deviceLine()}</p>
                <div class="trouble-btns">
                    <button onClick={copy}>{s.copied ? 'Kopierat!' : 'Kopiera felet'}</button>
                    {/* back in the game already: nothing to try again */}
                    {trouble.lost || s.slow || !trouble.restarted?.mid ? <button class="go" onClick={() => location.reload()}>Försök igen</button> : null}
                    <button class="x" aria-label="Stäng" onClick={() => { s.shut = true; trouble.restarted = null; }}>✕</button>
                </div>
            </div>
        );
    };
});
