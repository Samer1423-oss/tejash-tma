import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { tg } from './telegram.ts';
import './index.css';

tg?.ready();
tg?.expand();
createRoot(document.getElementById('root')!).render(<App />);
