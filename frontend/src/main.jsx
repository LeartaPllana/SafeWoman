import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import App from './App.jsx';
import { I18nProvider } from './i18n/index.jsx';
import './styles/base.css';
import './styles/calculator.css';
import './styles/private.css';
import './styles/desktop-calculator.css';

// MemoryRouter: private screens never appear in the address bar or browser history.
createRoot(document.getElementById('root')).render(
  <I18nProvider>
    <MemoryRouter>
      <App />
    </MemoryRouter>
  </I18nProvider>,
);

if ('serviceWorker' in navigator && window.isSecureContext && !['localhost', '127.0.0.1'].includes(window.location.hostname)) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
