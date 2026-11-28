// Services, countries, categories and safety resources share one list + editor pattern.
import { useState } from 'react';
import { api } from '../../lib/api.js';
import { useFetch } from '../../lib/useFetch.js';
import { useI18n, formatDate } from '../../i18n/index.jsx';
import { useAuth, Field, Loading, Pill, Table, useAction, TranslationFields, cleanTranslations } from '../ui.jsx';
import ReviewPanel from './ReviewPanel.jsx';

function Crud({ title, endpoint, blank, spec, columns, fields, toBody, remove, extra }) {
  const { t, lang } = useI18n();
  const { is } = useAuth();
  const list = useFetch(`/${endpoint}?scope=admin&lang=${lang}`);
  const [form, setForm] = useState(null);
  const action = useAction();
  const selected = form?.id ? list.data?.find((r) => r.id === form.id) : null;

  const open = (row) => setForm({ ...Object.fromEntries(Object.keys(blank).map((k) => [k, row?.[k] ?? blank[k]])), id: row?.id || null });
  function submit(e) {
    e.preventDefault();
    const body = { ...toBody(form), translations: cleanTranslations(form.translations, spec) };
    action.run(() => api(form.id ? `/${endpoint}/${form.id}` : `/${endpoint}`, { method: form.id ? 'PUT' : 'POST', body }),
      () => { setForm(null); list.reload(); });
  }
  const bind = (key) => ({ name: key, value: form[key] ?? '', onChange: (e) => setForm({ ...form, [key]: e.target.value }) });

  return (
    <>
      <div className="page-head"><h1>{t(title)}</h1>{is('editor') && <button type="button" className="btn btn-primary" data-action="add" onClick={() => open(null)}>{t('common.add')}</button>}</div>
      {action.feedback}
      {form && is('editor') && (
        <form className="card editor" onSubmit={submit} noValidate>
          <div className="grid2">{fields(bind)}</div>
          <div className="grid3"><TranslationFields spec={spec} value={form.translations} onChange={(translations) => setForm({ ...form, translations })} /></div>
          <div className="row">
            <button className="btn btn-primary" disabled={action.busy}>{t('common.save')}</button>
            <button type="button" className="btn" onClick={() => setForm(null)}>{t('common.cancel')}</button>
          </div>
        </form>
      )}
      {selected && extra?.(selected, list.reload)}
      <Loading {...list} loading={list.loading && !list.data} />
      {list.data && <Table rows={list.data} columns={[
        ...columns,
        { title: t('common.edit'), render: (r) => (
          <div className="row">
            <button type="button" className="btn small" onClick={() => open(r)}>{t(is('editor') ? 'common.edit' : 'adm.view')}</button>
            {remove && is('editor') && <button type="button" className="btn small" disabled={action.busy} onClick={() => window.confirm(t('common.confirmDelete')) && action.run(() => api(`/${endpoint}/${r.id}`, { method: 'DELETE' }), () => { setForm(null); list.reload(); })}>{t('common.delete')}</button>}
          </div>
        ) },
      ]} />}
      {/* Reviewers cannot open the editor, but still need the review controls. */}
      {form && !is('editor') && <button type="button" className="btn" onClick={() => setForm(null)}>{t('common.cancel')}</button>}
    </>
  );
}

const Options = ({ rows, label = 'name', empty = '—' }) => <><option value="">{empty}</option>{rows?.map((r) => <option key={r.id} value={r.id}>{r[label]}</option>)}</>;
const nameOf = (rows, id) => rows?.find((r) => r.id === id)?.name || '—';
const StatusOptions = ({ values }) => { const { t } = useI18n(); return values.map((v) => <option key={v} value={v}>{t(`status.${v}`)}</option>); };

export function ServicesPage() {
  const { t, lang } = useI18n();
  const orgs = useFetch(`/organizations?scope=admin&lang=${lang}`);
  const cats = useFetch(`/categories?scope=admin&lang=${lang}`);
  return <Crud title="admin.services" endpoint="services" remove
    blank={{ organization_id: '', category_id: '', status: 'draft', translations: {} }}
    spec={[['name', false], ['description', true]]}
    toBody={(f) => ({ organization_id: Number(f.organization_id) || null, category_id: Number(f.category_id) || null, status: f.status })}
    columns={[
      { title: t('field.name'), render: (s) => s.name },
      { title: t('field.organization_id'), render: (s) => s.organization_name },
      { title: t('field.status'), render: (s) => <Pill value={s.status} /> },
    ]}
    fields={(bind) => <>
      <Field label={t('field.organization_id')}><select {...bind('organization_id')}><Options rows={orgs.data} /></select></Field>
      <Field label={t('field.category_id')}><select {...bind('category_id')}><Options rows={cats.data} /></select></Field>
      <Field label={t('field.status')}><select {...bind('status')}><StatusOptions values={['draft', 'published']} /></select></Field>
    </>} />;
}

