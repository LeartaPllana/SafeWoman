import { useEffect, useRef, useState } from 'react';
import { RotateCcw, Send, ShieldAlert } from 'lucide-react';
import { usePrivate } from '../PrivateContext.jsx';
import { Screen } from '../ui.jsx';
import { APP_LANGUAGES, useI18n } from '../../i18n/index.jsx';
import { useFetch } from '../../lib/useFetch.js';
import { api } from '../../lib/api.js';
import { load, save } from '../../lib/storage.js';
import { activityConsent, recordActivity } from '../../lib/activity.js';

export default function SafetyAssistant() {
  const { startFakeCall } = usePrivate();
  const { t, lang, locale: answerLang, setLang } = useI18n();
  const countries = useFetch(`/countries?lang=${lang}`);
  const provider = useFetch('/ai/config');
  const [providerConsent, setProviderConsent] = useState(false);
  const [countryId, setCountryId] = useState(() => String(load('country', '')));
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reportedReplies, setReportedReplies] = useState([]);
  const [reporting, setReporting] = useState(false);
  const [reportError, setReportError] = useState('');
  const [submittedReportId, setSubmittedReportId] = useState(null);
  const [privateReplies, setPrivateReplies] = useState({});
  const selectedCountry = countries.data?.find((country) => String(country.id) === countryId);
  const sessionRecorded = useRef(false);
  const reportLock = useRef(false);
  const bottom = useRef(null);

  // The assistant must never keep text from the previous locale. This also
  // covers changing the language from the main menu while this screen is open.
  useEffect(() => {
    setMessages([]);
    setDraft('');
    setError('');
    setReportedReplies([]);
    setReportError('');
    setSubmittedReportId(null);
    setPrivateReplies({});
    setProviderConsent(false);
    sessionRecorded.current = false;
  }, [answerLang]);

  useEffect(() => {
    if (countryId || !countries.data?.length) return;
    const kosovo = countries.data.find((country) => country.code === 'XK');
    const selected = kosovo || countries.data[0];
    if (selected) {
      setCountryId(String(selected.id));
      save('country', String(selected.id));
    }
  }, [countryId, countries.data]);

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages, busy]);

  function newConversation() {
    setMessages([]);
    setDraft('');
    setError('');
    sessionRecorded.current = false;
    setReportedReplies([]);
    setReportError('');
    setSubmittedReportId(null);
    setPrivateReplies({});
    setProviderConsent(false);
  }

  function changeAssistantLanguage(code) {
    if (code === answerLang) return;
    setLang(code);
  }

  async function startReport(assistantIndex) {
    const reply = messages[assistantIndex];
    const situation = messages[assistantIndex - 1];
    if (busy || reportLock.current || reportedReplies.includes(reply) || situation?.role !== 'user') return;
    reportLock.current = true;
    setReporting(true);
    setReportError('');
    setSubmittedReportId(null);
    try {
      const result = await api('/ai/reports', {
        method: 'POST',
        body: provider.data?.demo ? { consent: true, demo: true, reporter_type: 'anonymous' } : {
          consent: true, lang: answerLang, messages: [situation], country_id: null, reporter_type: 'anonymous',
          provider_consent: provider.data?.cloud === true && providerConsent,
        },
      });
      setSubmittedReportId(result.data.id);
      setReportedReplies((current) => [...current, reply]);
    } catch (e) {
      setReportError(t(e.code === 'ai_consent_required' ? 'ai.consentRequired' : 'ai.reportError'));
    } finally {
      reportLock.current = false;
      setReporting(false);
    }
  }

  function recordSession() {
    if (countryId && !sessionRecorded.current && activityConsent()) {
      sessionRecorded.current = true;
      recordActivity('ai_safety_session_started', countryId);
    }
  }

  async function sendMessage(value = draft) {
    const content = value.trim();
    if (!content || busy) return;
    const immediate = content === t('ai.quick.followed');
    if (!immediate && provider.data?.cloud && !providerConsent) { setError(t('ai.consentRequired')); return; }
    if (!immediate && !countryId) { setError(t('ai.selectCountry')); return; }
    const next = [...messages, { role: 'user', content }];
    setDraft('');
    setError('');
    if (provider.data?.demo) {
      setMessages([...next, { role: 'assistant', content: t('demo.assistantReply') }].slice(-30));
      recordSession();
      return;
    }
    if (immediate) {
      setMessages([...next, { role: 'assistant', content: t('ai.fastSteps') }].slice(-30));
      recordSession();
      return;
    }
    setMessages(next);
    setBusy(true);
    try {
      const result = await api('/ai/chat', {
        method: 'POST',
        body: {
          country_id: Number(countryId), lang: answerLang, messages: next.slice(-12),
          provider_consent: provider.data?.cloud === true && providerConsent,
        },
      });
      setMessages((current) => [...current, { role: 'assistant', content: result.data.text }].slice(-30));
      recordSession();
    } catch (e) {
      const key = e.code === 'ai_consent_required' ? 'ai.consentRequired' : e.code === 'rate_limited' ? 'error.rate_limited' : 'ai.error';
      setMessages(messages);
      setDraft(content);
      setError(t(key));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen key={answerLang} title={t('ai.title')}>
      <div className="assistant-wrap" lang={answerLang === 'sr' ? 'sr-Latn' : answerLang}>
        <div className="assistant-toolbar">
          <button type="button" className="btn btn-primary" onClick={() => startFakeCall(0, { active: true })}><ShieldAlert size={17} aria-hidden="true" /> {t('ai.openSOS')}</button>
          {messages.length > 0 && <button type="button" className="icon-btn" onClick={newConversation} disabled={busy || reporting}
            aria-label={t('ai.new')} title={t('ai.new')}><RotateCcw size={17} aria-hidden="true" /></button>}
        </div>
        <div className="assistant-languages" role="group" aria-label={t('nav.language')}>
          {APP_LANGUAGES.map(([code, name]) => (
            <button key={code} type="button" className="chip" lang={code === 'sr' ? 'sr-Latn' : code}
              aria-pressed={answerLang === code} onClick={() => changeAssistantLanguage(code)}>{name}</button>
          ))}
        </div>
        <section className="assistant-chat" aria-label={t('ai.title')}>
          {provider.data?.demo && <p className="notice">{t('demo.assistantNotice')}</p>}
          {provider.data?.cloud && (
            <label className="check">
              <input type="checkbox" checked={providerConsent} disabled={busy} onChange={(e) => setProviderConsent(e.target.checked)} />
              {t('ai.consent')} (Groq)
            </label>
          )}
          {messages.length === 0 ? (
            <div className="assistant-welcome">
              <div className="assistant-suggestions" aria-label={t('ai.quickTitle')}>
                <button type="button" className="chip" disabled={busy} onClick={() => sendMessage(t('ai.quick.followed'))}>{t('ai.pick.followed')}</button>
                <button type="button" className="chip" disabled={busy} onClick={() => sendMessage(t('ai.quick.unsafe'))}>{t('ai.pick.unsafe')}</button>
                <button type="button" className="chip" disabled={busy} onClick={() => sendMessage(t('ai.quick.threat'))}>{t('ai.pick.threat')}</button>
              </div>
            </div>
          ) : (
            <div className="assistant-messages" aria-live="polite">
              {messages.map((message, index) => (
                <article key={`${index}-${message.role}`} className={`assistant-message ${message.role}`}>
                  <small>{t(message.role === 'user' ? 'ai.you' : 'ai.name')}</small>
                  <p>{message.content}</p>
                  {message.role === 'assistant' && (privateReplies[index]
                    ? <p className="note" role="status">{t('ai.keptPrivate')}</p>
                    : <div className="assistant-report-actions">
                      <button type="button" className="btn small" disabled={reporting || busy || reportedReplies.includes(message) || messages[index - 1]?.role !== 'user'} onClick={() => startReport(index)}>{t('ai.reportThis')}</button>
                      <button type="button" className="btn small" disabled={reporting || busy} onClick={() => setPrivateReplies((current) => ({ ...current, [index]: true }))}>{t('ai.keepPrivate')}</button>
                    </div>)}
                </article>
              ))}
              {busy && <p className="assistant-loading" role="status">{t('ai.loading')}</p>}
              <div ref={bottom} />
            </div>
          )}
          {error && <p className="assistant-error" role="alert">{error}</p>}
          {reporting && <p className="assistant-loading" role="status">{t('ai.summaryWorking')}</p>}
          {submittedReportId && <p className="success" role="status">{t('ai.reportSuccess')} #{submittedReportId}</p>}
          {reportError && <p className="assistant-error" role="alert">{reportError}</p>}
          <form className="assistant-form" onSubmit={(e) => { e.preventDefault(); sendMessage(); }}>
            <textarea value={draft} maxLength={1600} rows={1} enterKeyHint="send" onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  e.currentTarget.form.requestSubmit();
                }
              }} aria-label={t('ai.input')} placeholder={t('ai.input')} readOnly={busy} />
            <button type="submit" className="btn btn-primary" disabled={busy || !draft.trim()} aria-label={t('ai.send')} title={t('ai.send')}>
              <Send size={18} aria-hidden="true" />
            </button>
          </form>
        </section>
        <p className="note assistant-limit">{t('ai.shortDisclaimer')}</p>
        <details className="assistant-country-settings">
          <summary>{t('ai.chatSettings')}{selectedCountry && ` · ${selectedCountry.name}`}</summary>
          <label className="field">{t('ai.country')}
            <select value={countryId} onChange={(e) => { setCountryId(e.target.value); save('country', e.target.value); }} disabled={busy}>
              <option value="">{t('ai.selectCountry')}</option>
              {(countries.data || []).map((country) => <option key={country.id} value={country.id}>{country.name}</option>)}
            </select>
          </label>
          {provider.data?.cloud === false && <p className="note">{t('ai.providerPrivacy')}</p>}
        </details>
      </div>
    </Screen>
  );
}
