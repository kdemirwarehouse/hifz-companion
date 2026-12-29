import '@fontsource-variable/figtree';
import './styles.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppProvider } from './app-context.tsx';
import { App } from './App.tsx';

// Ask the browser not to clear the lists when storage runs low.
navigator.storage?.persist?.().catch(() => {});

// Saves the app on the device, so it also opens without a connection.
if (import.meta.env.PROD) navigator.serviceWorker?.register('./sw.js').catch(() => {});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppProvider>
      <App />
    </AppProvider>
  </StrictMode>,
);
