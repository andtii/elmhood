// Keeping the voice AudioContext running. Browsers start an AudioContext 'suspended' until the
// page gets a user gesture, and resume() only works while one is being handled. Which events count
// depends on the input: the HTML standard counts pointerdown and mousedown only for a mouse; a
// finger counts when it lifts (pointerup, touchend, click). A context that waits for pointerdown
// therefore never starts on an iPad without a keyboard, and every remote voice reaches the
// speakers and the level meter (the speaking indicator) as silence. iOS also puts a running context into 'interrupted' (Safari's own state) when the page
// goes to the background or another app takes the audio, and it only comes back the same way.
//
// So: listen for every gesture event, in the capture phase (game controls stop propagation of
// their pointer events), and call resume() whenever the context isn't running. The first time it
// runs a one-sample silent buffer too, the long-standing way to wake audio output on iOS.

/** Events that may count as a user gesture somewhere: one of them is the one each browser accepts. */
export const GESTURE_EVENTS = ['pointerdown', 'pointerup', 'mousedown', 'touchend', 'click', 'keydown'] as const;

/** Whether a context in this state needs a resume() (Safari adds 'interrupted'). */
export const needsResume = (state: string) => state !== 'running' && state !== 'closed';

type Ctx = Pick<AudioContext, 'state' | 'resume' | 'createBuffer' | 'createBufferSource' | 'destination'>;

/** Resume `ac` on every gesture while it isn't running; returns a function that stops listening. */
export function keepAudioRunning(ac: Ctx, target: Pick<EventTarget, 'addEventListener' | 'removeEventListener'> = window): () => void {
    let primed = false;
    const kick = () => {
        if (!needsResume(ac.state)) return;
        ac.resume().catch(() => {});
        if (!primed) {
            primed = true;
            try {
                const src = ac.createBufferSource();
                src.buffer = ac.createBuffer(1, 1, 22050);
                src.connect(ac.destination);
                src.start(0);
            } catch { /* not needed where resume() alone works */ }
        }
    };
    const opts = { capture: true, passive: true };
    for (const t of GESTURE_EVENTS) target.addEventListener(t, kick, opts);
    kick(); // allowed when the page already had a gesture (Chrome), harmless otherwise
    return () => { for (const t of GESTURE_EVENTS) target.removeEventListener(t, kick, opts); };
}
