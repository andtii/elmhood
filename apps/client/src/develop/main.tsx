import '@fontsource/nunito/latin-400.css';
import '@fontsource/nunito/latin-600.css';
import '../admin/admin.css';
import './develop.css';
import { defineApp } from 'sigx';
import { Develop } from './Develop.tsx';

defineApp(<Develop />).mount('#app');
