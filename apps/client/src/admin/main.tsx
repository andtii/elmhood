import '@fontsource/schibsted-grotesk/latin-400.css';
import '@fontsource/schibsted-grotesk/latin-500.css';
import '@fontsource/schibsted-grotesk/latin-600.css';
import '@fontsource/schibsted-grotesk/latin-700.css';
import './admin.css';
import '../develop/develop.css';
import { defineApp } from 'sigx';
import { Admin } from './Admin.tsx';

defineApp(<Admin />).mount('#app');
