import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, Siren, PhoneIncoming, Languages } from 'lucide-react';
import { Screen, ActionButton } from '../ui.jsx';
import { usePrivate } from '../PrivateContext.jsx';
import { LANGUAGES, useI18n } from '../../i18n/index.jsx';
import { useFetch } from '../../lib/useFetch.js';
import { api } from '../../lib/api.js';
import { load, save } from '../../lib/storage.js';
import { telHref } from '../../lib/phone.js';
import { recordActivity } from '../../lib/activity.js';

function SOSAction() {
  const { t, lang } = useI18n();
  const { data: freshCountries } = useFetch(`/countries?lang=${lang}`);
  const [cachedCountries, setCachedCountries] = useState(() => load('numbers', null)?.list || []);
  const [countryId, setCountryId] = useState(() => String(load('country', '')));
  const countries = freshCountries || cachedCountries;
  const country = countries.find((item) => String(item.id) === countryId)
    || countries.find((item) => item.code === 'XK');
  const demoContact = country?.demo_contact_number;
  const dialNumber = demoContact || country?.emergency_number;
  const hasDialNumber = !!dialNumber;

  useEffect(() => {
    if (!freshCountries) return;
    setCachedCountries(freshCountries);
    save('numbers', { at: Date.now(), list: freshCountries });
    if (!countryId) {
      const kosovo = freshCountries.find((item) => item.code === 'XK');
      if (kosovo) { setCountryId(String(kosovo.id)); save('country', String(kosovo.id)); }
    }
  }, [freshCountries, countryId]);

  function startSOS(event) {
    if (!hasDialNumber) { event.preventDefault(); return; }
    recordActivity('sos_activation', country?.id);
    if (load('sosReportConsent', false) === true) {
      api('/emergency-cases', { method: 'POST', keepalive: true, body: { consent: true, country_id: country.id } }).catch(() => {});
    }
  }

  return (
    <section className="sos-launcher">
      <ActionButton variant="card-action danger" icon={Siren} label={t('home.sos')} text={t('sos.dialerNotice')}
        href={hasDialNumber ? telHref(dialNumber) : undefined} onClick={startSOS} />
      {!hasDialNumber && <p className="notice" role="status">{t('sos.noVerified')}</p>}
    </section>
  );
}

export default function Home() {
  const { t, lang, setLang } = useI18n();
  const navigate = useNavigate();
  const { startFakeCall } = usePrivate();
  const [languageMenuOpen, setLanguageMenuOpen] = useState(false);
  return (
    <Screen title={t('home.title')} back={null}>
      <div className="page-language-control">
        <button type="button" className="btn page-language-button" aria-expanded={languageMenuOpen} aria-haspopup="true" onClick={() => setLanguageMenuOpen((open) => !open)}>
          <Languages size={18} aria-hidden="true" /> {t('nav.language')} · {lang.toUpperCase()}
        </button>
        {languageMenuOpen && <div className="page-language-menu" role="group" aria-label={t('lang.title')}>
          {LANGUAGES.map(([code, name]) => <button key={code} type="button" className="chip" aria-pressed={lang === code} onClick={() => { setLang(code); setLanguageMenuOpen(false); }}>{name}</button>)}
        </div>}
      </div>
      <div className="stack">
        <SOSAction />
        <ActionButton variant="card-action" icon={Bot} label={t('home.assistant')} text={t('home.assistantText')} onClick={() => navigate('/assistant')} />
        <ActionButton variant="card-action" icon={PhoneIncoming} label={t('home.fake')} text={t('home.fakeText')} onClick={() => startFakeCall(0)} />
      </div>
    </Screen>
  );
}
