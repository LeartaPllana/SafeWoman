import { useFetch } from '../../lib/useFetch.js';
import { useI18n, formatDate } from '../../i18n/index.jsx';
import { Loading, Table } from '../ui.jsx';

const TILES = ['total_organizations', 'verified_organizations', 'pending_organizations', 'published_services', 'available_countries', 'requiring_review'];

export default function Overview() {
  const { t } = useI18n();
  const { data, ...status } = useFetch('/stats');
  const max = Math.max(1, ...(data?.by_status.map((s) => Number(s.n)) || []));
  return (
    <>
      <h1>{t('admin.overview')}</h1>
      <Loading {...status} />
      {data && (
        <>
          <div className="tiles">
            {TILES.map((k) => <div className="card tile" key={k}><span>{t(`stats.${k}`)}</span><strong data-testid={`stat-${k}`}>{data[k]}</strong></div>)}
          </div>
          <section className="card">
            <h2>{t('stats.byStatus')}</h2>
            {data.by_status.length === 0 && <p className="empty">{t('adm.empty')}</p>}
            {data.by_status.map((s) => (
              <div className="bar" key={s.status}>
                <span>{t(`status.${s.status}`)}</span>
                <div><i style={{ width: `${(Number(s.n) / max) * 100}%` }} /></div>
                <b>{s.n}</b>
              </div>
            ))}
          </section>
          <section className="card">
            <h2>{t('stats.activity')}</h2>
            <Table rows={data.activity.slice(0, 10)} columns={[
              { title: '#', render: (a) => a.id },
              { title: t('admin.users'), render: (a) => a.admin_name || '—' },
              { title: t('field.status'), render: (a) => <code>{[a.action, a.entity_type, a.entity_id].filter(Boolean).join(' ')}</code> },
              { title: t('adm.lastReview'), render: (a) => formatDate(a.created_at, true) },
            ]} />
          </section>
        </>
      )}
    </>
  );
}
