// Opens the figure creator from the game: a small button under the train button (top right),
// styled like it. Needed on phones and tablets, which have no K key.
import { component } from 'sigx';
import { TOUCH } from '../device.ts';
import { openCreator } from './creatorState.ts';
import './figureButton.css';

export const FigureButton = component(() => () => (
    <button class="figure-btn" title="Ändra din figur (K)" onClick={openCreator}>{TOUCH ? '👤 figur' : 'K · figur'}</button>
));
