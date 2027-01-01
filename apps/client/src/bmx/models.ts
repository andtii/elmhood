// The rider's clothes (models/rider.glb, made with Sculta from models/src), fetched when one goes in.
import { loadModel } from '../portalgame/models.ts';
export const loadRider = () => loadModel(new URL('./models/rider.glb', import.meta.url).href);
