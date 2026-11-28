import { useEffect, useRef, useState } from 'react';
import { Bot, RotateCcw, Send } from 'lucide-react';
import { Screen } from '../ui.jsx';
import { LANGUAGES, useI18n } from '../../i18n/index.jsx';
import { useFetch } from '../../lib/useFetch.js';
import { api } from '../../lib/api.js';
import { load, save } from '../../lib/storage.js';
import { activityConsent, recordActivity } from '../../lib/activity.js';

export default function SafetyAssistant() {
  const { t, lang } = useI18n();
  const countries = useFetch(`/countries?lang=${lang}`);
  const [countryId, setCountryId] = useState(() => String(load('country', '')));
  const [assistantLang, setAssistantLang] = useState(lang);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reportDraft, setReportDraft] = useState(null);
  const [reporting, setReporting] = useState(false);
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportError, setReportError] = useState('');
  const [reportConsent, setReportConsent] = useState(false);
  const [reporterType, setReporterType] = useState('anonymous');
  const [reportContact, setReportContact] = useState({ name: '', email: '', phone: '' });
  const [includeCountry, setIncludeCountry] = useState(false);
  const [submittedReportId, setSubmittedReportId] = useState(null);
  const [privateReplies, setPrivateReplies] = useState({});
  const hasReportContact = Object.values(reportContact).some((value) => value.trim());
  const reportMessages = useRef([]);
  const sessionRecorded = useRef(false);
  const bottom = useRef(null);

  useEffect(() => {
    if (countryId || !countries.data?.length) return;
    const kosovo = countries.data.find((country) => country.code === 'XK');
    const selected = kosovo || countries.data[0];
    if (selected) {
      setCountryId(String(selected.id));
      save('country', String(selected.id));
    }
  }, [countryId, countries.data]);

  useEffect(() => { setAssistantLang(lang); }, [lang]);

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages, busy]);

  function newConversation() {
    setMessages([]);
    setDraft('');
    setError('');
    sessionRecorded.current = false;
    setReportDraft(null);
    setReportError('');
    setSubmittedReportId(null);
    setPrivateReplies({});
  }

  async function startReport(assistantIndex) {
    const selectedMessages = messages.slice(0, assistantIndex + 1).slice(-12);
    reportMessages.current = selectedMessages;
    setReportDraft(null);
    setReportError('');
    setReportConsent(false);
    setIncludeCountry(false);
    setReporterType('anonymous');
    setReportContact({ name: '', email: '', phone: '' });
    setReporting(true);
    try {
      const result = await api('/ai/summarize', {
        method: 'POST',
        body: { lang: assistantLang, messages: selectedMessages },
      });
      setReportDraft(result.data);
    } catch { setReportError(t('ai.summaryError')); }
    finally { setReporting(false); }
  }

  async function submitReport(e) {
    e.preventDefault();
    if (!reportConsent || !reportDraft || reportSubmitting) return;
    setReportSubmitting(true);
    setReportError('');
    try {
      const result = await api('/ai/reports', {
        method: 'POST',
        body: {
          consent: true,
          category: reportDraft.category,
          priority: reportDraft.priority,
          summary: reportDraft.summary,
          country_id: includeCountry && countryId ? Number(countryId) : null,
          reporter_type: reporterType,
          contact_name: reporterType === 'identified' ? reportContact.name : null,
          contact_email: reporterType === 'identified' ? reportContact.email : null,
          contact_phone: reporterType === 'identified' ? reportContact.phone : null,
        },
      });
      setSubmittedReportId(result.data.id);
      setReportDraft(null);
      reportMessages.current = [];
    } catch { setReportError(t('ai.reportError')); }
    finally { setReportSubmitting(false); }
  }

  async function sendMessage(value = draft) {
    const content = value.trim();
    if (!content || busy) return;
    if (!countryId) { setError(t('ai.selectCountry')); return; }
    const next = [...messages, { role: 'user', content }];
    setMessages(next);
    setDraft('');
    setError('');
    setBusy(true);
    try {
      const result = await api('/ai/chat', {
        method: 'POST',
        body: { country_id: Number(countryId), lang: assistantLang, messages: next.slice(-12) },
      });
      setMessages((current) => [...current, { role: 'assistant', content: result.data.text }].slice(-30));
      if (!sessionRecorded.current && activityConsent()) {
        sessionRecorded.current = true;
        recordActivity('ai_safety_session_started', countryId);
      }
    } catch (e) {
      const key = e.code === 'ai_not_configured' ? 'ai.notConfigured' : e.code === 'rate_limited' ? 'error.rate_limited' : 'ai.error';
      setError(t(key));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen title={t('ai.title')}>
      <div className="assistant-wrap">
        <p className="notice">{t('ai.disclaimer')}</p>
        <label className="field">{t('ai.responseLanguage')}
          <select value={assistantLang} onChange={(e) => setAssistantLang(e.target.value)}>
            {LANGUAGES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
          </select>
        </label>
        <label className="field">{t('ai.country')}
          <select value={countryId} onChange={(e) => { setCountryId(e.target.value); save('country', e.target.value); }}>
            <option value="">{t('ai.selectCountry')}</option>
            {(countries.data || []).map((country) => <option key={country.id} value={country.id}>{country.name}</option>)}
          </select>
        </label>
        <p className="note">{t('ai.providerPrivacy')}</p>
        <section className="assistant-chat" aria-label={t('ai.title')}>
          {messages.length === 0 ? (
            <div className="assistant-welcome">
              <span className="assistant-icon"><Bot aria-hidden="true" /></span>
              <p>{t('ai.welcome')}</p>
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
                      <button type="button" className="btn small" disabled={reporting || busy} onClick={() => startReport(index)}>{t('ai.reportThis')}</button>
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
            <textarea value={draft} maxLength={1600} rows={2} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); } }} placeholder={t('ai.input')} disabled={busy} />
            <button type="submit" className="btn btn-primary" disabled={busy || !draft.trim()} aria-label={t('ai.send')}><Send size={18} aria-hidden="true" /><span>{t('ai.send')}</span></button>
          </form>
        </section>
        {reportDraft && <form className="card ai-report-review" onSubmit={submitReport}>
          <h2>{t('ai.reportReviewTitle')}</h2>
          <p className="note">{t('ai.reportReviewDetails')}</p>
          <label className="field">{t('ai.reportCategory')}
            <select value={reportDraft.category} onChange={(e) => setReportDraft({ ...reportDraft, category: e.target.value })}>
              {['domestic_violence', 'physical_assault', 'sexual_harassment', 'stalking', 'online_harassment', 'threats', 'unsafe_public_situation', 'emergency_situation', 'other'].map((category) => <option key={category} value={category}>{t(`guide.category.${category === 'domestic_violence' ? 'domestic' : category === 'physical_assault' ? 'physical' : category === 'sexual_harassment' ? 'sexual' : category === 'online_harassment' ? 'online' : category === 'unsafe_public_situation' ? 'public' : category === 'emergency_situation' ? 'emergency' : category}`)}</option>)}
            </select>
          </label>
          <label className="field">{t('ai.reportPriority')}
            <select value={reportDraft.priority} onChange={(e) => setReportDraft({ ...reportDraft, priority: e.target.value })}>
              {['urgent', 'high', 'normal'].map((priority) => <option key={priority} value={priority}>{t(`cases.priority.${priority}`)}</option>)}
            </select>
          </label>
          <label className="field">{t('aiReports.summary')}
            <textarea value={reportDraft.summary} maxLength={1800} rows={5} required onChange={(e) => setReportDraft({ ...reportDraft, summary: e.target.value })} />
          </label>
          {countryId && <label className="check"><input type="checkbox" checked={includeCountry} onChange={(e) => setIncludeCountry(e.target.checked)} /> {t('ai.includeCountry')}</label>}
          <label className="field">{t('ai.reportType')}
            <select value={reporterType} onChange={(e) => setReporterType(e.target.value)}>
              <option value="anonymous">{t('ai.anonymous')}</option>
              <option value="identified">{t('ai.identified')}</option>
            </select>
          </label>
          {reporterType === 'identified' && <>
            <p className="note">{t('ai.identifiedContactRequired')}</p>
            <label className="field">{t('ai.contactName')}<input maxLength={120} autoComplete="name" value={reportContact.name} onChange={(e) => setReportContact({ ...reportContact, name: e.target.value })} /></label>
            <label className="field">{t('ai.contactEmail')}<input type="email" maxLength={190} autoComplete="email" value={reportContact.email} onChange={(e) => setReportContact({ ...reportContact, email: e.target.value })} /></label>
            <label className="field">{t('ai.contactPhone')}<input type="tel" maxLength={40} autoComplete="tel" value={reportContact.phone} onChange={(e) => setReportContact({ ...reportContact, phone: e.target.value })} /></label>
          </>}
          <label className="check"><input type="checkbox" checked={reportConsent} onChange={(e) => setReportConsent(e.target.checked)} /> {t('ai.reportConsent')}</label>
          <div className="row">
            <button type="submit" className="btn btn-primary" disabled={!reportConsent || reportSubmitting || !reportDraft.summary.trim() || (reporterType === 'identified' && !hasReportContact)}>{t('ai.submitReport')}</button>
            <button type="button" className="btn" disabled={reportSubmitting} onClick={() => { setReportDraft(null); reportMessages.current = []; setReportConsent(false); }}>{t('ai.reportCancel')}</button>
          </div>
        </form>}
        <button type="button" className="btn assistant-new" onClick={newConversation}><RotateCcw size={16} aria-hidden="true" /> {t('ai.new')}</button>
      </div>
    </Screen>
  );
}
