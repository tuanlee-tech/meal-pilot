import React from 'react';
import ReactDOM from 'react-dom/client';
import './f7-init';
import 'framework7/css/bundle';
import './styles/app-ios.css';
import { initPwaAutoUpdater } from './adapters/pwa-updater';
import { App } from './App';

initPwaAutoUpdater();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
