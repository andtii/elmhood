import './styles.css';
import { defineApp } from 'sigx';
import { App } from './App';

const app = defineApp(<App />);
app.mount('#app');
