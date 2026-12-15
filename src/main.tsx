import React from 'react';
import ReactDOM from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import { HideProvider, ToastProvider } from './components/ui';
import { requestPersistence } from './lib/db';
import './styles.css';

registerSW({ immediate: true });
requestPersistence();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ToastProvider>
      <HideProvider>
        <App />
      </HideProvider>
    </ToastProvider>
  </React.StrictMode>,
);
