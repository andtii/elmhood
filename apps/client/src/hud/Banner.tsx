// A banner in zone B (top: var(--banner-top)): a line, one button and a close. Shared by "En ny
// version av spelet finns" (version/NewVersion.tsx) and "Dags att jobba!" (tasks/TaskNotice.tsx) and "Bo är inne nu"
// (friends/FriendNotice.tsx).
import { component } from 'sigx';
import './banner.css';

export type BannerProps = {
    /** said first, in yellow */
    lead?: string;
    text: string;
    act: string;
    onAct: () => void;
    /** the close button's label for screen readers */
    closeLabel?: string;
    /** without it the banner stays: there is no close button */
    onClose?: () => void;
};

export const Banner = component<BannerProps>((ctx) => () => {
    const p = ctx.props;
    return (
        <div class="hud-banner" role="status">
            <span>{p.lead && <b>{p.lead} </b>}{p.text}</span>
            <button class="hud-banner-act" onClick={p.onAct}>{p.act}</button>
            {p.onClose && <button class="hud-banner-close" aria-label={p.closeLabel ?? 'Stäng'} onClick={p.onClose}>✕</button>}
        </div>
    );
});
