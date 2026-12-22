import type { View } from '@elmhood/gamekit';
import { badminton as B } from '@elmhood/sports';

export const view: View<B.Badminton> = {
    read(n) {
        const f = new B.Badminton(1);
        f.unpack(n);
        return f;
    },
    mix(a, b, k) {
        if (a.phase !== b.phase || a.rally !== b.rally) return view.read(b.pack());
        const f = view.read(b.pack());
        if (f.phase === B.PLAYING) f.flight(a.time + k * (b.time - a.time));
        f.p.forEach((q, i) => {
            q.x += (a.p[i]!.x - q.x) * (1 - k);
            q.y += (a.p[i]!.y - q.y) * (1 - k);
        });
        return f;
    },
    on(a, dt) {
        const f = view.read(a.pack());
        if (a.phase === B.PLAYING) f.flight(a.time + Math.min(.09, dt));
        return f;
    },
    led: (_, seat) => seat >= 0 ? [seat] : [],
    at: (f, i) => ({ x: f.p[i]!.x, y: f.p[i]!.y }),
    take: (to, from, i) => { to.p[i] = { ...from.p[i]! }; },
    move: (f, i, dx, dy) => { f.p[i]!.x += dx; f.p[i]!.y += dy; },
};
