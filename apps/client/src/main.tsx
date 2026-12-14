import './sky/worldShading.ts';   // first: it changes how every material is compiled
import './styles.css';
import { defineApp } from 'sigx';
import { App } from './App';
import { installProbe } from './probe.ts';
import { installNoSelect } from './noselect.ts';
import { installVersionWatch } from './version/watch.ts';

installProbe(); // window.__elmhood with ?probe=1 (the browser check), else nothing
installVersionWatch(); // a banner when a deploy has replaced the files this page still needs
installNoSelect(); // no text selection, callout or page zoom from a held finger (iPad)
const app = defineApp(<App />);
app.mount('#app');
