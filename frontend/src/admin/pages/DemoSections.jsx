import { useFetch } from '../../lib/useFetch.js';
import { useI18n, formatDate } from '../../i18n/index.jsx';
import { Loading, Table } from '../ui.jsx';
import { api } from '../../lib/api.js';
import { useState } from 'react';

const sections = [
  ['aiReports', 'admin.aiReports', (r, t) => <><strong>{t('ai.title')}</strong><span>{r.summary}</span><small>{t(`cases.status.${r.status}`)}</small></>],
  ['emergencyCases', 'admin.emergencyCases', (r, t) => <><strong>{t('cases.type.sos_emergency')}</strong><span>{r.details}</span><small>{t(`cases.priority.${r.priority}`)} · {t('cases.demonstration')}</small></>],
  ['community', 'admin.community', (r, t) => <><strong>{r.title}</strong><span>{r.body}</span><small>{t(`communityAdmin.status.${r.status}`)}</small></>],
  ['sharedLocations', 'loc.title', (r, t) => <><strong>{t('loc.title')}</strong><span>{Number(r.latitude).toFixed(4)}, {Number(r.longitude).toFixed(4)}</span><small>{formatDate(r.created_at, true)}</small></>],
  ['organizations', 'admin.organizations', (r, t) => <><strong>{r.name}</strong><span>{r.phone}</span><small>{r.source} · {r.verifiedOn}</small><a href={r.sourceUrl} target="_blank" rel="noreferrer">{r.sourceUrl}</a><small className={r.realResource ? 'demo-real-label' : 'demo-fictional-label'}>{r.realResource ? t(`status.${r.status}`) : t('cases.demonstration')}</small></>],
];

export default function DemoSections({ section = 'aiReports' }) {
  const { t } = useI18n();
  const { data, ...status } = useFetch('/demo/sections');
  const rows = data?.[section] || [];
  const [busy, setBusy] = useState(null);
  const title = sections.find(([key]) => key === section)?.[1] || 'admin.overview';
  return <>
    <h1>{t(title)}</h1>
    <p className="notice">{t('demo.indicator')}: {t('cases.demonstration')}</p>
    <Loading {...status} />
    {data && rows.length === 0 && <p className="empty">{t('adm.empty')}</p>}
    {data && rows.length > 0 && <div className="stack">{rows.map((row) => <article className="card case-card" key={row.id}>
      {sections.find(([key]) => key === section)[2](row, t)}
      {section === 'community' && <div className="row community-admin-actions">
        <button className="btn btn-primary" type="button" disabled={busy === row.id} onClick={async () => { setBusy(row.id); await api(`/demo/community/${row.id}`, { method: 'PATCH', body: { action: 'verified' } }); window.location.reload(); }}>{t('communityAdmin.approve')}</button>
        <button className="btn" type="button" disabled={busy === row.id} onClick={async () => { setBusy(row.id); await api(`/demo/community/${row.id}`, { method: 'PATCH', body: { action: 'pending' } }); window.location.reload(); }}>{t('communityAdmin.status.pending')}</button>
        <button className="btn" type="button" disabled={busy === row.id} onClick={async () => { setBusy(row.id); await api(`/demo/community/${row.id}`, { method: 'PATCH', body: { action: 'delete' } }); window.location.reload(); }}>{t('communityAdmin.remove')}</button>
      </div>}
    </article>)}</div>}
  </>;
}
