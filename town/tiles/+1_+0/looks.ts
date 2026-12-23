import type { HouseLooks } from '@elmhood/town-kit';

export const looks: HouseLooks = {
  // the waste store by Norra Parkgatan: weathering steel, most of its panels perforated, a thin flat roof
  w1425025742: { plain: true, roofShape: 'flat', chimneys: 0, walls: 'render', wall: '#8a5038', trim: '#7c4833', band: '#7c4833', roof: '#7c4833', front: 10,
    openings: { front: [...[2.7, 7.7, 12.7].map((at) => ({ at, w: 4.8, h: 2.7, y: 0.05, kind: 'hatch' as const, colour: '#54403c' })), { at: -1.6, w: 1, h: 2.05, kind: 'door', colour: '#8f979d', main: true }],
      right: [{ at: 2.3, w: 3.9, h: 2.7, y: 0.05, kind: 'hatch', colour: '#54403c' }, { at: 6.5, w: 3.9, h: 2.7, y: 0.05, kind: 'hatch', colour: '#54403c' }] } },
};
