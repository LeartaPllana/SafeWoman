import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Globe, Users } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useFetch } from '../../lib/useFetch.js';
import { useI18n, formatDate, LANGUAGES } from '../../i18n/index.jsx';
import { OrganizationNavigation } from './Organizations.jsx';
import { useAuth, Field, Loading, Pill, Table, useAction } from '../ui.jsx';

const ENTITIES = ['organization', 'service', 'resource', 'category', 'country'];
const MULTILINE = ['description', 'access_instructions', 'body'];

export function TranslationsPage() {
  const { t } = useI18n();
  const { is } = useAuth();
  const [entity, setEntity] = useState('organization');
  const [edit, setEdit] = useState(null);
  const { data, reload, ...status } = useFetch(`/translations?entity=${entity}`);
  const action = useAction();

  const open = (item, lang) => setEdit({
    entity_id: item.entity_id, label: item.label, lang, id: item.translations[lang]?.id,
    values: Object.fromEntries(Object.keys(data.fields).map((f) => [f, item.translations[lang]?.[f] || ''])),
    source: item.translations.sq,
  });
  function submit(e) {
    e.preventDefault();
    const body = { entity, entity_id: edit.entity_id, lang: edit.lang, values: edit.values };
    action.run(() => api(edit.id ? `/translations/${edit.id}` : '/translations', { method: edit.id ? 'PUT' : 'POST', body }), () => { setEdit(null); reload(); });
  }

  return (
    <>
      <h1>{t('admin.translations')}</h1>
      <Field label={t('field.translations')}>
        <select value={entity} onChange={(e) => { setEntity(e.target.value); setEdit(null); }}>
          {ENTITIES.map((x) => <option key={x} value={x}>{t(`adm.type.${x}`)}</option>)}
        </select>
      </Field>
      {action.feedback}
      {edit && data && (
        <form className="card editor" onSubmit={submit}>
          <h2>{edit.label} · {LANGUAGES.find(([c]) => c === edit.lang)[1]}</h2>
          {Object.keys(data.fields).map((f) => {
            const props = { name: f, value: edit.values[f], onChange: (e) => setEdit({ ...edit, values: { ...edit.values, [f]: e.target.value } }) };
            return (
              <Field key={f} label={t(`field.${f}`)}>
                {edit.lang !== 'sq' && edit.source?.[f] && <small className="source">Shqip: {edit.source[f]}</small>}
                {MULTILINE.includes(f) ? <textarea rows={4} {...props} /> : <input {...props} />}
              </Field>
            );
          })}
          <div className="row">
            <button className="btn btn-primary" disabled={action.busy}>{t('common.save')}</button>
            <button type="button" className="btn" onClick={() => setEdit(null)}>{t('common.cancel')}</button>
          </div>
        </form>
      )}
      <Loading {...status} reload={reload} loading={status.loading && !data} />
      {data && <Table rows={data.items} rowKey="entity_id" columns={[
        { title: t('field.name'), render: (i) => i.label },
        { title: t('adm.missing'), render: (i) => (i.missing.length ? i.missing.join(', ') : t('adm.complete')) },
        ...(is('editor') ? [{ title: t('common.edit'), render: (i) => <div className="row">{data.languages.map((l) => <button key={l} type="button" className="btn small" onClick={() => open(i, l)}>{l}</button>)}</div> }] : []),
      ]} />}
    </>
  );
}

export function VerificationPage() {
  const { t } = useI18n();
  const { is } = useAuth();
  const { data, reload, ...status } = useFetch('/verification');
  const action = useAction();
  const editNote = (log) => {
    const notes = window.prompt(t('field.notes'), log.notes || '');
    if (notes?.trim()) action.run(() => api(`/verification/${log.id}`, { method: 'PUT', body: { notes } }), reload);
  };
  return (
    <>
      <h1>{t('admin.verification')}</h1>
      <OrganizationNavigation />
      <Loading {...status} reload={reload} loading={status.loading && !data} />
      {action.feedback}
      {data && (
        <>
          <h2>{t('adm.queue')}</h2>
          <Table rows={data.queue.map((q) => ({ ...q, key: `${q.type}-${q.id}` }))} rowKey="key" columns={[
            { title: t('field.name'), render: (q) => <Link to={q.type === 'organization' ? `/organizations/${q.id}` : '/resources'}>{q.name}</Link> },
            { title: t('adm.view'), render: (q) => t(`adm.type.${q.type}`) },
            { title: t('field.status'), render: (q) => <Pill value={q.status} /> },
            { title: t('adm.lastReview'), render: (q) => formatDate(q.last_reviewed_at) || '—' },
          ]} />
          <details className="card overview-details verification-history">
          <summary>{t('adm.history')}</summary>
          <Table rows={data.logs} columns={[
            { title: t('adm.lastReview'), render: (l) => formatDate(l.created_at, true) },
            { title: t('field.name'), render: (l) => l.organization_name || `${t('adm.type.resource')} #${l.resource_id}` },
            { title: t('field.status'), render: (l) => <>{t(`status.${l.from_status}`)} → {t(`status.${l.to_status}`)}</> },
            { title: t('adm.responsible'), render: (l) => l.admin_name || '—' },
            { title: t('field.notes'), render: (l) => <>{l.notes || '—'} {is('reviewer') && <button type="button" className="btn small" onClick={() => editNote(l)}>{t('adm.editNote')}</button>}</> },
          ]} />
          </details>
        </>
      )}
    </>
  );
}

