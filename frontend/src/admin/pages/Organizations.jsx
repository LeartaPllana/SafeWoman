import { useEffect, useState } from 'react';
import { BadgeCheck, Building2 } from 'lucide-react';
import { Link, NavLink, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useFetch } from '../../lib/useFetch.js';
import { useI18n, formatDate } from '../../i18n/index.jsx';
import { useAuth, Field, Loading, Pill, Table, useAction, TranslationFields, cleanTranslations } from '../ui.jsx';
import ReviewPanel from './ReviewPanel.jsx';

const SPEC = [['description', true], ['access_instructions', true], ['opening_hours', false]];

export function OrganizationNavigation() {
  const { t } = useI18n();
  return (
    <nav className="organization-navigation" aria-label={t('admin.organizations')}>
      <NavLink to="/organizations" end><Building2 size={18} aria-hidden="true" />{t('admin.organizations')}</NavLink>
      <NavLink to="/organizations/verification"><BadgeCheck size={18} aria-hidden="true" />{t('admin.verification')}</NavLink>
    </nav>
  );
}

export function OrganizationList() {
  const { t, lang } = useI18n();
  const { is } = useAuth();
  const [filter, setFilter] = useState({ q: '', status: '', country: '' });
  const params = new URLSearchParams({ scope: 'admin', lang });
  Object.entries(filter).forEach(([k, v]) => v && params.set(k, v));
  const list = useFetch(`/organizations?${params}`);
  const countries = useFetch(`/countries?scope=admin&lang=${lang}`);
  const country = (id) => countries.data?.find((c) => c.id === id)?.name;
  return (
    <>
      <div className="page-head">
        <h1>{t('admin.organizations')}</h1>
        {is('editor') && <Link className="btn btn-primary" to="/organizations/new">{t('common.add')}</Link>}
      </div>
      <OrganizationNavigation />
      <div className="filters organization-filters">
        <Field label={t('common.search')}><input type="search" value={filter.q} onChange={(e) => setFilter({ ...filter, q: e.target.value })} /></Field>
        <Field label={t('field.status')}>
          <select value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value })}>
            <option value="">{t('common.all')}</option>
            {['pending', 'verified', 'needs_review', 'archived'].map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
          </select>
        </Field>
        <Field label={t('field.country_id')}>
          <select value={filter.country} onChange={(e) => setFilter({ ...filter, country: e.target.value })}>
            <option value="">{t('common.all')}</option>
            {countries.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
      </div>
      <Loading {...list} />
      {list.data && <Table rows={list.data} columns={[
        { title: t('field.name'), render: (o) => <Link to={`/organizations/${o.id}`}>{o.name}</Link> },
        { title: t('field.country_id'), render: (o) => country(o.country_id) },
        { title: t('field.status'), render: (o) => <><Pill value={o.status} /> <Pill value={o.is_published ? 'published' : 'unpublished'} /></> },
        { title: t('adm.lastReview'), render: (o) => formatDate(o.last_reviewed_at) || '—' },
      ]} />}
    </>
  );
}

const BLANK = { country_id: '', name: '', phone: '', email: '', website: '', address: '', source_url: '', internal_notes: '', category_ids: [], language_codes: [], translations: {} };

