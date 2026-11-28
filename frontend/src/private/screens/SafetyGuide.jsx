import { useEffect, useState } from 'react';
import { BadgeCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Screen } from '../ui.jsx';
import { CallLink } from '../components.jsx';
import { useI18n, formatDate } from '../../i18n/index.jsx';
import { api } from '../../lib/api.js';
import { load, save } from '../../lib/storage.js';
import { recordActivity } from '../../lib/activity.js';
import { useFetch } from '../../lib/useFetch.js';

const GUIDES = [
  { id: 'domestic', title: 'guide.category.domestic', immediate: 'guide.domestic.immediate', leave: 'guide.domestic.leave', avoid: 'guide.domestic.avoid', help: 'guide.domestic.help', slugs: ['domestic-violence', 'shelters', 'legal', 'psychological', 'womens-rights'] },
  { id: 'physical', title: 'guide.category.physical', immediate: 'guide.physical.immediate', leave: 'guide.physical.leave', avoid: 'guide.physical.avoid', help: 'guide.physical.help', slugs: ['emergency', 'psychological', 'legal'] },
  { id: 'sexual', title: 'guide.category.sexual', immediate: 'guide.sexual.immediate', leave: 'guide.sexual.leave', avoid: 'guide.sexual.avoid', help: 'guide.sexual.help', slugs: ['harassment', 'legal', 'psychological', 'womens-rights'] },
  { id: 'stalking', title: 'guide.category.stalking', immediate: 'guide.stalking.immediate', leave: 'guide.stalking.leave', avoid: 'guide.stalking.avoid', help: 'guide.stalking.help', slugs: ['domestic-violence', 'general-safety', 'legal', 'emergency'] },
  { id: 'online', title: 'guide.category.online', immediate: 'guide.online.immediate', leave: 'guide.online.leave', avoid: 'guide.online.avoid', help: 'guide.online.help', slugs: ['womens-rights', 'general-safety', 'legal'] },
  { id: 'threats', title: 'guide.category.threats', immediate: 'guide.threats.immediate', leave: 'guide.threats.leave', avoid: 'guide.threats.avoid', help: 'guide.threats.help', slugs: ['emergency', 'domestic-violence', 'general-safety'] },
  { id: 'public', title: 'guide.category.public', immediate: 'guide.public.immediate', leave: 'guide.public.leave', avoid: 'guide.public.avoid', help: 'guide.public.help', slugs: ['emergency', 'general-safety'] },
  { id: 'emergency', title: 'guide.category.emergency', immediate: 'guide.emergency.immediate', leave: 'guide.emergency.leave', avoid: 'guide.emergency.avoid', help: 'guide.emergency.help', slugs: ['emergency'] },
];

const SECTIONS = [
  ['immediate', 'guide.immediate'],
  ['leave', 'guide.leave'],
  ['avoid', 'guide.avoid'],
  ['help', 'guide.help'],
];

