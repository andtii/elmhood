import { look } from '../look.ts';

export default look({
    colours: { felt: '#359970', wall: '#24536b', top: '#ffce58', flag: '#ff473e', sign: '#184661', accent: '#ff9236' },
    rides: { gust: { as: 'none' }, gutter: { as: 'track', colour: '#f4973d', colour2: '#ffe69a' } },
    teeLift: [0.65, 0],
    cuts: [{ on: 'gust', for: 4.9, eye: [2.4, 0.8, 3.2] }],
    build() {},
});
