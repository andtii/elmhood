import { look } from '../look.ts';

export default look({
    teeLift: [2.28, 1],
    colours: { felt: '#303453', wall: '#212443', top: '#ffcb37', flag: '#fa4f34', sign: '#163150', accent: '#ffc145', sky: '#946f94' },
    rides: { single: { as: 'rails', legs: false, colour: '#12cec0' }, twin: { as: 'rails', legs: false, colour: '#ff5726' }, net: { as: 'gutter', legs: false } },
    cuts: [{ on: 'twin', for: 3.2, eye: [-1.2, 3.8, 1.3] }],
    build() {},
});
