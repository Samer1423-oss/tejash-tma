import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import './prefs.ts';   // til va mavzuni birinchi chizishdan oldin qo‘llaydi
import { tg } from './telegram.ts';
import './index.css';

tg?.ready();
tg?.expand();
createRoot(document.getElementById('root')!).render(<App />);