export function CountriesPage() {
  const { t } = useI18n();
  const { is } = useAuth();
  const verify = useAction();
  const [version, setVersion] = useState(0);
  return (
    <>
      {verify.feedback}
      <Crud key={version} title="admin.countries" endpoint="countries"
        blank={{ code: '', sos_contact_number: '', emergency_number: '', emergency_source_url: '', status: 'active', translations: {} }}
        spec={[['name', false]]}
        toBody={(f) => ({ code: f.code, sos_contact_number: f.sos_contact_number, emergency_number: f.emergency_number, emergency_source_url: f.emergency_source_url, status: f.status })}
        columns={[
          { title: t('field.name'), render: (c) => `${c.name} (${c.code})` },
          { title: t('field.emergency_number'), render: (c) => c.emergency_number ? (
            <div>
              <strong>{c.emergency_number}</strong><br />
              <small>{c.emergency_verified_at ? `${t('adm.numberVerified')} · ${formatDate(c.emergency_verified_at)}` : t('adm.numberUnverified')}</small><br />
              {c.emergency_source_url && <a href={c.emergency_source_url} target="_blank" rel="noopener noreferrer">{t('field.emergency_source_url')}</a>}
              {!c.emergency_verified_at && is('reviewer') && <button type="button" className="btn small" onClick={() => verify.run(() => api(`/countries/${c.id}/verify-emergency`, { method: 'POST' }), () => setVersion((v) => v + 1))}>{t('adm.verifyNumber')}</button>}
            </div>
          ) : '—' },
          { title: t('field.demo_contact'), render: (c) => c.sos_contact_number ? <><strong>{c.sos_contact_number}</strong><br /><small>{t('sos.temporaryContact')}</small></> : '—' },
          { title: t('field.status'), render: (c) => <Pill value={c.status} /> },
        ]}
        fields={(bind) => <>
          <Field label={t('field.code')}><input {...bind('code')} maxLength={2} /></Field>
          <Field label={t('field.status')}><select {...bind('status')}><StatusOptions values={['active', 'inactive']} /></select></Field>
          <Field label={t('field.emergency_number')}><input {...bind('emergency_number')} type="tel" /></Field>
          <Field label={t('field.demo_contact')}><input {...bind('sos_contact_number')} type="tel" /></Field>
          <Field label={t('field.emergency_source_url')}><input {...bind('emergency_source_url')} type="url" /></Field>
        </>} />
    </>
  );
}

export function CategoriesPage() {
  const { t } = useI18n();
  return <Crud title="admin.categories" endpoint="categories"
    blank={{ slug: '', sort_order: 0, status: 'active', translations: {} }}
    spec={[['name', false]]}
    toBody={(f) => ({ slug: f.slug, sort_order: Number(f.sort_order), status: f.status })}
    columns={[
      { title: t('field.name'), render: (c) => c.name },
      { title: t('field.slug'), render: (c) => c.slug },
      { title: t('field.status'), render: (c) => <Pill value={c.status} /> },
    ]}
    fields={(bind) => <>
      <Field label={t('field.slug')}><input {...bind('slug')} /></Field>
      <Field label={t('field.sort_order')}><input {...bind('sort_order')} type="number" min="0" /></Field>
      <Field label={t('field.status')}><select {...bind('status')}><StatusOptions values={['active', 'inactive']} /></select></Field>
    </>} />;
}

export function ResourcesPage() {
  const { t, lang } = useI18n();
  const cats = useFetch(`/categories?scope=admin&lang=${lang}`);
  const countries = useFetch(`/countries?scope=admin&lang=${lang}`);
  return <Crud title="admin.resources" endpoint="resources"
    blank={{ category_id: '', country_id: '', source_url: '', internal_notes: '', translations: {} }}
    spec={[['title', false], ['body', true]]}
    toBody={(f) => ({ category_id: Number(f.category_id) || null, country_id: Number(f.country_id) || null, source_url: f.source_url, internal_notes: f.internal_notes })}
    extra={(item, reload) => <ReviewPanel key={item.id} type="resource" item={item} onChange={reload} />}
    columns={[
      { title: t('field.title'), render: (r) => r.title },
      { title: t('field.category_id'), render: (r) => nameOf(cats.data, r.category_id) },
      { title: t('field.status'), render: (r) => <><Pill value={r.status} /> <Pill value={r.is_published ? 'published' : 'unpublished'} /></> },
    ]}
    fields={(bind) => <>
      <Field label={t('field.category_id')}><select {...bind('category_id')}><Options rows={cats.data} /></select></Field>
      <Field label={t('field.country_id')}><select {...bind('country_id')}><Options rows={countries.data} empty={t('adm.anyCountry')} /></select></Field>
      <Field label={t('field.source_url')}><input {...bind('source_url')} type="url" /></Field>
      <Field label={t('field.internal_notes')}><input {...bind('internal_notes')} /></Field>
    </>} />;
}
