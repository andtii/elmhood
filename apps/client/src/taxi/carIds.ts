// Which of the ridden things' ids (protocol bikes.ts) are cars: the taxis (rank.ts) and the monster trucks
// (monster/depot.ts). To the server they are bicycles; to the town they are not: nobody rides one as a
// bicycle, none is drawn as one, standing or ridden. Ask this wherever the answer means "this is no bicycle".
import { isTruckId } from '../monster/depot.ts';
import { isTaxiId } from './rank.ts';

/** Is this ridden thing's id a car of the fleet (taxi/taxis.ts): a taxi or a monster truck? */
export const isCarId = (id: number | undefined): boolean => isTaxiId(id) || isTruckId(id);
