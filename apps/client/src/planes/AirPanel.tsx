// Flygradion in the radio's panel: its channels, how it goes, its volume, and whose it is.
import { component } from 'sigx';
import { Icon } from '../hud/icons.tsx';
import { air, AIR_CHANNELS, AIR_HOME, AIR_RADIO, airRadio } from './airRadio.ts';

const SAYS = { off: '', opening: 'Startar… det tar upp till en halv minut', on: 'Lyssnar. Det är tyst mellan samtalen.', waiting: 'Väntar', empty: 'Väntar på ett plan högt uppe inom 74 km', failed: 'Ingen kontakt. Tryck för att försöka igen.' };

export const AirPanel = component(() => () => {
    if (!AIR_RADIO) return null;
    return (
        <>
            <b>Flygradio</b>
            <div class="radio-list">{AIR_CHANNELS.map((c) => {
                const on = air.state !== 'off' && air.channel === c.id;
                return (
                    <button class={`radio-row${on ? ' on' : ''}`} style={{ '--st': '#3E6FA8' }} aria-pressed={on}
                        onClick={() => (on && air.state !== 'failed' ? airRadio.stop() : airRadio.listen(c.id))}>
                        <span class="radio-logo"><Icon name="fly" size={20} /></span>
                        <span class="radio-names"><b>{c.freq} <small>{c.name}</small></b><span>{on ? SAYS[air.state] : 'Piloterna högt över Småland'}</span></span>
                    </button>
                );
            })}</div>
            {air.near && (air.state === 'on' || air.state === 'opening') && <span class="muted">I luften nära oss: {air.near}</span>}
            {air.state !== 'off' && air.volumeWorks && <label class="radio-vol"><Icon name="sound" /><input type="range" min="0" max="1" step="0.05" value={air.volume} aria-label="Flygradions volym"
                onInput={(e: Event) => airRadio.volume(Number((e.target as HTMLInputElement).value))} /></label>}
            <small class="muted radio-credit">Ljudet: <a href={AIR_HOME} target="_blank" rel="noopener">flygradiolive.se</a>, med mottagaren i Skara. Det är riktiga människor på jobbet, och den som talar kan sitta i ett annat plan än det du ser.</small>
        </>
    );
});
