import { createPinia } from 'pinia';
import { createApp } from 'vue';
import 'maplibre-gl/dist/maplibre-gl.css';
import App from './App.vue';
import { startSettings } from './lib/settings.ts';
import './style.css';

startSettings();
createApp(App).use(createPinia()).mount('#app');
