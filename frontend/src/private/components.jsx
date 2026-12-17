import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Phone, Share2, MessageSquare, Copy, Users, Siren } from 'lucide-react';
import { usePrivate } from './PrivateContext.jsx';
import { useI18n, formatDate } from '../i18n/index.jsx';
import { telHref, smsHref, probablyPhone } from '../lib/phone.js';
import { buildMessage, mapLink, shareText, copyText } from '../lib/location.js';
import { recordActivity } from '../lib/activity.js';
import { api } from '../lib/api.js';
import { useFetch } from '../lib/useFetch.js';
import { load, save } from '../lib/storage.js';

export function CallLink({ phone, label, variant = '', onDial }) {
  const { t } = useI18n();
  const [opened, setOpened] = useState(false);
  return (
    <div className="call-link">
      <a className={`btn btn-call ${variant}`} href={telHref(phone)} onClick={() => { onDial?.(); setOpened(true); }}>
        <Phone size={20} aria-hidden="true" /> <span>{label}</span>
      </a>
      <span className="number">{phone}</span>
      {opened && <p className="note" role="status">{t('call.opened')}</p>}
    </div>
  );
}

export function ContactCalls() {
  const { contacts } = usePrivate();
  const { t } = useI18n();
  return (
    <>
      {!probablyPhone() && <p className="notice">{t('call.unsupported')}</p>}
      {contacts.length === 0 && <p className="empty">{t('contacts.empty')}</p>}
      <ul className="stack plain">
        {contacts.map((c) => (
          <li key={c.id}><CallLink phone={c.phone} label={`${t('common.call')}: ${c.name}`} /></li>
        ))}
      </ul>
      <Link className="text-link" to="/contacts"><Users size={16} aria-hidden="true" /> {t('contacts.manage')}</Link>
    </>
  );
}

export function LocationPanel({ shareOnOpen = false }) {
  const { location, locate } = usePrivate();
  const { t } = useI18n();
  const [shareState, setShareState] = useState(null);
  const [dashboardShare, setDashboardShare] = useState(null);
  const [dashboardError, setDashboardError] = useState(null);
  const { status, position } = location;
  const startedHomeShare = useRef(false);

  async function shareWithDashboard(positionToShare) {
    if (dashboardShare === 'sending' || dashboardShare === 'sent') return;
    setDashboardShare('sending');
    setDashboardError(null);
    try {
      const { position: fix, status: locationStatus } = positionToShare
        ? { position: positionToShare, status: 'ready' }
        : await locate({ quick: true });
      if (!fix) {
        setDashboardError(`loc.${locationStatus}`);
        setDashboardShare('failed');
        return;
      }
      await api('/shared-locations', { method: 'POST', keepalive: true, body: { consent: true, lat: fix.lat, lng: fix.lng } });
      setDashboardShare('sent');
    } catch (error) {
      setDashboardError(['rate_limited', 'network', 'csrf_rejected'].includes(error.code) ? `error.${error.code}` : 'loc.dashboard.failed');
      setDashboardShare('failed');
    }
  }

  async function share(fix) {
    setShareState('opening');
    void shareWithDashboard(fix);
    const link = mapLink(fix);
    const result = await shareText(link);
    if (result === 'unsupported') {
      setShareState((await copyText(link)) ? 'copied' : 'copy_failed');
    } else setShareState(result);
  }

  useEffect(() => {
    if (!shareOnOpen || startedHomeShare.current) return;
    startedHomeShare.current = true;
    void shareWithDashboard();
  }, [shareOnOpen, shareWithDashboard]);

  const dashboardStatus = dashboardShare === 'failed' ? dashboardError : `loc.dashboard.${dashboardShare || 'sending'}`;
  if (shareOnOpen) {
    return (
      <section className="card" aria-label={t('loc.title')}>
        <p role="status">{t(dashboardStatus)}</p>
        {dashboardShare === 'failed' && (
          <button type="button" className="btn btn-primary" onClick={() => shareWithDashboard()}>
            {t('common.retry')}
          </button>
        )}
      </section>
    );
  }

  return (
    <section className="card" aria-label={t('loc.title')}>
      <p role="status" className={`loc-status ${status}`} data-testid="loc-status">{t(`loc.${status}`)}</p>
      {position && (
        <>
          <p className="note">{t('loc.accuracy')}: {position.accuracy} · {t('loc.time')} {formatDate(position.at, true)}</p>
          <p className="mono">{mapLink(position)}</p>
        </>
      )}
      <p className="note">{t('loc.dashboardNotice')}</p>
      <div className="row">
        <button type="button" className="btn btn-primary" disabled={status === 'loading' || dashboardShare === 'sending' || dashboardShare === 'sent'} onClick={() => shareWithDashboard()}>
          <MapPin size={18} aria-hidden="true" /> {t('loc.dashboardShare')}
        </button>
        <button type="button" className="btn" disabled={status === 'loading' || dashboardShare === 'sending'} onClick={() => { setShareState(null); setDashboardShare(null); locate(); }}>
          <MapPin size={18} aria-hidden="true" /> {t(position ? 'loc.refresh' : 'loc.get')}
        </button>
        {position && status === 'ready' && (
          <button type="button" className="btn" disabled={shareState === 'opening' || dashboardShare === 'sending'} onClick={() => share(position)}>
            <Share2 size={18} aria-hidden="true" /> {t('loc.shareAndDashboard')}
          </button>
        )}
      </div>
      {dashboardShare && <p className="note" role="status">{t(dashboardStatus)}</p>}
      {shareState && <p className="note" role="status">{t(`msg.state.${shareState}`)}</p>}
    </section>
  );
}