function normalizeWebAddress(value) {
  const address = value.trim();
  return /^(?:[\w-]+\.)+[\w-]+(?=[:/?#]|$)/u.test(address) && !address.includes('://')
    ? `https://${address}`
    : address;
}

export function OrganizationForm() {
  const { id } = useParams();
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const { is } = useAuth();
  const countries = useFetch(`/countries?scope=admin&lang=${lang}`);
  const categories = useFetch(`/categories?scope=admin&lang=${lang}`);
  const languages = useFetch('/languages');
  const [form, setForm] = useState(id ? null : BLANK);
  const [loadError, setLoadError] = useState(null);
  const action = useAction();

  useEffect(() => {
    if (!id) return;
    api(`/organizations/${id}?scope=admin`).then(
      (r) => setForm(Object.fromEntries(Object.keys(BLANK).map((k) => [k, r.data[k] ?? BLANK[k]]))),
      setLoadError,
    );
  }, [id]);

  if (!is('editor')) return <p className="alert">{t('error.forbidden')}</p>;
  if (!form) return <Loading loading={!loadError} error={loadError} reload={() => window.location.reload()} />;

  const input = (key, extra = {}) => (
    <Field label={t(`field.${key}`)}><input name={key} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...extra} /></Field>
  );
  const toggle = (key, value) => setForm({ ...form, [key]: form[key].includes(value) ? form[key].filter((v) => v !== value) : [...form[key], value] });

  function submit(e) {
    e.preventDefault();
    const body = {
      ...form,
      country_id: Number(form.country_id) || null,
      website: normalizeWebAddress(form.website),
      source_url: normalizeWebAddress(form.source_url),
      translations: cleanTranslations(form.translations, SPEC),
    };
    action.run(() => api(id ? `/organizations/${id}` : '/organizations', { method: id ? 'PUT' : 'POST', body }),
      (data) => navigate(`/organizations/${data.id}`, { state: { reverify: data.requires_reverification } }));
  }

  return (
    <form onSubmit={submit}>
      <h1>{t(id ? 'common.edit' : 'common.add')}: {t('adm.type.organization')}</h1>
      <div className="card grid2">
        {input('name', { maxLength: 200, required: true })}
        <Field label={t('field.country_id')}>
          <select name="country_id" required value={form.country_id} onChange={(e) => setForm({ ...form, country_id: e.target.value })}>
            <option value="">—</option>
            {countries.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        {input('phone', { type: 'tel' })}
        {input('email', { type: 'email' })}
        {input('website', { inputMode: 'url' })}
        {input('address', { maxLength: 300 })}
        {input('source_url', { inputMode: 'url' })}
        {input('internal_notes')}
      </div>
      <fieldset className="card checks">
        <legend>{t('field.category_ids')}</legend>
        {categories.data?.map((c) => <label key={c.id} className="check"><input type="checkbox" name={`category-${c.id}`} checked={form.category_ids.includes(c.id)} onChange={() => toggle('category_ids', c.id)} /> {c.name}</label>)}
      </fieldset>
      <fieldset className="card checks">
        <legend>{t('field.language_codes')}</legend>
        {languages.data?.map((l) => <label key={l.code} className="check"><input type="checkbox" name={`language-${l.code}`} checked={form.language_codes.includes(l.code)} onChange={() => toggle('language_codes', l.code)} /> {l.name}</label>)}
      </fieldset>
      <div className="card grid3"><TranslationFields spec={SPEC} value={form.translations} onChange={(translations) => setForm({ ...form, translations })} /></div>
      {action.feedback}
      <div className="row">
        <button className="btn btn-primary" disabled={action.busy}>{t('common.save')}</button>
        <Link className="btn" to={id ? `/organizations/${id}` : '/organizations'}>{t('common.cancel')}</Link>
      </div>
    </form>
  );
}

export function OrganizationView() {
  const { id } = useParams();
  const { t, lang } = useI18n();
  const { is } = useAuth();
  const { data: org, reload, ...status } = useFetch(`/organizations/${id}?scope=admin&lang=${lang}`);
  const categories = useFetch(`/categories?scope=admin&lang=${lang}`);
  return (
    <>
      <Loading {...status} loading={status.loading && !org} reload={reload} />
      {org && (
        <>
          <div className="page-head">
            <h1>{org.name}</h1>
            {is('editor') && <Link className="btn" to={`/organizations/${id}/edit`}>{t('common.edit')}</Link>}
          </div>
          <dl className="card grid2">
            {['phone', 'email', 'website', 'address', 'source_url', 'internal_notes'].map((k) => <div key={k}><dt>{t(`field.${k}`)}</dt><dd>{org[k] || '—'}</dd></div>)}
            <div><dt>{t('field.category_ids')}</dt><dd>{org.category_ids.map((c) => categories.data?.find((x) => x.id === c)?.name).filter(Boolean).join(', ') || '—'}</dd></div>
            <div><dt>{t('field.language_codes')}</dt><dd>{org.language_codes.join(', ') || '—'}</dd></div>
            <div><dt>{t('field.description')}</dt><dd>{org.description || '—'}</dd></div>
            <div><dt>{t('field.access_instructions')}</dt><dd>{org.access_instructions || '—'}</dd></div>
            <div><dt>{t('field.opening_hours')}</dt><dd>{org.opening_hours || '—'}</dd></div>
          </dl>
          <section className="card">
            <div className="page-head"><h2>{t('admin.services')}</h2><Link className="btn" to="/services">{t('admin.services')}</Link></div>
            <Table rows={org.services} columns={[
              { title: t('field.name'), render: (s) => s.name },
              { title: t('field.status'), render: (s) => <Pill value={s.status} /> },
            ]} />
          </section>
          <ReviewPanel type="organization" item={org} onChange={reload} />
        </>
      )}
    </>
  );
}
