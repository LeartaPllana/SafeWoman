import Brand from '../Brand.jsx';
import { useCallback, useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Building2, Users, Siren, Settings as Cog, LogOut, Menu, ShieldAlert, UserRound, X } from 'lucide-react';
import { api } from '../lib/api.js';
import { useI18n } from '../i18n/index.jsx';
import { AuthContext, LangSelect, ErrorBox, Field } from './ui.jsx';
import Overview from './pages/Overview.jsx';
import { OrganizationList, OrganizationForm, OrganizationView } from './pages/Organizations.jsx';
import { ServicesPage, CountriesPage, CategoriesPage, ResourcesPage } from './pages/Catalog.jsx';
import { TranslationsPage, VerificationPage, AdminUsersPage, SettingsPage } from './pages/Manage.jsx';
import { EmergencyCasesPage, UserActivityPage } from './pages/SafetyCases.jsx';
import AIReportsPage from './pages/AIReports.jsx';
import CommunityManagementPage from './pages/CommunityManagement.jsx';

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
        <div className="login-head">
          <Brand />
          <LangSelect />
        </div>
        <h1>{t('admin.login')}</h1>
        <Field label={t('field.email')}><input name="email" type="email" autoComplete="username" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
        <Field label={t('admin.password')}><input name="password" type="password" autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
        <ErrorBox error={error} />
        <button className="btn btn-primary wide" disabled={busy}>{t('admin.signIn')}</button>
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
  const primaryNav = [
    ['/', 'admin.overview', LayoutDashboard],
    ...(is('reviewer') ? [
      ['/ai-safety-reports', 'admin.aiReports', ShieldAlert],
      ['/emergency-cases', 'admin.emergencyCases', Siren],
      ['/community', 'admin.community', Users],
    ] : []),
    ['/organizations', 'admin.organizations', Building2],
  ];
  const renderLink = ([to, key, Icon]) => (
    <NavLink key={to} to={to} end={to === '/'}>
      <Icon size={18} aria-hidden="true" />
      {t(key)}
    </NavLink>
  );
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
            <NavLink className="admin-brand-link" to="/" aria-label={t('admin.overview')}><Brand /></NavLink>
            <button type="button" className="btn menu-toggle" aria-expanded={menu} aria-controls="dashboard-menu" onClick={() => setMenu(!menu)}>{menu ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />} {t('admin.menu')}</button>
          </div>
          <nav id="dashboard-menu" aria-label={t('admin.menu')}>
            {primaryNav.map(renderLink)}
            {renderLink(['/settings', 'admin.menu', Cog])}
          </nav>
          <div className="side-foot">
            <div className="admin-profile"><span className="admin-profile-icon"><UserRound size={18} aria-hidden="true" /></span><div><strong>{admin.name}</strong><small>{t(`role.${admin.role}`)}</small></div></div>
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
            <Route path="/organizations/verification" element={<VerificationPage />} />
            <Route path="/verification" element={<Navigate to="/organizations/verification" replace />} />
            {is('reviewer') && <Route path="/emergency-cases" element={<EmergencyCasesPage />} />}
            {is('reviewer') && <Route path="/user-activity" element={<UserActivityPage />} />}
            {is('reviewer') && <Route path="/ai-safety-reports" element={<AIReportsPage />} />}
            {is('reviewer') && <Route path="/community" element={<CommunityManagementPage />} />}
            {is() && <Route path="/users" element={<AdminUsersPage />} />}
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </AuthContext.Provider>
  );
}
