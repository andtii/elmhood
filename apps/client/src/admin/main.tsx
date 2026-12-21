import '@fontsource/nunito/latin-400.css';
import '@fontsource/nunito/latin-600.css';
import './admin.css';
import '../develop/develop.css';
import { defineApp } from 'sigx';
import { Admin } from './Admin.tsx';

defineApp(<Admin />).mount('#app');
