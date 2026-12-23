// What the server has settled of the cars before the buses at closed level crossings (packages/buses room.ts), as net.ts hears it: apart
// from the buses, which come later than the connection.
import type { QueueRoom } from '@elmhood/protocol';

export const behindCars = { rooms: [] as readonly QueueRoom[] };
