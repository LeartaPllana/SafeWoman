import { useEffect, useState } from 'react';
import { api } from '../../lib/api.js';
import { useFetch } from '../../lib/useFetch.js';
import { useI18n, formatDate } from '../../i18n/index.jsx';
import { ErrorBox, Loading, Pill, useAction, Field } from '../ui.jsx';

const STATUSES = ['new', 'pending', 'in_progress', 'resolved'];
const PRIORITIES = ['urgent', 'high', 'normal'];

function CaseCard({ item, organizations, reload }) {
  const { t } = useI18n();
  const [status, setStatus] = useState(item.status);
  const [priority, setPriority] = useState(item.priority);
  const [organizationId, setOrganizationId] = useState(item.assigned_organization_id ? String(item.assigned_organization_id) : '');
  const action = useAction();
  const choices = (organizations || []).filter((org) => org.country_id === item.country_id && org.status === 'verified' && org.is_published);

  function submit(e) {
    e.preventDefault();
    action.run(() => api(`/emergency-cases/${item.id}`, {
      method: 'PUT',
      body: {
        status,
        priority,
        assigned_organization_id: organizationId ? Number(organizationId) : null,
      },
    }), reload);
  }

  return (
    <article className="card case-card">
      <div className="page-head">
        <h2>{t('field.caseId')} #{item.id}</h2>
        <span className={`pill ${item.status}`}>{t(`cases.status.${item.status}`)}</span>
      </div>
      <dl className="case-grid">
        <div><dt>{t('field.caseDate')}</dt><dd>{formatDate(item.created_at, true)}</dd></div>
        <div><dt>{t('field.emergencyType')}</dt><dd>{t(`cases.type.${item.emergency_type}`)}</dd></div>
        <div><dt>{t('field.country')}</dt><dd>{item.country_name} ({item.country_code})</dd></div>
        <div><dt>{t('field.priority')}</dt><dd>{t(`cases.priority.${item.priority}`)}</dd></div>
        <div><dt>{t('field.caseStatus')}</dt><dd>{t(`cases.status.${item.status}`)}</dd></div>
        <div><dt>{t('field.callStatus')}</dt><dd>{t(`cases.callStatus.${item.call_status}`)}</dd></div>
        <div><dt>{t('cases.caseKind')}</dt><dd>{t(item.is_demonstration ? 'cases.demonstration' : 'cases.live')}</dd></div>
        <div><dt>{t('field.assignedInstitution')}</dt><dd>{item.assigned_institution || t('cases.unassigned')}</dd></div>
      </dl>
      <section className="case-detail">
        <h3>{t('cases.details')}</h3>
        <p>{item.details === 'sos_activation' ? t('cases.sosDetails') : item.details}</p>
        <small>{t('cases.consentAt')}: {formatDate(item.consent_at, true)}</small>
      </section>
      <form className="case-form grid2" onSubmit={submit}>
        <Field label={t('field.caseStatus')}>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            {STATUSES.map((value) => <option key={value} value={value}>{t(`cases.status.${value}`)}</option>)}
          </select>
        </Field>
        <Field label={t('field.priority')}>
          <select value={priority} onChange={(e) => setPriority(e.target.value)}>
            {PRIORITIES.map((value) => <option key={value} value={value}>{t(`cases.priority.${value}`)}</option>)}
          </select>
        </Field>
        <Field label={t('field.assignedInstitution')}>
          <select value={organizationId} onChange={(e) => setOrganizationId(e.target.value)}>
            <option value="">{t('cases.unassigned')}</option>
            {choices.map((org) => <option key={org.id} value={org.id}>{org.name}</option>)}
          </select>
        </Field>
        <div className="case-save"><button className="btn btn-primary" disabled={action.busy}>{t('cases.save')}</button></div>
        {action.feedback}
      </form>
    </article>
  );
}

export function EmergencyCasesPage() {
  const { t, lang } = useI18n();
  const { data, reload, ...status } = useFetch(`/emergency-cases?lang=${lang}`);
  const { data: organizations } = useFetch('/organizations?scope=admin&lang=sq');
  useEffect(() => {
    const timer = setInterval(reload, 2500);
    return () => clearInterval(timer);
  }, [reload]);
  return (
    <>
      <h1>{t('cases.title')}</h1>
      <p className="notice demo-warning">{t('cases.demoWarning')}</p>
      <Loading {...status} loading={status.loading && !data} reload={reload} />
      {data?.length === 0 && <p className="empty">{t('cases.noCases')}</p>}
      <div className="stack">
        {data?.map((item) => <CaseCard key={item.id} item={item} organizations={organizations} reload={reload} />)}
      </div>
    </>
  );
}

export function UserActivityPage() {
  const { t, lang } = useI18n();
  const { data, ...status } = useFetch(`/user-activity?lang=${lang}`);
  const totals = data?.totals || {};
  const cards = [
    ['activity.totalSos', totals.sos_activations],
    ['activity.totalCases', totals.submitted_cases],
    ['activity.totalAi', totals.ai_sessions],
    ['activity.totalFake', totals.fake_call_activations],
    ['activity.totalFakeDone', totals.fake_call_completions],
  ];
  return (
    <>
      <h1>{t('activity.title')}</h1>
      <p className="notice">{t('activity.note')}</p>
      <Loading {...status} loading={status.loading && !data} />
      {data && (
        <>
          <div className="activity-totals">
            {cards.map(([key, value]) => <article className="card" key={key}><small>{t(key)}</small><strong>{Number(value || 0)}</strong></article>)}
          </div>
          <section className="card analytics-section">
            <h2>{t('activity.byCountry')}</h2>
            {data.by_country.length === 0 ? <p className="empty">{t('activity.empty')}</p> : (
              <div className="activity-list">{data.by_country.map((row) => <article className="activity-row" key={`${row.code}-${row.event_type}`}><span>{row.country_name} ({row.code}) · {t(`activity.event.${row.event_type}`)}</span><strong>{Number(row.total)}</strong></article>)}</div>
            )}
          </section>
          <div className="grid2">
            {[['activity.daily', data.daily], ['activity.weekly', data.weekly]].map(([key, rows]) => (
              <section className="card analytics-section" key={key}>
                <h2>{t(key)}</h2>
                {rows.length === 0 ? <p className="empty">{t('activity.empty')}</p> : (
                  <div className="activity-list">{rows.map((row, index) => <article className="activity-row" key={`${row.period}-${row.event_type}-${index}`}><span>{String(row.period).slice(0, 10)} · {t(`activity.event.${row.event_type}`)}</span><strong>{Number(row.total)}</strong></article>)}</div>
                )}
              </section>
            ))}
          </div>
        </>
      )}
    </>
  );
}
