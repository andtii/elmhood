// Which cars have an inside, as a plan (seats, floors, walls) and as a model. A car's inside is drawn
// where one can see it: a standing train's beside the camera (Trains.tsx); until then a car's windows
// show what the shader makes up (cars/material.ts: `saloon`). The models are made in a worker
// (modelWorker.ts), and what makes them isn't in the game's own script.
import type { CarType } from '../models.ts';
import { krosatagInside } from './krosatag.ts';
import { endInside as oresundEnd, midInside as oresundMid } from './oresund.ts';
import { endInside, lowInside, midInside } from './pagatag.ts';
import type { Inside } from './plan.ts';

/** The inside's model is drawn within this distance of the camera (m), from the car's nearest wall. */
export const SEEN = 16;

/** The models there are (makeModel.ts). */
export type Room = 'krosatag' | 'pagaEnd' | 'pagaMid' | 'pagaLow' | 'oresundEnd' | 'oresundMid';

export const INSIDES: Partial<Record<CarType, { plan: Inside; room: Room }>> = {
    x11: { plan: krosatagInside, room: 'krosatag' }, x11Panto: { plan: krosatagInside, room: 'krosatag' },
    pagaEnd: { plan: endInside, room: 'pagaEnd' },
    pagaMid: { plan: midInside, room: 'pagaMid' },
    pagaLow: { plan: lowInside, room: 'pagaLow' },
    x31First: { plan: oresundEnd, room: 'oresundEnd' }, x31Second: { plan: oresundEnd, room: 'oresundEnd' },
    x31Mid: { plan: oresundMid, room: 'oresundMid' },
};
