// Dev-only practice on the real session, without a network or score submission.
import { ambienceBus } from '../../ambience/bus.ts';
import { prepareSession, type Session } from '../session.ts';
import { NO_PAD, type Pad } from '../games/types.ts';

const open = await prepareSession('luftpuck', true);
const buttons = document.querySelectorAll<HTMLButtonElement>('nav button');
let session: Session;
function select(two: boolean) {
    session?.dispose();
    session = open();
    if (two) session.partner = { ...NO_PAD };
    session.onClose = () => select(two);
    document.querySelector('main')!.replaceChildren(session.display);
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(two === !!i)));
}
buttons.forEach((b, i) => b.onclick = () => { b.blur(); select(!!i); });
function unlock() {
    const { ac, master } = ambienceBus();
    master.gain.value = .65;
    void ac.resume();
}
window.addEventListener('keydown', unlock, { once: true, capture: true });
window.addEventListener('pointerdown', unlock, { once: true });
const second: Record<string, keyof Pad> = {
    ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Slash: 'a', Period: 'b', ShiftRight: 'a', Enter: 'b',
};
function key(e: KeyboardEvent) {
    const k = second[e.code];
    if (k && session.partner) {
        e.preventDefault(); e.stopImmediatePropagation();
        session.partner[k] = e.type === 'keydown';
    }
}
window.addEventListener('keydown', key, true);
window.addEventListener('keyup', key, true);
window.addEventListener('blur', () => { if (session.partner) Object.assign(session.partner, NO_PAD); });
select(false);
