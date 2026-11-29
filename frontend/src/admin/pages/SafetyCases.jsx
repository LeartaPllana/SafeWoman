import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, MapPin, Phone } from 'lucide-react';
import { mapLink } from '../../lib/location.js';
import { api } from '../../lib/api.js';
import { useFetch } from '../../lib/useFetch.js';
import { useI18n, formatDate } from '../../i18n/index.jsx';
import AIReportsPage from './AIReports.jsx';
import { ErrorBox, Loading, Pill, useAction, Field, Table } from '../ui.jsx';

const STATUSES = ['new', 'pending', 'in_progress', 'resolved'];
const PRIORITIES = ['urgent', 'high', 'normal'];

function CaseCard({ item, organizations, reload }) {
  const { t } = useI18n();
  const [status, setStatus] = useState(item.status);
  const [priority, setPriority] = useState(item.priority);
  const [organizationId, setOrganizationId] = useState(item.assigned_organization_id ? String(item.assigned_organization_id) : '');
  const action = useAction();
  const choices = (organizations || []).filter((org) => org.country_id === item.country_id && org.status === 'verified' && org.is_published);

  const hasChanges = status !== item.status || priority !== item.priority ||
    organizationId !== String(item.assigned_organization_id ?? '');

  function submit(e) {
    e.preventDefault();
    if (!hasChanges || action.busy) return;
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
    <article className="card case-card emergency-case-card">
      <header className="page-head emergency-case-head">
        <h2>{t('field.caseId')} #{item.id}</h2>
        <div className="row">
          <span className={`pill emergency-priority emergency-priority-${item.priority}`}>{t(`cases.priority.${item.priority}`)}</span>
          <span className={`pill emergency-status-${item.status}`}>{t(`cases.status.${item.status}`)}</span>
        </div>
      </header>
      <dl className="case-grid">
        <div><dt>{t('field.caseDate')}</dt><dd>{formatDate(item.created_at, true)}</dd></div>
        <div><dt>{t('field.emergencyType')}</dt><dd>{t(`cases.type.${item.emergency_type}`)}</dd></div>
        <div><dt>{t('field.country')}</dt><dd>{item.country_name} ({item.country_code})</dd></div>
        <div><dt>{t('field.callStatus')}</dt><dd>{t(`cases.callStatus.${item.call_status}`)}</dd></div>
        <div><dt>{t('cases.caseKind')}</dt><dd>{t(item.is_demonstration ? 'cases.demonstration' : 'cases.live')}</dd></div>
        <div><dt>{t('field.assignedInstitution')}</dt><dd>{item.assigned_institution || t('cases.unassigned')}</dd></div>
      </dl>
      <details className="case-detail emergency-case-details">
        <summary>{t('cases.details')}</summary>
        <p>{item.details === 'sos_activation' ? t('cases.sosDetails') : item.details}</p>
        <small>{t('cases.consentAt')}: {formatDate(item.consent_at, true)}</small>
      </details>
      <details className="emergency-case-edit">
        <summary>{t('common.edit')}</summary>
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
            <select value={organizationId} disabled={!choices.length && !organizationId} onChange={(e) => setOrganizationId(e.target.value)}>
              <option value="">{t('cases.unassigned')}</option>
              {choices.map((org) => <option key={org.id} value={org.id}>{org.name}</option>)}
            </select>
          </Field>
          <div className="case-save"><button className="btn btn-primary" disabled={action.busy || !hasChanges}>{t('cases.save')}</button></div>
          {action.feedback}
        </form>
        {organizations && choices.length === 0 && (
          <p className="note emergency-case-no-institution">
            {t('guide.noContacts')} <Link to="/organizations">{t('admin.organizations')}</Link>
          </p>
        )}
      </details>
    </article>
  );
}

export function EmergencyCasesPage() {
  const { t } = useI18n();
  const [view, setView] = useState('calls');
  return (
    <>
      <h1>{t('cases.title')}</h1>
      <div className="community-admin-tabs emergency-case-tabs" role="group" aria-label={t('cases.title')}>
        <button type="button" aria-pressed={view === 'calls'} onClick={() => setView('calls')}><Phone size={18} aria-hidden="true" />{t('emergency.title')}</button>
        <button type="button" aria-pressed={view === 'locations'} onClick={() => setView('locations')}><MapPin size={18} aria-hidden="true" />{t('loc.title')}</button>
        <button type="button" aria-pressed={view === 'reports'} onClick={() => setView('reports')}><FileText size={18} aria-hidden="true" />{t('aiReports.title')}</button>
      </div>
      {view === 'calls' && <EmergencyCallCases />}
      {view === 'locations' && <SharedLocations />}
      {view === 'reports' && <AIReportsPage embedded />}
    </>
  );
}

function SharedLocations() {
  const { t } = useI18n();
  const { data, reload, ...status } = useFetch('/admin/shared-locations');
  useEffect(() => {
    const timer = setInterval(reload, 2000);
    return () => clearInterval(timer);
  }, [reload]);
  return (
    <>
      <Loading {...status} loading={status.loading && !data} reload={reload} />
      {data && <Table rows={data} columns={[
        { title: '#', render: (row) => row.id },
        { title: t('loc.time'), render: (row) => formatDate(row.created_at, true) },
        { title: t('loc.title'), render: (row) => (
          <a href={mapLink({ lat: Number(row.latitude), lng: Number(row.longitude) })} target="_blank" rel="noopener noreferrer">{t('adm.view')}</a>
        ) },
      ]} />}
    </>
  );
}

function EmergencyCallCases() {
  const { t, lang } = useI18n();
  const { data, reload, ...status } = useFetch(`/emergency-cases?lang=${lang}`);
  const { data: organizations } = useFetch(`/organizations?scope=admin&lang=${lang}`);
  const [statusFilter, setStatusFilter] = useState('');
  useEffect(() => {
    const timer = setInterval(reload, 2500);
    return () => clearInterval(timer);
  }, [reload]);
  const cases = data?.filter((item) => !statusFilter || item.status === statusFilter);
  return (
    <>
      <Loading {...status} loading={status.loading && !data} reload={reload} />
      {data?.length > 0 && (
        <div className="card emergency-case-toolbar">
          <Field label={t('field.caseStatus')}>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">{t('common.all')}</option>
              {STATUSES.map((value) => <option key={value} value={value}>{t(`cases.status.${value}`)}</option>)}
            </select>
          </Field>
        </div>
      )}
      {cases?.length === 0 && <p className="empty">{t('cases.noCases')}</p>}
      <div className="stack">
        {cases?.map((item) => <CaseCard key={item.id} item={item} organizations={organizations} reload={reload} />)}
      </div>
    </>
  );
}

export function UserActivityPage() {
  const { t, lang } = useI18n();
  const { data, reload, ...status } = useFetch(`/user-activity?lang=${lang}`);
  useEffect(() => {
    const timer = setInterval(reload, 5000);
    return () => clearInterval(timer);
  }, [reload]);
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
      <Loading {...status} loading={status.loading && !data} reload={reload} />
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
