import * as T from 'three';
import { HALF_L, HALF_W, TOP } from '@elmhood/sports';
import { Parts, material } from '../games/table/parts.ts';
import { print } from '../games/table/print.ts';
import { rng } from '../world/nature/rand.ts';
import { Model } from '../world/model.ts';
import type { buildTable } from './model.ts';

// The chalk and aggregate share a single print, including the soft shadows under the benches.
function asphalt() {
    const random = rng(338);
    return print(1536, 1536, g => {
        g.fillStyle = '#455461';
        g.fillRect(0, 0, 1536, 1536);
        for (let i = 0; i < 95000; i++) {
            g.fillStyle = i % 2 ? '#f5ebc326' : '#12132044';
            g.fillRect(random() * 1536, random() * 1536, 2, 2);
        }
        g.translate(768, 768);
        g.scale(128, 128);
        for (const sign of [-1, 1]) {
            g.save();
            g.scale(sign, sign);
            g.lineWidth = .035;
            g.strokeStyle = '#f9ebbaaa';
            g.beginPath();
            g.roundRect(-3, -2, 6, 4, .45);
            g.stroke();
            g.beginPath();
            g.arc(0, 0, 1.65, 0, Math.PI);
            g.stroke();
            // Hopscotch on either sideline.
            g.translate(-1.6, 2.25);
            g.rotate(-.08);
            g.font = 'bold .24px sans-serif';
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            let n = 0;
            for (let i = 0; i < 7; i++) {
                const pair = i % 3 === 1;
                for (let j = 0; j < (pair ? 2 : 1); j++) {
                    const y = pair ? j * .46 : .23;
                    g.fillStyle = ['#ff875a', '#7fe0cc', '#ffce56'][n % 3]!;
                    g.strokeStyle = g.fillStyle;
                    g.strokeRect(0, y, .46, .46);
                    g.fillText(String(++n), .23, y + .23);
                }
                g.translate(.46, 0);
            }
            g.restore();
        }
        function shade(x: number, y: number, w: number, h: number) {
            g.save();
            g.translate(x, y); g.scale(w, h);
            const c = g.createRadialGradient(0, 0, 0, 0, 0, 1);
            c.addColorStop(0, '#07132ad9'); c.addColorStop(1, '#07132a00');
            g.fillStyle = c; g.fillRect(-1, -1, 2, 2);
            g.restore();
        }
        shade(0, 0, 2.1, 1.3);
        for (const s of [-1, 1]) {
            shade(s * .82, 0, .45, .95);
            shade(0, s * 3.65, 2.3, .64);
            shade(s * 4, 0, 1.2, 5);
        }
    });
}

export function court(table: ReturnType<typeof buildTable>) {
    const p = new Parts('#a7edff'), m = new Model();
    p.scene.background = new T.Color('#a5e3ee');
    p.scene.fog = new T.Fog('#b9dddd', 5, 16);
    const light = new T.DirectionalLight('#fff1cd', 2.1);
    light.position.set(-2, 6, 4);
    p.scene.add(light, new T.HemisphereLight('#dcf6ff', '#adc7db', 1.55));
    const ground = p.mesh(p.scene, new T.PlaneGeometry(12, 12), new T.MeshLambertMaterial({ map: asphalt() }), 0, 0, 0);
    ground.rotation.x = -Math.PI / 2;
    p.mesh(p.scene, table.geo, new T.MeshStandardMaterial({ vertexColors: true, roughness: .48 }), 0, 0, 0);
    p.scene.add(table.net);
    const enamel = material('#00a3ad');
    for (const s of [-1, 1]) {
        p.box(p.fixed, enamel, s * HALF_L, 0, TOP - .064, .045, 2 * HALF_W, .08, .012);
        const title = p.label(p.fixed, 'Ä L M H U L T   •   P A R K E N', s * (HALF_L + .024), 0, TOP - .064, .73, .066);
        title.rotation.set(0, s * Math.PI / 2, 0);
        for (const z of [-.68, -.58, .58, .68]) p.box(p.fixed, p.amber, s * (HALF_L + .023), z, TOP - .064, .004, .048, .078);
        // Painted slats on steel legs.
        for (const x of [-1, 1]) {
            m.block('#163246', [x, .24, s * 3.6], [.08, .48, .4]);
            m.block('#163246', [x, .58, s * 3.83], [.07, .85, .08]);
        }
        for (let i = 0; i < 3; i++) {
            m.block('#e99b47', [0, .47, s * (3.45 + .14 * i)], [2.6, .07, .12]);
            m.block('#dc633e', [0, .63 + i * .145, s * 3.78], [2.6, .12, .06]);
        }
        // Falu red fence with alternating battens and a cream cap.
        for (let i = -26; i <= 26; i++) {
            const c = i % 2 ? '#a43e32' : '#b14a38';
            m.block(c, [s * 4.7, .56, i * .18], [.09, 1.12, .17]);
            m.block(c, [i * .18, .56, s * 4.7], [.17, 1.12, .09]);
        }
        m.block('#f7d8aa', [s * 4.7, 1.12, 0], [.15, .06, 9.6]);
        m.block('#f7d8aa', [0, 1.12, s * 4.7], [9.6, .06, .15]);
        for (let i = -4; i <= 4; i++) {
            const hedge = s * (4.1 + .21 * Math.sin(i)), z = i * 1.32;
            m.oval(i % 2 ? '#428353' : '#307460', [hedge, .48, z], [.58, .6, .87]);
            if (i % 2 === 0) continue;
            // the birches in the middle stand behind the fence: on a phone held upright the camera is up where their crowns would be
            const x = Math.abs(i) === 1 ? s * 7.4 : hedge;
            m.stick('#fff3cf', [x, 0, z], [x, 4, z + .16], .095);
            for (let j = 1; j < 11; j++) m.block('#384552', [x, j * .27, z + j * .011], [.195, .04, .08], [0, j, .1]);
            for (let j = 0; j < 7; j++) {
                const y = 2.45 + j * .26;
                m.oval(['#27644c', '#539643', '#8eb833'][j % 3]!, [x + Math.sin(j), y, z + Math.cos(j)], [1.32, .94, 1.15]);
            }
        }
    }
    p.scene.add(m.mesh());
    p.batch();
    return p;
}
