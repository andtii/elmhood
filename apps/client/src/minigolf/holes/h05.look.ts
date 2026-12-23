import * as T from 'three';
import { look } from '../look.ts';

export default look({
    colours: { felt: '#118682', wall: '#9e1640', top: '#ffc354', flag: '#ff445b', sign: '#42204e', accent: '#ffb72c', sky: '#ed8f88' },
    decks: { jump: { felt: '#e73c51' } },
    cuts: [{ on: 'tins', for: 1, eye: [1.85, 2.45, 1.75], at: [0, 4.3, 0.45] }],
    build(k) {
        for (let i = 0; i < 3; i++) {
            const tins = k.post(i, (m) => {
                for (let j = 0; j < 3 - i; j++) m.add(new T.CylinderGeometry(0.217, 0.217, 0.395, 24), ['#f33456', '#fbbb36', '#de3158'][j]!, [0.22 * j, 0.2 + j * 0.4, 0]);
            });
            k.each((n) => { tins.visible = n.on('tins') < 0; });
        }
    },
});

