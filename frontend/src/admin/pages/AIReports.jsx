import { useEffect, useState } from 'react';
import { api } from '../../lib/api.js';
import { useFetch } from '../../lib/useFetch.js';
import { useI18n, formatDate } from '../../i18n/index.jsx';
import { ErrorBox, Field, Loading, useAction } from '../ui.jsx';

const STATUSES = ['new', 'pending', 'in_progress', 'resolved'];
const PRIORITIES = ['urgent', 'high', 'normal'];
const CATEGORIES = ['domestic_violence', 'physical_assault', 'sexual_harassment', 'stalking', 'online_harassment', 'threats', 'unsafe_public_situation', 'emergency_situation', 'other'];
const categoryKey = (value) => ({
  domestic_violence: 'domestic', physical_assault: 'physical', sexual_harassment: 'sexual',
  online_harassment: 'online', unsafe_public_situation: 'public', emergency_situation: 'emergency',
}[value] || value);

function ReportCard({ item, lang, reload }) {
  const { t } = useI18n();
  const [status, setStatus] = useState(item.status);
  const action = useAction();
  function submit(e) {
    e.preventDefault();
    action.run(() => api(`/admin/ai-reports/${item.id}/status`, { method: 'PATCH', body: { status } }), reload);
  }
  return (
    <article className="card case-card ai-report-card">
      <div className="page-head"><h2>{t('aiReports.reportId')} #{item.id}</h2><span className={`pill ${item.status}`}>{t(`cases.status.${item.status}`)}</span></div>
      <dl className="case-grid">
        <div><dt>{t('aiReports.submittedAt')}</dt><dd>{formatDate(item.created_at, true)}</dd></div>
        <div><dt>{t('ai.reportCategory')}</dt><dd>{t(`guide.category.${categoryKey(item.category)}`)}</dd></div>
        <div><dt>{t('ai.reportPriority')}</dt><dd>{t(`cases.priority.${item.priority}`)}</dd></div>
        <div><dt>{t('aiReports.country')}</dt><dd>{item.country_name ? `${item.country_name} (${item.country_code})` : '—'}</dd></div>
        <div><dt>{t('aiReports.reporterType')}</dt><dd>{t(item.reporter_type === 'anonymous' ? 'ai.anonymous' : 'ai.identified')}</dd></div>
      </dl>
      <section className="case-detail"><h3>{t('aiReports.summary')}</h3><p className="pre">{item.summary}</p></section>
      {item.reporter_type === 'identified' && <section className="case-detail">
        <h3>{t('aiReports.contact')}</h3>
        <p>{[item.contact_name, item.contact_email, item.contact_phone].filter(Boolean).join(' · ') || '—'}</p>
      </section>}
      <p className="note">{t('aiReports.consentAt')}: {formatDate(item.consent_at, true)}</p>
      <form className="case-form grid2" onSubmit={submit}>
        <Field label={t('field.caseStatus')}><select value={status} onChange={(e) => setStatus(e.target.value)}>{STATUSES.map((value) => <option key={value} value={value}>{t(`cases.status.${value}`)}</option>)}</select></Field>
        <div className="case-save"><button className="btn btn-primary" disabled={action.busy}>{t('aiReports.updateStatus')}</button></div>
        {action.feedback}
      </form>
    </article>
  );
}

export default function AIReportsPage() {
  const { t, lang } = useI18n();
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const [priority, setPriority] = useState('');
  const params = new URLSearchParams({ lang });
  if (status) params.set('status', status);
  if (category) params.set('category', category);
  if (priority) params.set('priority', priority);
  const { data, reload, ...fetchState } = useFetch(`/admin/ai-reports?${params.toString()}`);
  useEffect(() => { const timer = setInterval(reload, 5000); return () => clearInterval(timer); }, [reload]);
  const totals = data?.totals || {};
  const cards = [
    ['aiReports.total', totals.total], ['aiReports.new', totals.new_count],
    ['aiReports.pending', totals.pending_count], ['aiReports.inProgress', totals.in_progress_count],
    ['aiReports.resolved', totals.resolved_count],
  ];
  return <>
    <h1>{t('aiReports.title')}</h1>
    <p className="notice demo-warning">{t('aiReports.warning')}</p>
    <Loading {...fetchState} loading={fetchState.loading && !data} reload={reload} />
    {data && <>
      <div className="activity-totals">{cards.map(([key, value]) => <article className="card" key={key}><small>{t(key)}</small><strong>{Number(value || 0)}</strong></article>)}</div>
      <div className="grid2 ai-report-filters">
        <Field label={t('aiReports.statusFilter')}><select value={status} onChange={(e) => setStatus(e.target.value)}><option value="">{t('common.all')}</option>{STATUSES.map((value) => <option key={value} value={value}>{t(`cases.status.${value}`)}</option>)}</select></Field>
        <Field label={t('aiReports.categoryFilter')}><select value={category} onChange={(e) => setCategory(e.target.value)}><option value="">{t('common.all')}</option>{CATEGORIES.map((value) => <option key={value} value={value}>{t(`guide.category.${categoryKey(value)}`)}</option>)}</select></Field>
        <Field label={t('aiReports.priorityFilter')}><select value={priority} onChange={(e) => setPriority(e.target.value)}><option value="">{t('common.all')}</option>{PRIORITIES.map((value) => <option key={value} value={value}>{t(`cases.priority.${value}`)}</option>)}</select></Field>
      </div>
      {data.items.length === 0 ? <p className="empty">{t('aiReports.noReports')}</p> : <div className="stack">{data.items.map((item) => <ReportCard key={item.id} item={item} lang={lang} reload={reload} />)}</div>}
    </>}
  </>;
}
