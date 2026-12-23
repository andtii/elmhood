// The page's half of the boards in Idéverkstan (Screens.tsx): your dot on the planned wish you look at
// (N), and the way to what is new (O). Same slot as the notes' hints (HallHud.tsx), which give way.
import { fingers } from '../input/playing.ts';
import { Key } from '../hud/Key.tsx';
import { component } from 'sigx';
import { jumpWait, teleport } from '../state.ts';
import { goToNews, historyUi } from './historyUi.ts';
import { hallUi } from './notes.ts';
import { screenUi, toggleDot, wishes } from './wishes.ts';
import { typingIn } from '../hud/typing.ts';

const goThere = () => {
    const at = wishes.all.find((n) => n.id === screenUi.news)?.at;
    if (at && !jumpWait()) teleport(at.x, at.z, at.yaw ?? 0, 'spot');
};

export const ScreenHud = component((ctx) => {
    const onKey = (e: KeyboardEvent) => {
        if (e.repeat || e.metaKey || e.ctrlKey || hallUi.writing || hallUi.moving) return;
        if (typingIn(e.target)) return;
        if (e.code === 'KeyN' && screenUi.wish) { e.preventDefault(); void toggleDot(screenUi.wish); }
        else if (e.code === 'KeyO' && screenUi.news) { e.preventDefault(); goThere(); }
        else if (e.code === 'KeyO' && historyUi.card && !historyUi.open) { e.preventDefault(); goToNews(historyUi.card); }
    };
    window.addEventListener('keydown', onKey);
    ctx.onUnmounted(() => window.removeEventListener('keydown', onKey));

    return () => {
        if (hallUi.writing || hallUi.moving) return null;
        if (screenUi.wish) {
            const { mine, can } = wishes.dots, on = mine.includes(screenUi.wish);
            const label = on ? 'Ta bort din prick' : 'Sätt din prick';
            return (
                <>
                    {wishes.note && <div class="hall-hint note-err">{wishes.note}</div>}
                    {!can ? <div class="hall-hint">Med ett konto kan du sätta din prick här</div>
                        : fingers() ? <button class="hall-write-btn screen" onClick={() => void toggleDot(screenUi.wish)}>{label}</button>
                            : <div class="hall-hint"><Key k="N" /> {label.toLowerCase()}</div>}
                </>
            );
        }
        if (historyUi.card && !historyUi.open && !historyUi.near) {
            const go = () => goToNews(historyUi.card);
            return fingers() ? <button class="hall-write-btn screen" onClick={go}>Ta mig dit</button> : <div class="hall-hint"><Key k="O" pad="Y" /> ta mig dit</div>;
        }
        if (screenUi.news) {
            return fingers() ? <button class="hall-write-btn screen" onClick={goThere}>Ta mig dit</button> : <div class="hall-hint"><Key k="O" pad="Y" /> ta mig dit</div>;
        }
        return null;
    };
});