export function MessagePanel() {
  const { t, lang } = useI18n();
  const { contacts, location } = usePrivate();
  const [text, setText] = useState(() => t('msg.default'));
  const [edited, setEdited] = useState(false);
  const [include, setInclude] = useState(true);
  const [recipient, setRecipient] = useState('');
  const [state, setState] = useState('prepared');
  useEffect(() => { if (!edited) setText(t('msg.default')); }, [lang]); // eslint-disable-line react-hooks/exhaustive-deps

  const message = buildMessage(text, location.position, include);
  useEffect(() => { setState('prepared'); }, [message]);
  const phone = contacts.find((c) => c.id === recipient)?.phone || '';

  return (
    <section className="card">
      <label className="field">{t('msg.label')}
        <textarea rows={4} value={text} maxLength={500} onChange={(e) => { setText(e.target.value); setEdited(true); }} />
      </label>
      {location.position && (
        <label className="check"><input type="checkbox" checked={include} onChange={(e) => setInclude(e.target.checked)} /> {t('msg.include')}</label>
      )}
      <pre className="preview" data-testid="msg-preview">{message}</pre>
      <label className="field">{t('msg.recipient')}
        <select value={recipient} onChange={(e) => setRecipient(e.target.value)}>
          <option value="">{t('msg.noRecipient')}</option>
          {contacts.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.phone})</option>)}
        </select>
      </label>
      <div className="row">
        <button type="button" className="btn btn-primary" disabled={!message} onClick={async () => { setState('opening'); setState(await shareText(message)); }}>
          <Share2 size={18} aria-hidden="true" /> {t('msg.share')}
        </button>
        <a className="btn" href={smsHref(phone, message)} onClick={() => setState('sms')}>
          <MessageSquare size={18} aria-hidden="true" /> {t('msg.sms')}
        </a>
        <button type="button" className="btn" onClick={async () => setState((await copyText(message)) ? 'copied' : 'copy_failed')}>
          <Copy size={18} aria-hidden="true" /> {t('msg.copy')}
        </button>
      </div>
      <p className="msg-state" role="status" data-testid="msg-state">{t(`msg.state.${state}`)}</p>
    </section>
  );
}

/** Emergency numbers are shown only if the server marks them verified. Cached for offline use. */
export function EmergencyCall() {
  const { t, lang } = useI18n();
  const { data: config } = useFetch('/ai/config');
  const [demoStatus, setDemoStatus] = useState('');
  const [cache, setCache] = useState(() => load('numbers', null));
  const [offline, setOffline] = useState(false);
  const [countryId, setCountryId] = useState(() => load('country', ''));

  useEffect(() => {
    let alive = true;
    api(`/countries?lang=${lang}`).then((r) => {
      if (!alive) return;
      const next = { at: Date.now(), list: r.data };
      setCache(next); setOffline(false); save('numbers', next);
    }).catch(() => alive && setOffline(true));
    return () => { alive = false; };
  }, [lang]);

  const country = cache?.list.find((c) => String(c.id) === String(countryId));
  async function sendDemoCase() {
    setDemoStatus('sending');
    try {
      await api('/emergency-cases', { method: 'POST', body: { consent: true, demo: true, country_id: country.id } });
      setDemoStatus('sent');
    } catch {
      setDemoStatus('error');
    }
  }
  function onEmergencyDial() {
    recordActivity('sos_activation', country.id);
    if (load('sosReportConsent', false) === true) {
      api('/emergency-cases', {
        method: 'POST',
        keepalive: true,
        body: { consent: true, country_id: country.id },
      }).catch(() => {});
    }
  }
  return (
    <section className="card" aria-label={t('emergency.title')}>
      <label className="field">{t('emergency.choose')}
        <select value={countryId} onChange={(e) => { setCountryId(e.target.value); save('country', e.target.value); }}>
          <option value="">—</option>
          {cache?.list.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      {offline && cache && <p className="note">{t('emergency.cached')} {formatDate(cache.at, true)}</p>}
      {config?.demo ? (
        <>
          <button type="button" className="btn btn-primary" disabled={!country || demoStatus === 'sending'} onClick={sendDemoCase}>{t('demo.sendCase')}</button>
          {demoStatus === 'sent' && <p role="status">{t('demo.caseSent')}</p>}
          {demoStatus === 'error' && <p role="alert">{t('demo.caseError')}</p>}
        </>
      ) : country?.emergency_number ? (
        <>
          <CallLink variant="btn-danger" onDial={onEmergencyDial} phone={country.emergency_number} label={`${t('emergency.callNumber')} ${country.emergency_number}`} />
          <p className="note">{t('emergency.verifiedOn')} {formatDate(country.emergency_verified_at)}</p>
        </>
      ) : <p className="notice"><Siren size={18} aria-hidden="true" /> {t('emergency.none')}</p>}
    </section>
  );
}
