import '@fontsource/baloo-2/500.css';
import '@fontsource/baloo-2/700.css';
import '@fontsource/kalam/700.css';
import './style.css';
import './phone.css';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';

document.querySelector('meta[name=theme-color]')?.setAttribute('content', '#141a3f');
createRoot(document.getElementById('root')!).render(<App />);
