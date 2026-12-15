// A small curve over time: one thing measured, with its limit if it has one. The pointer, a finger or
// the arrow keys read off a moment. Colours and type come from where it stands (chart.css, the
// variables --curve-*). Knows nothing of what it shows.
import { component } from 'sigx';
import { H, nearest, niceTop, paths, runs, W, xOf, yOf, type Point } from './curve.ts';
import './chart.css';

export type CurveProps = {
    /** what it shows, for those who can't see it */
    label: string;
    /** oldest first */
    points: readonly Point[];
    from: number; to: number;
    /** nothing measured for longer than this (ms) breaks the line */
    gap: number;
    /** a value and a moment in words */
    show: (v: number) => string;
    time: (at: number) => string;
    limit?: { at: number; label: string };
    /** where the scale ends, when that is known; else a round number of `unit`s */
    top?: number;
    /** spans of time to shade, such as when something special went on */
    marks?: readonly (readonly [from: number, to: number])[];
    unit?: number;
};

export const Curve = component<CurveProps>((ctx) => {
    const ui = ctx.signal({ at: null as number | null });
    const p = ctx.props;
    const point = (e: PointerEvent) => {
        const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
        const i = nearest(p.points, p.from + (e.clientX - r.left) / r.width * (p.to - p.from), p.from, p.to);
        ui.at = i < 0 ? null : p.points[i]![0];
    };
    const key = (e: KeyboardEvent) => {
        if (e.key === 'Escape') { ui.at = null; return; }
        const step = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
        if (!step) return;
        e.preventDefault();
        const known = p.points.filter(([t, v]) => v !== null && t >= p.from && t <= p.to);
        const i = known.findIndex(([t]) => t === ui.at);
        ui.at = (known[i < 0 ? known.length - 1 : Math.min(known.length - 1, Math.max(0, i + step))] ?? [null])[0];
    };
    return () => {
        const rs = runs(p.points, p.from, p.to, p.gap);
        const top = p.top ?? niceTop(Math.max(p.limit?.at ?? 0, ...rs.flat().map(([, v]) => v)), p.unit);
        const d = paths(rs, p.from, p.to, top);
        const read = ui.at === null ? undefined : p.points.find(([t]) => t === ui.at);
        const x = read ? xOf(read[0], p.from, p.to) / W * 100 : 0, y = read ? yOf(read[1]!, top) : 0;
        return (
            <div class="curve">
                <div class="curve-plot" tabIndex={0} role="img" aria-label={p.label} onPointerMove={point} onPointerDown={point} onPointerLeave={() => { ui.at = null; }} onKeyDown={key} onBlur={() => { ui.at = null; }}>
                    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
                        {p.marks?.filter(([a, b]) => b > p.from && a < p.to).map(([a, b]) => { const x = Math.max(0, xOf(a, p.from, p.to)); return <rect class="curve-mark" key={a} x={x} y={0} width={Math.max(2, Math.min(W, xOf(b, p.from, p.to)) - x)} height={H} />; })}
                        <path class="curve-area" d={d.area} />
                        {p.limit && <path class="curve-limit" d={`M0 ${yOf(p.limit.at, top)}H${W}`} />}
                        <path class="curve-line" d={d.line} />
                    </svg>
                    {p.limit && <span class="curve-limit-text" style={`bottom:${100 - yOf(p.limit.at, top)}%`}>{p.limit.label}</span>}
                    {rs.length > 0 && <span class="curve-top">{p.show(top)}</span>}
                    {!rs.length && <span class="curve-none">Inget mätt än</span>}
                    {read && <i class="curve-hair" style={`left:${x}%`} />}
                    {read && <i class="curve-dot" style={`left:${x}%;top:${y}%`} />}
                    {read && <output class="curve-read" style={x > 50 ? `right:${100 - x}%` : `left:${x}%`}><b>{p.show(read[1]!)}</b> {p.time(read[0])}</output>}
                </div>
                <div class="curve-time" aria-hidden="true"><span>{p.time(p.from)}</span><span>{p.time(p.to)}</span></div>
            </div>
        );
    };
});
