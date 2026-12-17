import { useState } from 'react';
import { Screen } from '../ui.jsx';
import { usePrivate, DEFAULT_FAKE } from '../PrivateContext.jsx';
import { useI18n, APP_LANGUAGES } from '../../i18n/index.jsx';
import { eraseAll, load, save } from '../../lib/storage.js';
import { loadAccess, saveAccess, TRIGGER_KEYS, MIN_DURATION, MAX_DURATION } from '../../calculator/accessConfig.js';

export function Safety() {
  const { t } = useI18n();
  return (
    <Screen title={t('safety.title')}>
      <ol className="safety-list">{[1, 2, 3, 4, 5, 6].map((n) => <li key={n}>{t(`safety.${n}`)}</li>)}</ol>
      <p className="note">{t('safety.note')}</p>
    </Screen>
  );
}

export function Language() {
  const { t, locale, setLang } = useI18n();
  return (
    <Screen title={t('lang.title')}>
      <div className="stack">
        {APP_LANGUAGES.map(([code, name]) => (
          <button key={code} type="button" className="chip wide" aria-pressed={locale === code} onClick={() => setLang(code)}>{name}</button>
        ))}
      </div>
    </Screen>
  );
}

export function Privacy() {
  const { t } = useI18n();
  const [activityAllowed, setActivityAllowed] = useState(() => load('activityConsent', false) === true);
  const [sosReportAllowed, setSosReportAllowed] = useState(() => load('sosReportConsent', false) === true);
  return (
    <Screen title={t('privacy.title')}>
      {[1, 2, 3, 4, 5].map((n) => <p className="card" key={n}>{t(`privacy.${n}`)}</p>)}
      <section className="card activity-consent">
        <label className="check"><input type="checkbox" checked={activityAllowed} onChange={(e) => {
          const next = e.target.checked;
          setActivityAllowed(next);
          save('activityConsent', next);
        }} /> {t('privacy.activityConsent')}</label>
        <p className="note">{t('privacy.activityDetails')}</p>
      </section>
      <section className="card activity-consent">
        <label className="check"><input type="checkbox" checked={sosReportAllowed} onChange={(e) => {
          const next = e.target.checked;
          setSosReportAllowed(next);
          save('sosReportConsent', next);
        }} /> {t('sos.reportConsent')}</label>
        <p className="note">{t('sos.reportConsentDetails')}</p>
      </section>
      <EraseLocalData />
    </Screen>
  );
}

export function EraseLocalData({ onErased } = {}) {
  const { t } = useI18n();
  const { updateContacts, setFakePrefs } = usePrivate();
  const [step, setStep] = useState('idle');
  function erase() {
    updateContacts([]);
    setFakePrefs(DEFAULT_FAKE);
    const erased = eraseAll();
    if (erased && onErased) onErased();
    else setStep(erased ? 'done' : 'failed');
  }
  return <><button type="button" className="btn" onClick={() => setStep('confirm')}>{t('privacy.erase')}</button>{step === 'confirm' && <div className="card erase-confirmation" role="dialog" aria-describedby="erase-local-data-confirm"><p id="erase-local-data-confirm">{t('privacy.eraseConfirm')}</p><div className="row"><button type="button" className="btn btn-danger" onClick={erase}>{t('common.delete')}</button><button type="button" className="btn" onClick={() => setStep('idle')}>{t('common.cancel')}</button></div></div>}{step === 'done' && <p className="note" role="status">{t('privacy.erased')}</p>}{step === 'failed' && <p className="note" role="alert">{t('common.saveFailed')}</p>}</>;
}

export function AccessSettings() {
  const { t } = useI18n();
  const [config, setConfig] = useState(loadAccess);
  const [feedback, setFeedback] = useState(null);
  const toggle = (key) => setConfig((c) => ({ ...c, keys: c.keys.includes(key) ? c.keys.filter((k) => k !== key) : [...c.keys, key] }));
  function submit() {
    if (!config.keys.length) return setFeedback('access.keyRequired');
    if (config.code && !/^\d{4,8}$/.test(config.code)) return setFeedback('access.codeInvalid');
    return setFeedback(saveAccess(config) ? 'common.saved' : 'common.saveFailed');
  }
  return (
    <Screen title={t('access.title')}>
      <p>{t('access.explain')}</p>
      <fieldset className="card key-grid">
        <legend>{t('access.keys')}</legend>
        {TRIGGER_KEYS.map((k) => <button key={k} type="button" className="chip" aria-pressed={config.keys.includes(k)} onClick={() => { toggle(k); setFeedback(null); }}>{k}</button>)}
      </fieldset>
      <label className="field">{t('access.duration')}: {(config.duration / 1000).toFixed(1)}
        <input type="range" min={MIN_DURATION} max={MAX_DURATION} step={100} value={config.duration} onChange={(e) => { setConfig({ ...config, duration: Number(e.target.value) }); setFeedback(null); }} />
      </label>
      <label className="field">{t('access.code')}
        <input name="access-code" inputMode="numeric" autoComplete="off" maxLength={8} value={config.code} onChange={(e) => { setConfig({ ...config, code: e.target.value.replace(/\D/g, '') }); setFeedback(null); }} />
      </label>
      <button type="button" className="btn btn-primary" onClick={submit}>{t('common.save')}</button>
      {feedback && <p className="note" role="status">{t(feedback)}</p>}
      <p className="notice">{t('access.limits')}</p>
    </Screen>
  );
}