export default function SafetyGuide() {
  const { t, lang } = useI18n();
  const [selectedId, setSelectedId] = useState('');
  const [countryId, setCountryId] = useState(() => String(load('country', '')));
  const [contacts, setContacts] = useState({ loading: false, error: false, items: [] });
  const { data: countries } = useFetch(`/countries?lang=${lang}`);
  const { data: categories } = useFetch(`/categories?lang=${lang}`);
  const selected = GUIDES.find((g) => g.id === selectedId);

  useEffect(() => {
    if (!selected || !categories) {
      setContacts({ loading: false, error: false, items: [] });
      return undefined;
    }
    let active = true;
    const categoryIds = categories.filter((c) => selected.slugs.includes(c.slug)).map((c) => c.id);
    if (!categoryIds.length) {
      setContacts({ loading: false, error: false, items: [] });
      return undefined;
    }
    setContacts({ loading: true, error: false, items: [] });
    const params = (id) => {
      const p = new URLSearchParams({ category: String(id), lang });
      if (countryId) p.set('country', countryId);
      return `/organizations?${p}`;
    };
    Promise.all(categoryIds.map((id) => api(params(id))))
      .then((responses) => {
        if (!active) return;
        const unique = new Map(responses.flatMap((r) => r.data).map((org) => [org.id, org]));
        setContacts({ loading: false, error: false, items: [...unique.values()] });
      })
      .catch(() => active && setContacts({ loading: false, error: true, items: [] }));
    return () => { active = false; };
  }, [selected, categories, countryId, lang]);

  function choose(id) {
    setSelectedId(id);
    recordActivity('guide_category_opened');
  }

  return (
    <Screen title={t('guide.title')}>
      <p className="notice">{t('guide.intro')}</p>
      <div className="guide-categories" aria-label={t('guide.title')}>
        {GUIDES.map((guide) => (
          <button key={guide.id} type="button" className="chip" aria-pressed={selectedId === guide.id}
            onClick={() => choose(guide.id)}>{t(guide.title)}</button>
        ))}
      </div>
      {selected && (
        <article className="guide-detail" aria-live="polite">
          <h2>{t(selected.title)}</h2>
          {SECTIONS.map(([part, label]) => (
            <section className="card guide-step" key={part}>
              <h3>{t(label)}</h3>
              <p>{t(selected[part])}</p>
            </section>
          ))}
          <section className="guide-contacts">
            <h3>{t('guide.contacts')}</h3>
            <label className="field">{t('guide.country')}
              <select value={countryId} onChange={(e) => { setCountryId(e.target.value); save('country', e.target.value); }}>
                <option value="">{t('common.all')}</option>
                {countries?.map((country) => <option key={country.id} value={country.id}>{country.name}</option>)}
              </select>
            </label>
            {contacts.loading && <p role="status">{t('common.loading')}</p>}
            {contacts.error && <p className="state-error" role="alert">{t('error.network')}</p>}
            {!contacts.loading && !contacts.error && contacts.items.length === 0 && <p className="empty">{t('guide.noContacts')}</p>}
            <ul className="stack plain">
              {contacts.items.map((org) => (
                <li className="card guide-org" key={org.id}>
                  <h4>{org.name}</h4>
                  <p className="badge"><BadgeCheck size={16} aria-hidden="true" /> {t('org.verified')} · {org.country_code} · {t('org.lastReview')}: {formatDate(org.last_reviewed_at) || t('common.unavailable')}</p>
                  {org.description && <p>{org.description}</p>}
                  {org.phone && <CallLink phone={org.phone} label={`${t('common.call')}: ${org.name}`} />}
                  {org.email && <p><a href={`mailto:${org.email}`}>{org.email}</a></p>}
                  {org.website && <p><a href={org.website} target="_blank" rel="noopener noreferrer">{org.website}</a></p>}
                  {org.address && <p>{org.address}</p>}
                  {org.opening_hours && <p>{org.opening_hours}</p>}
                </li>
              ))}
            </ul>
            <Link className="text-link" to="/support">{t('guide.directory')}</Link>
          </section>
        </article>
      )}
      <p className="notice">{t('guide.note')}</p>
      <section className="guide-references" aria-label={t('guide.reference')}>
        <h2>{t('guide.reference')}</h2>
        <ul>
          <li><a href="https://platform.who.int/docs/default-source/mca-documents/policy-documents/operational-guidance/NAM-GBV-19-01-OPERATIONAL-GUIDANCE-2018-eng-Clinical-handbook-for-intimate-partner-violence.pdf" target="_blank" rel="noopener noreferrer">WHO: planning for safety</a></li>
          <li><a href="https://www.esafety.gov.au/key-topics/domestic-family-violence/online-safety-checklist" target="_blank" rel="noopener noreferrer">eSafety Commissioner: online safety</a></li>
          <li><a href="https://www.stalkingawareness.org/risk-and-safety/" target="_blank" rel="noopener noreferrer">SPARC: stalking safety planning</a></li>
          <li><a href="https://rainn.org/help-and-healing/if-youve-been-assaulted/getting-medical-help-after-sexual-assault/" target="_blank" rel="noopener noreferrer">RAINN: medical care after sexual assault</a></li>
        </ul>
      </section>
      <Link className="text-link" to="/safety/quick">{t('nav.safety')}</Link>
    </Screen>
  );
}
