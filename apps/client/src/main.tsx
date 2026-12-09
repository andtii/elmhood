import './styles.css';
import { defineApp } from 'sigx';
import { App } from './App';
import { installProbe } from './probe.ts';

installProbe(); // window.__elmhood with ?probe=1 (the browser check), else nothing
const app = defineApp(<App />);
app.mount('#app');
