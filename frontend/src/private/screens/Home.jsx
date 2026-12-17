import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, Siren, PhoneIncoming, Languages, UsersRound, MapPin, PhoneCall } from 'lucide-react';
import { Screen, ActionButton } from '../ui.jsx';
import { usePrivate } from '../PrivateContext.jsx';
import { APP_LANGUAGES, useI18n } from '../../i18n/index.jsx';
import { EraseLocalData } from './Info.jsx';

export default function Home() {
  const { t, locale, setLang } = useI18n();
  const navigate = useNavigate();
  const { startFakeCall, quickExit } = usePrivate();
  const [languageMenuOpen, setLanguageMenuOpen] = useState(false);
  const languageName = APP_LANGUAGES.find(([code]) => code === locale)?.[1] ?? locale;
  return (
    <Screen title={t('home.title')} back={null} tone="home-screen">
      <div className="page-language-control home-top-actions">
        <button type="button" className="btn page-language-button" aria-expanded={languageMenuOpen} aria-haspopup="true" onClick={() => setLanguageMenuOpen((open) => !open)}>
          <Languages size={18} aria-hidden="true" /> {t('nav.language')} · {languageName}
        </button>
        {languageMenuOpen && <div className="page-language-menu" role="group" aria-label={t('lang.title')}>
          {APP_LANGUAGES.map(([code, name]) => <button key={code} type="button" className="chip" aria-pressed={locale === code} onClick={() => { setLang(code); setLanguageMenuOpen(false); }}>{name}</button>)}
        </div>}
        <EraseLocalData onErased={quickExit} />
      </div>
      <div className="stack">
        <ActionButton variant="card-action danger" icon={Siren} label={t('home.sos')} text={t('fake.explain')} onClick={() => startFakeCall(0, { active: true })} />
        <ActionButton variant="card-action" icon={PhoneCall} label={t('nav.helplines')} text={t('helplines.intro')} onClick={() => navigate('/helplines')} />
        <ActionButton variant="card-action" icon={Bot} label={t('home.assistant')} text={t('home.assistantText')} onClick={() => navigate('/assistant')} />
        <ActionButton variant="card-action" icon={PhoneIncoming} label={t('home.fake')} text={t('home.fakeText')} onClick={() => startFakeCall(0)} />
        <ActionButton variant="card-action" icon={UsersRound} label={t('home.community')} text={t('home.communityText')} onClick={() => navigate('/community')} />
        <ActionButton variant="card-action" icon={MapPin} label={t('loc.share')} text={t('loc.dashboardNotice')}
          onClick={() => navigate('/location', { state: { shareFromHome: true } })} />
      </div>
    </Screen>
  );
}
