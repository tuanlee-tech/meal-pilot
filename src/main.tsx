import React from 'react';
import ReactDOM from 'react-dom/client';
import './f7-init';
import 'framework7/css/bundle';
import 'framework7-icons/css/framework7-icons.css';
import './styles/app-ios.css';
import { App } from './App';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
