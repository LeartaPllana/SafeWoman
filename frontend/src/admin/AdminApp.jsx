import { useCallback, useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Building2, LifeBuoy, Globe, BookOpen, Tags, Languages, BadgeCheck, Users, Siren, Activity as ActivityIcon, Settings as Cog, LogOut, Menu, ShieldAlert } from 'lucide-react';
import { api } from '../lib/api.js';
import { useI18n } from '../i18n/index.jsx';
import { AuthContext, LangSelect, ErrorBox, Field } from './ui.jsx';
import Overview from './pages/Overview.jsx';
import { OrganizationList, OrganizationForm, OrganizationView } from './pages/Organizations.jsx';
import { ServicesPage, CountriesPage, CategoriesPage, ResourcesPage } from './pages/Catalog.jsx';
import { TranslationsPage, VerificationPage, AdminUsersPage, SettingsPage } from './pages/Manage.jsx';
import { EmergencyCasesPage, UserActivityPage } from './pages/SafetyCases.jsx';
import AIReportsPage from './pages/AIReports.jsx';

function Login({ onLogin }) {
  const { t } = useI18n();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await api('/auth/login', { method: 'POST', body: form });
      onLogin(r.admin);
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }
  return (
    <main className="login">
      <form className="card" onSubmit={submit}>
        <p className="wordmark">Safe Her</p>
        <h1>{t('admin.login')}</h1>
        <Field label={t('field.email')}><input name="email" type="email" autoComplete="username" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
        <Field label={t('admin.password')}><input name="password" type="password" autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
        <ErrorBox error={error} />
        <button className="btn btn-primary wide" disabled={busy}>{t('admin.signIn')}</button>
        <LangSelect />
      </form>
    </main>
  );
}

export default function AdminApp() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [admin, setAdmin] = useState(undefined); // undefined = still checking
  const [menu, setMenu] = useState(false);

  const check = useCallback(() => api('/auth/me').then((r) => setAdmin(r.admin), () => setAdmin(null)), []);
  useEffect(() => { check(); }, [check]);
  useEffect(() => {
    setMenu(false);
    if (admin) check(); // notice expired or revoked sessions while navigating
  }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  if (admin === undefined) return <p className="state" role="status">{t('common.loading')}</p>;
  if (!admin) return <Login onLogin={setAdmin} />;

  const is = (...roles) => admin.role === 'super_admin' || roles.includes(admin.role);
  const nav = [
    ['/', 'admin.overview', LayoutDashboard], ['/organizations', 'admin.organizations', Building2],
    ['/services', 'admin.services', LifeBuoy], ['/countries', 'admin.countries', Globe],
    ['/resources', 'admin.resources', BookOpen], ['/categories', 'admin.categories', Tags],
    ['/translations', 'admin.translations', Languages], ['/verification', 'admin.verification', BadgeCheck],
    ...(is('reviewer') ? [['/emergency-cases', 'admin.emergencyCases', Siren], ['/user-activity', 'admin.userActivity', ActivityIcon], ['/ai-safety-reports', 'admin.aiReports', ShieldAlert]] : []),
    ...(is() ? [['/users', 'admin.users', Users]] : []), ['/settings', 'admin.settings', Cog],
  ];
  async function signOut() {
    try { await api('/auth/logout', { method: 'POST' }); } catch { await check(); return; }
    setAdmin(null);
    navigate('/');
  }

  return (
    <AuthContext.Provider value={{ admin, is }}>
      <div className="shell">
        <aside className={menu ? 'sidebar open' : 'sidebar'}>
          <div className="side-head">
            <span className="wordmark">Safe Her</span>
            <button type="button" className="btn menu-toggle" aria-expanded={menu} onClick={() => setMenu(!menu)}><Menu size={20} aria-hidden="true" /> {t('admin.menu')}</button>
          </div>
          <nav>
            {nav.map(([to, key, Icon]) => <NavLink key={to} to={to} end={to === '/'}><Icon size={18} aria-hidden="true" /> {t(key)}</NavLink>)}
          </nav>
          <div className="side-foot">
            <p><strong>{admin.name}</strong><br /><small>{t(`role.${admin.role}`)}</small></p>
            <LangSelect />
            <button type="button" className="btn wide" onClick={signOut}><LogOut size={18} aria-hidden="true" /> {t('admin.signOut')}</button>
          </div>
        </aside>
        <main className="content">
          <Routes>
            <Route path="/" element={<Overview />} />
            <Route path="/organizations" element={<OrganizationList />} />
            <Route path="/organizations/new" element={<OrganizationForm key="new" />} />
            <Route path="/organizations/:id" element={<OrganizationView />} />
            <Route path="/organizations/:id/edit" element={<OrganizationForm key="edit" />} />
            <Route path="/services" element={<ServicesPage />} />
            <Route path="/countries" element={<CountriesPage />} />
            <Route path="/resources" element={<ResourcesPage />} />
            <Route path="/categories" element={<CategoriesPage />} />
            <Route path="/translations" element={<TranslationsPage />} />
            <Route path="/verification" element={<VerificationPage />} />
            {is('reviewer') && <Route path="/emergency-cases" element={<EmergencyCasesPage />} />}
            {is('reviewer') && <Route path="/user-activity" element={<UserActivityPage />} />}
            {is('reviewer') && <Route path="/ai-safety-reports" element={<AIReportsPage />} />}
            {is() && <Route path="/users" element={<AdminUsersPage />} />}
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </AuthContext.Provider>
  );
}
