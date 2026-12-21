// Local workshop. Use the same session and input path as the hall.
import { ambienceBus } from '../../ambience/bus.ts';
import { prepareSession, type Session } from '../session.ts';

const main = document.querySelector('main')!;
const leave = document.querySelector<HTMLButtonElement>('#leave')!;
const controls = new AbortController();
const { signal } = controls;
let session: Session | undefined;

function close() {
    if (signal.aborted) return;
    controls.abort();
    // A gamepad exit can arrive in the middle of a simulation step.
    const active = session;
    queueMicrotask(() => active?.dispose());
    leave.remove();
    document.querySelector('footer')!.remove();
    main.replaceChildren(document.querySelector<HTMLTemplateElement>('#exit-screen')!.content);
    main.querySelector('a')!.focus();
}

leave.addEventListener('click', close, { signal });
window.addEventListener('keydown', e => {
    if (!session && e.code === 'Escape') close();
}, { signal });

function unlock() {
    const { ac, master } = ambienceBus();
    master.gain.value = .65;
    void ac.resume();
}
window.addEventListener('keydown', unlock, { once: true, signal });
window.addEventListener('pointerdown', unlock, { once: true, signal });

const create = await prepareSession('tegelkross');
if (!signal.aborted) {
    const game = session = create();
    game.onClose = close;
    main.replaceChildren(game.display);
    const keys = ['left', 'right', 'b', 'a'] as const;
    document.querySelectorAll<HTMLButtonElement>('nav button').forEach((b, i) => {
        const key = keys[i]!;
        b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); game.pressTouch(key); });
        b.addEventListener('lostpointercapture', () => { game.touch[key] = false; });
    });
}
