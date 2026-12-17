import Brand from '../Brand.jsx';
import { useCallback, useEffect, useState } from 'react';
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Building2, Users, Siren, MapPin, Settings as Cog, LogOut, Menu, ShieldAlert, UserRound, X } from 'lucide-react';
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
import DemoSections from './pages/DemoSections.jsx';

function Login({ onLogin, onDemo }) {
  const { t } = useI18n();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);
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
  async function startDemo() {
    setDemoBusy(true); setError(null);
    try { const r = await api('/demo/session', { method: 'POST' }); onDemo(r.demo); }
    catch (err) { setError(err); setDemoBusy(false); }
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
        <button type="button" className="btn wide" disabled={demoBusy} onClick={startDemo}>{t('demo.tryDashboard')}</button>
      </form>
    </main>
  );
}

export default function AdminApp() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [admin, setAdmin] = useState(undefined); // undefined = still checking
  const [demo, setDemo] = useState(undefined);
  const [menu, setMenu] = useState(false);

  const check = useCallback(async () => {
    try { const r = await api('/auth/me'); setAdmin(r.admin); setDemo(null); return; } catch { setAdmin(null); }
    try { const r = await api('/demo/session'); setDemo(r.demo); } catch { setDemo(null); }
  }, []);
  useEffect(() => { check(); }, [check]);
  useEffect(() => {
    setMenu(false);
    if (admin) check(); // notice expired or revoked sessions while navigating
  }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps

  if (admin === undefined || (admin === null && demo === undefined)) return <p className="state" role="status">{t('common.loading')}</p>;
  if (!admin && !demo) return <Login onLogin={setAdmin} onDemo={setDemo} />;

  const demoMode = Boolean(demo && !admin);
  const demoAdmin = { name: 'Demo Tester', role: 'reviewer' };
  const viewer = admin || demoAdmin;
  const is = (...roles) => !demoMode && (viewer.role === 'super_admin' || roles.includes(viewer.role));
  const primaryNav = [
    ['/', 'admin.overview', LayoutDashboard],
    ...(demoMode || is('reviewer') ? [
      ['/ai-safety-reports', 'admin.aiReports', ShieldAlert],
      ['/emergency-cases', 'admin.emergencyCases', Siren],
      ...(demoMode ? [['/shared-locations', 'loc.title', MapPin]] : []),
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
    if (demoMode) {
      try { await api('/demo/logout', { method: 'POST' }); } finally { setDemo(null); navigate('/'); }
      return;
    }
    try { await api('/auth/logout', { method: 'POST' }); } catch { await check(); return; }
    setAdmin(null);
    navigate('/');
  }

  return (
    <AuthContext.Provider value={{ admin: viewer, is, demo: demoMode }}>
      <div className={`shell ${demoMode ? 'demo-mode' : ''}`}>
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
            {demoMode && <div className="demo-badge">{t('demo.indicator')}</div>}
            <div className="admin-profile"><span className="admin-profile-icon"><UserRound size={18} aria-hidden="true" /></span><div><strong>{viewer.name}</strong><small>{t(`role.${viewer.role}`)}</small></div></div>
            <LangSelect />
            {demoMode && <button type="button" className="btn wide" onClick={async () => { await api('/demo/reset', { method: 'POST' }); window.location.reload(); }}>{t('demo.reset')}</button>}
            <button type="button" className="btn wide" onClick={signOut}><LogOut size={18} aria-hidden="true" /> {demoMode ? t('demo.exit') : t('admin.signOut')}</button>
          </div>
        </aside>
        <main className="content">
          <Routes>
            <Route path="/" element={<Overview demoMode={demoMode} />} />
            {demoMode ? <Route path="/organizations" element={<DemoSections section="organizations" />} /> : <Route path="/organizations" element={<OrganizationList />} />}
            {!demoMode && <Route path="/organizations/new" element={<OrganizationForm key="new" />} />}
            {!demoMode && <Route path="/organizations/:id" element={<OrganizationView />} />}
            {!demoMode && <Route path="/organizations/:id/edit" element={<OrganizationForm key="edit" />} />}
            {!demoMode && <Route path="/services" element={<ServicesPage />} />}
            {!demoMode && <Route path="/countries" element={<CountriesPage />} />}
            {!demoMode && <Route path="/resources" element={<ResourcesPage />} />}
            {!demoMode && <Route path="/categories" element={<CategoriesPage />} />}
            {!demoMode && <Route path="/translations" element={<TranslationsPage />} />}
            {!demoMode && <Route path="/organizations/verification" element={<VerificationPage />} />}
            {!demoMode && <Route path="/verification" element={<Navigate to="/organizations/verification" replace />} />}
            {demoMode ? <Route path="/emergency-cases" element={<DemoSections section="emergencyCases" />} /> : is('reviewer') && <Route path="/emergency-cases" element={<EmergencyCasesPage />} />}
            {is('reviewer') && <Route path="/user-activity" element={<UserActivityPage />} />}
            {demoMode ? <Route path="/ai-safety-reports" element={<DemoSections section="aiReports" />} /> : is('reviewer') && <Route path="/ai-safety-reports" element={<AIReportsPage />} />}
            {demoMode ? <Route path="/community" element={<DemoSections section="community" />} /> : is('reviewer') && <Route path="/community" element={<CommunityManagementPage />} />}
            {demoMode && <Route path="/shared-locations" element={<DemoSections section="sharedLocations" />} />}
            {is() && <Route path="/users" element={<AdminUsersPage />} />}
            {!demoMode && <Route path="/settings" element={<SettingsPage />} />}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </AuthContext.Provider>
  );
}