const ROLES = ['super_admin', 'editor', 'reviewer'];

export function AdminUsersPage() {
  const { t } = useI18n();
  const { data, reload, ...status } = useFetch('/admin-users');
  const [form, setForm] = useState(null);
  const action = useAction();
  const bind = (k) => ({ name: k, value: form[k], onChange: (e) => setForm({ ...form, [k]: e.target.value }) });
  function submit(e) {
    e.preventDefault();
    action.run(() => api(form.id ? `/admin-users/${form.id}` : '/admin-users', { method: form.id ? 'PUT' : 'POST', body: form }), () => { setForm(null); reload(); });
  }
  return (
    <>
      <div className="page-head"><h1>{t('admin.users')}</h1><button type="button" className="btn btn-primary" onClick={() => setForm({ email: '', name: '', role: 'editor', status: 'active', password: '' })}>{t('common.add')}</button></div>
      {action.feedback}
      {form && (
        <form className="card editor grid2" onSubmit={submit} noValidate>
          <Field label={t('field.name')}><input {...bind('name')} /></Field>
          {!form.id && <Field label={t('field.email')}><input type="email" {...bind('email')} /></Field>}
          <Field label={t('field.role')}><select {...bind('role')}>{ROLES.map((r) => <option key={r} value={r}>{t(`role.${r}`)}</option>)}</select></Field>
          {form.id
            ? <Field label={t('field.status')}><select {...bind('status')}><option value="active">{t('status.active')}</option><option value="disabled">{t('status.disabled')}</option></select></Field>
            : <Field label={t('field.password')}><input type="password" autoComplete="new-password" {...bind('password')} /></Field>}
          <div className="row"><button className="btn btn-primary" disabled={action.busy}>{t('common.save')}</button><button type="button" className="btn" onClick={() => setForm(null)}>{t('common.cancel')}</button></div>
        </form>
      )}
      <Loading {...status} reload={reload} loading={status.loading && !data} />
      {data && <Table rows={data} columns={[
        { title: t('field.name'), render: (u) => u.name },
        { title: t('field.email'), render: (u) => u.email },
        { title: t('field.role'), render: (u) => t(`role.${u.role}`) },
        { title: t('field.status'), render: (u) => <Pill value={u.status} /> },
        { title: t('common.edit'), render: (u) => <button type="button" className="btn small" onClick={() => setForm({ ...u })}>{t('common.edit')}</button> },
      ]} />}
    </>
  );
}

export function SettingsPage() {
  const { t } = useI18n();
  const { is } = useAuth();
  const { data, ...settingsStatus } = useFetch('/settings');
  const [days, setDays] = useState('');
  const [pw, setPw] = useState({ current_password: '', new_password: '' });
  const settings = useAction();
  const password = useAction();
  const canManage = is();
  const shortcuts = [
    ['/countries', 'admin.countries', Globe],
    ...(canManage ? [['/users', 'admin.users', Users]] : []),
  ];
  useEffect(() => { if (data) setDays(data.review_interval_days); }, [data]);

  return (
    <>
      <h1>{t('admin.menu')}</h1>
      <div className="dashboard-shortcuts">
        {shortcuts.map(([to, key, Icon]) => (
          <Link className="dashboard-shortcut" key={to} to={to}>
            <span className="dashboard-shortcut-icon"><Icon size={20} aria-hidden="true" /></span>
            <span>{t(key)}</span>
            <ArrowUpRight className="dashboard-shortcut-arrow" size={17} aria-hidden="true" />
          </Link>
        ))}
      </div>
      <details className="card overview-details">
        <summary>{t('adm.changePassword')}</summary>
        <form noValidate onSubmit={(e) => { e.preventDefault(); password.run(() => api('/auth/password', { method: 'PUT', body: pw }), () => setPw({ current_password: '', new_password: '' })); }}>
          {['current_password', 'new_password'].map((key) => (
            <Field key={key} label={t(`field.${key}`)}>
              <input type="password" autoComplete={key === 'new_password' ? 'new-password' : 'current-password'} value={pw[key]} onChange={(e) => setPw({ ...pw, [key]: e.target.value })} />
            </Field>
          ))}
          <button className="btn btn-primary" disabled={password.busy || !pw.current_password || !pw.new_password}>{t('common.save')}</button>
          {password.feedback}
        </form>
      </details>
      <details className="card overview-details">
        <summary>{t('admin.settings')}</summary>
        <div className="row administration-tools">
          <Link className="btn" to="/services">{t('admin.services')}</Link>
          <Link className="btn" to="/resources">{t('admin.resources')}</Link>
          <Link className="btn" to="/categories">{t('admin.categories')}</Link>
          <Link className="btn" to="/translations">{t('admin.translations')}</Link>
          {is('reviewer') && <Link className="btn" to="/user-activity">{t('admin.userActivity')}</Link>}
        </div>
        <Loading {...settingsStatus} />
        {data && (
          <form noValidate onSubmit={(e) => { e.preventDefault(); if (canManage) settings.run(() => api('/settings', { method: 'PUT', body: { review_interval_days: Number(days) } })); }}>
            <Field label={t('field.review_interval_days')}><input type="number" min="30" max="730" value={days} disabled={!canManage} onChange={(e) => setDays(e.target.value)} /></Field>
            {canManage && <button className="btn btn-primary" disabled={settings.busy}>{t('common.save')}</button>}
            {settings.feedback}
          </form>
        )}
      </details>
    </>
  );
}
