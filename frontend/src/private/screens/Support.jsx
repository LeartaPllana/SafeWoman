import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BadgeCheck } from 'lucide-react';
import { Screen, Status } from '../ui.jsx';
import { CallLink } from '../components.jsx';
import { useFetch } from '../../lib/useFetch.js';
import { useI18n, formatDate } from '../../i18n/index.jsx';

// Filters survive navigation to a detail page; held in memory only.
const memory = { q: '', country: '', category: '', tab: 'organizations' };

const Verified = ({ date }) => {
  const { t } = useI18n();
  return <p className="badge"><BadgeCheck size={16} aria-hidden="true" /> {t('org.verified')} · {t('org.lastReview')}: {formatDate(date) || t('common.unavailable')}</p>;
};

export function SupportList() {
  const { t, lang } = useI18n();
  const [filters, setFilters] = useState({ ...memory });
  const [query, setQuery] = useState(memory.q);
  const set = (patch) => setFilters((f) => Object.assign(memory, f, patch) && { ...memory });
  useEffect(() => {
    const id = setTimeout(() => set({ q: query }), 300);
    return () => clearTimeout(id);
  }, [query]); // eslint-disable-line react-hooks/exhaustive-deps

  const countries = useFetch(`/countries?lang=${lang}`);
  const categories = useFetch(`/categories?lang=${lang}`);
  const isOrgs = filters.tab === 'organizations';
  const params = new URLSearchParams({ lang });
  if (filters.country) params.set('country', filters.country);
  if (filters.category) params.set('category', filters.category);
  if (isOrgs && filters.q.trim()) params.set('q', filters.q.trim());
  const list = useFetch(`/${isOrgs ? 'organizations' : 'resources'}?${params}`);
  const catName = (id) => categories.data?.find((c) => c.id === id)?.name;

  return (
    <Screen title={t('support.title')}>
      <p className="notice">{t('support.safeAccess')}</p>
      <div className="tabs" role="tablist">
        {['organizations', 'resources'].map((tab) => (
          <button key={tab} type="button" role="tab" aria-selected={filters.tab === tab} onClick={() => set({ tab })}>{t(`support.${tab}`)}</button>
        ))}
      </div>
      <div className="filters">
        {isOrgs && (
          <label className="field">{t('common.search')}
            <input type="search" value={query} maxLength={100} autoComplete="off" placeholder={t('support.searchPlaceholder')} onChange={(e) => setQuery(e.target.value)} />
          </label>
        )}
        <label className="field">{t('support.country')}
          <select name="country" value={filters.country} onChange={(e) => set({ country: e.target.value })}>
            <option value="">{t('common.all')}</option>
            {countries.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label className="field">{t('support.category')}
          <select name="category" value={filters.category} onChange={(e) => set({ category: e.target.value })}>
            <option value="">{t('common.all')}</option>
            {categories.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
      </div>
      <Status {...list} />
      {list.data?.length === 0 && <p className="empty">{t('support.empty')}</p>}
      <ul className="stack plain">
        {list.data?.map((item) => (isOrgs ? (
          <li key={item.id}>
            <Link className="card org-card" to={`/support/${item.id}`}>
              <h2>{item.name}</h2>
              <p className="tags">{item.category_ids.map((id) => catName(id) && <span key={id}>{catName(id)}</span>)}</p>
              {item.description && <p className="clamp">{item.description}</p>}
              <Verified date={item.last_reviewed_at} />
            </Link>
          </li>
        ) : (
          <li className="card" key={item.id}>
            <h2>{item.title}</h2>
            <p className="pre">{item.body}</p>
            {item.content_lang !== lang && <p className="note">{t('org.otherLang')}</p>}
            {item.source_url && <a className="text-link" href={item.source_url} target="_blank" rel="noopener noreferrer">{t('org.website')}</a>}
            <Verified date={item.verified_at} />
          </li>
        )))}
      </ul>
    </Screen>
  );
}

export function OrganizationDetail() {
  const { id } = useParams();
  const { t, lang } = useI18n();
  const { data: org, ...status } = useFetch(`/organizations/${encodeURIComponent(id)}?lang=${lang}`);
  const none = <span className="muted">{t('common.unavailable')}</span>;
  const row = (key, value) => <div className="info"><dt>{t(key)}</dt><dd>{value || none}</dd></div>;
  const langNames = { sq: 'Shqip', mk: 'Македонски', bcms: 'BCMS', en: 'English', tr: 'Türkçe', rom: 'Romani' };

  return (
    <Screen back="/support">
      <Status {...status} />
      {org && (
        <>
          <h1>{org.name}</h1>
          <Verified date={org.last_reviewed_at} />
          {org.content_lang && org.content_lang !== lang && <p className="note">{t('org.otherLang')}</p>}
          {org.description && <p>{org.description}</p>}
          {org.phone && <CallLink phone={org.phone} label={`${t('common.call')}: ${org.name}`} />}
          <dl className="card">
            {row('org.phone', org.phone)}
            {row('org.email', org.email && <a href={`mailto:${org.email}`}>{org.email}</a>)}
            {row('org.website', org.website && <a href={org.website} target="_blank" rel="noopener noreferrer">{org.website}</a>)}
            {row('org.address', org.address)}
            {row('org.hours', org.opening_hours)}
            {row('org.languages', org.language_codes.map((c) => langNames[c] || c).join(', '))}
            {row('org.access', org.access_instructions && <span className="pre">{org.access_instructions}</span>)}
          </dl>
          {org.website && <p className="note">{t('org.webWarning')}</p>}
          <h2>{t('org.services')}</h2>
          {org.services.length === 0 && <p className="empty">{t('common.unavailable')}</p>}
          <ul className="stack plain">
            {org.services.map((s) => <li className="card" key={s.id}><strong>{s.name}</strong>{s.description && <p>{s.description}</p>}</li>)}
          </ul>
        </>
      )}
    </Screen>
  );
}
