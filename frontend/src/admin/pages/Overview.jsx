import { useFetch } from '../../lib/useFetch.js';
import { useI18n, formatDate } from '../../i18n/index.jsx';
import { Link } from 'react-router-dom';
import { Activity, ArrowUpRight, Building2, ShieldAlert, Siren } from 'lucide-react';
import { Loading, Table, useAuth } from '../ui.jsx';

const DETAIL_TILES = ['total_organizations', 'pending_organizations', 'available_countries'];
const TILES = ['requiring_review', 'verified_organizations', 'published_services'];

export default function Overview({ demoMode = false }) {
  const { t } = useI18n();
  const { is } = useAuth();
  const shortcuts = is('reviewer') ? [
    ['/ai-safety-reports', 'admin.aiReports', ShieldAlert],
    ['/emergency-cases', 'admin.emergencyCases', Siren],
    ['/user-activity', 'admin.userActivity', Activity],
    ['/organizations', 'admin.organizations', Building2],
  ] : [
    ['/organizations', 'admin.organizations', Building2],
  ];
  const { data, ...status } = useFetch(demoMode ? '/demo/stats' : '/stats');
  const max = Math.max(1, ...(data?.by_status.map((s) => Number(s.n)) || []));
  function renderTile(key) {
    return <div className="card tile" key={key}><span>{t(`stats.${key}`)}</span><strong data-testid={`stat-${key}`}>{data[key]}</strong></div>;
  }
  return (
    <>
      <header className="dashboard-hero">
        <h1>{t('admin.overview')}</h1>
      </header>
      <div className="dashboard-shortcuts">
        {shortcuts.map(([to, label, Icon]) => (
          <Link key={to} to={to} className="dashboard-shortcut">
            <span className="dashboard-shortcut-icon"><Icon size={20} aria-hidden="true" /></span>
            <span>{t(label)}</span>
            <ArrowUpRight className="dashboard-shortcut-arrow" size={17} aria-hidden="true" />
          </Link>
        ))}
      </div>
      <Loading {...status} />
      {data && (
        <>
          <div className="tiles dashboard-stats">
            {TILES.map(renderTile)}
          </div>
          <details className="card overview-details">
            <summary>{t('stats.byStatus')}</summary>
            <div className="tiles">{DETAIL_TILES.map(renderTile)}</div>
            {data.by_status.length === 0 && <p className="empty">{t('adm.empty')}</p>}
            {data.by_status.map((s) => (
              <div className="bar" key={s.status}>
                <span>{t(`status.${s.status}`)}</span>
                <div><i style={{ width: `${(Number(s.n) / max) * 100}%` }} /></div>
                <b>{s.n}</b>
              </div>
            ))}
          </details>
          <details className="card overview-details">
            <summary>{t('stats.activity')}</summary>
            <Table rows={data.activity.slice(0, 10)} columns={[
              { title: '#', render: (a) => a.id },
              { title: t('admin.users'), render: (a) => a.admin_name || '—' },
              { title: t('field.status'), render: (a) => <code>{[a.action, a.entity_type, a.entity_id].filter(Boolean).join(' ')}</code> },
              { title: t('adm.lastReview'), render: (a) => formatDate(a.created_at, true) },
            ]} />
          </details>
        </>
      )}
    </>
  );
}
