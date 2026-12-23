// Instead of the title screen when the page has been thrown away TRIES times in a row before anybody stood in town
// (trace.ts): nothing is started, so it can't die once more; it says what happened, in words a photo of the screen
// carries, and lets one try again.
import { component } from 'sigx';
import { diedLines } from '../mobile/trouble.ts';
import { started } from './trace.ts';

export const Stopped = component(() => {
    started();
    return () => (
        <div class="join over">
            <div class="card" role="alertdialog" aria-label="Spelet orkar inte starta här">
                <h1>Elmhood</h1>
                <p>Spelet orkar inte starta här än. Webbläsaren stängde sidan två gånger, andra gången fast bilden var den lättaste.</p>
                <p>Ta gärna ett kort på den här rutan och skicka till oss, så lagar vi det.</p>
                <pre class="stopped">{diedLines().join('\n')}</pre>
                <button onClick={() => location.reload()}>Försök igen</button>
            </div>
        </div>
    );
});
