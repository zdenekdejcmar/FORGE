import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './styles.css';

// Preserve auto-create intent across navigation for E2E.
if (typeof window !== 'undefined' && window.location.search.includes('autoCreateCharacter=1')) {
  try {
    localStorage.setItem('autoCreateCharacter', '1');
  } catch (err) {
    // ignore localStorage errors in test environments
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
);
