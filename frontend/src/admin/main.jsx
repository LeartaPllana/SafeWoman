import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import AdminApp from './AdminApp.jsx';
import { I18nProvider } from '../i18n/index.jsx';
import '../styles/base.css';
import '../styles/admin.css';

createRoot(document.getElementById('root')).render(
  <I18nProvider preferenceKey="dashboardLanguage">
    <HashRouter>
      <AdminApp />
    </HashRouter>
  </I18nProvider>,
);
