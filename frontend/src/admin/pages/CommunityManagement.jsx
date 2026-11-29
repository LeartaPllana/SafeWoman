import { useEffect, useState } from 'react';
import { api } from '../../lib/api.js';
import { useFetch } from '../../lib/useFetch.js';
import { useI18n, formatDate } from '../../i18n/index.jsx';
import { ErrorBox, Loading } from '../ui.jsx';

const TABS = ['posts', 'comments', 'messages', 'reports', 'categories'];
const FLAGS = ['none','abuse_or_threat','spam'];

function ReviewItem({ item, type, reload }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  async function act(action) {
    setBusy(true); setError(null);
    try { await api(`/admin/community/${type}/${item.id}/moderation`, { method: 'PATCH', body: { action } }); reload(); }
    catch (e) { setError(e); }
    finally { setBusy(false); }
  }
  async function restrict() {
    if (!window.confirm(t('communityAdmin.restrictConfirm'))) return;
    setBusy(true); setError(null);
    try { await api(`/admin/community/${type}/${item.id}/restrict`, { method: 'PATCH', body: { hours: 24 } }); }
    catch (e) { setError(e); }
    finally { setBusy(false); }
  }
  return <article className="card community-admin-item">
    <div className="page-head"><div><strong>#{item.id}</strong> <span className={`pill ${item.status}`}>{t(`communityAdmin.status.${item.status}`)}</span></div><small>{formatDate(item.created_at, true)}</small></div>
    {type === 'comments' && <p className="note">{t('communityAdmin.onPost')}: {item.post_title}</p>}
    {type === 'posts' && <><p className="community-admin-category">{t(`community.cat.${item.category}`)}</p><h3>{item.title}</h3></>}
    <p className="community-admin-content">{item.body}</p>
    {Number(item.open_reports) > 0 && <p className="notice">{t('communityAdmin.openReports')}: {item.open_reports}</p>}
    {FLAGS.includes(item.safety_flag) && item.safety_flag !== 'none' && <p className="notice">{t(`communityAdmin.flag.${item.safety_flag}`)}</p>}
    {error && <ErrorBox error={error} />}
    <div className="row community-admin-actions">
      {item.status !== 'published' && <button type="button" className="btn btn-primary" disabled={busy} onClick={() => act('approve')}>{t('communityAdmin.approve')}</button>}
      {item.status !== 'removed' && item.status !== 'deleted' && <button type="button" className="btn" disabled={busy} onClick={() => act('remove')}>{t('communityAdmin.remove')}</button>}
      <button type="button" className="btn" disabled={busy} onClick={restrict}>{t('communityAdmin.restrict')}</button>
    </div>
  </article>;
}

function ReportItem({ item, reload }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  async function act(status) {
    setBusy(true); setError(null);
    try { await api(`/admin/community/reports/${item.id}`, { method: 'PATCH', body: { status } }); reload(); }
    catch (e) { setError(e); }
    finally { setBusy(false); }
  }
  return <article className="card community-admin-item">
    <div className="page-head"><strong>{t(`communityAdmin.reportType.${item.content_type}`)} #{item.content_id}</strong><small>{formatDate(item.created_at, true)}</small></div>
    <p><strong>{t('communityAdmin.reason')}:</strong> {t(`community.reason.${item.reason}`)}</p>
    <p className="community-admin-content">{item.content_preview || t('communityAdmin.contentUnavailable')}</p>
    <p><strong>{t('communityAdmin.contentStatus')}:</strong> {item.content_status ? t(`communityAdmin.status.${item.content_status}`) : t('communityAdmin.contentUnavailable')}</p>
    {error && <ErrorBox error={error} />}
    <div className="row"><button type="button" className="btn btn-primary" disabled={busy} onClick={() => act('resolved')}>{t('communityAdmin.resolve')}</button><button type="button" className="btn" disabled={busy} onClick={() => act('dismissed')}>{t('communityAdmin.dismiss')}</button></div>
  </article>;
}

export default function CommunityManagementPage() {
  const { t } = useI18n();
  const [tab, setTab] = useState('posts');
  const [status, setStatus] = useState('pending');
  const [categoryError, setCategoryError] = useState(null);
  const stats = useFetch('/admin/community/stats');
  const posts = useFetch(`/admin/community/posts${status ? `?status=${status}` : ''}`);
  const comments = useFetch(`/admin/community/comments${status ? `?status=${status}` : ''}`);
  const messages = useFetch(`/admin/community/messages${status ? `?status=${status}` : ''}`);
  const reports = useFetch('/admin/community/reports');
  const categories = useFetch('/admin/community/categories');
  async function setCategory(id, next) {
    setCategoryError(null);
    try {
      await api(`/admin/community/categories/${id}`, { method: 'PATCH', body: { status: next } });
      categories.reload();
    } catch (e) { setCategoryError(e); }
  }
  const totals = stats.data || {};
  const cards = [
    ['communityAdmin.totalPosts', totals.total_posts], ['communityAdmin.totalComments', totals.total_comments],
    ['communityAdmin.supportReactions', totals.total_support], ['communityAdmin.reportedPosts', totals.reported_posts],
    ['communityAdmin.reportedComments', totals.reported_comments], ['communityAdmin.pending', totals.pending_moderation],
    ['communityAdmin.removed', totals.removed_content], ['communityAdmin.posts7d', totals.posts_last_7_days],
    ['communityAdmin.comments7d', totals.comments_last_7_days], ['communityAdmin.support7d', totals.support_last_7_days],
    ['communityAdmin.reports7d', totals.reports_last_7_days], ['communityAdmin.totalMessages', totals.total_messages],
    ['communityAdmin.reportedMessages', totals.reported_messages], ['communityAdmin.messages7d', totals.messages_last_7_days],
  ];
  const queues = { posts, comments, messages, reports, categories };
  const current = queues[tab];
  const refreshCurrent = current.reload;
  const refreshStats = stats.reload;
  useEffect(() => {
    const timer = setInterval(() => { refreshStats(); refreshCurrent(); }, 8000);
    return () => clearInterval(timer);
  }, [refreshStats, refreshCurrent, tab]);
  const mainStats = [
    ['communityAdmin.pending', totals.pending_moderation],
    ['communityAdmin.totalPosts', totals.total_posts],
    ['communityAdmin.totalMessages', totals.total_messages],
  ];
  const otherStats = cards.filter(([key]) => !mainStats.some(([mainKey]) => mainKey === key));
  const renderStat = ([key, value]) => (
    <article className="card" key={key}><small>{t(key)}</small><strong>{Number(value || 0)}</strong></article>
  );
  function reloadQueue() {
    refreshCurrent();
    refreshStats();
  }
  return <>
    <h1>{t('communityAdmin.title')}</h1>
    <Loading {...stats} loading={stats.loading && !stats.data} reload={stats.reload} />
    {stats.data && <div className="activity-totals community-admin-totals">{mainStats.map(renderStat)}</div>}
    <div className="community-admin-tabs" role="group" aria-label={t('communityAdmin.title')}>{TABS.map((key) => <button key={key} type="button" aria-pressed={tab === key} onClick={() => { if (key !== tab) queues[key].reload(); setTab(key); }}>{t(`communityAdmin.tab.${key}`)}</button>)}</div>
    {['posts','comments','messages'].includes(tab) && <label className="field community-admin-filter">{t('communityAdmin.filter')}<select value={status} onChange={(e) => setStatus(e.target.value)}>{['pending','published','removed',''].map((s) => <option key={s || 'all'} value={s}>{s ? t(`communityAdmin.status.${s}`) : t('communityAdmin.all')}</option>)}</select></label>}
    <Loading {...current} loading={current.loading && !current.data} reload={current.reload} />
    {tab !== 'categories' && current.data && (current.data.items.length ? (
      <div className="community-admin-list">
        {current.data.items.map((item) => tab === 'reports'
          ? <ReportItem key={item.id} item={item} reload={reloadQueue} />
          : <ReviewItem key={tab + '-' + item.id} item={item} type={tab} reload={reloadQueue} />)}
      </div>
    ) : <p className="empty">{t('communityAdmin.empty')}</p>)}
    {tab === 'categories' && <>
      {categoryError && <ErrorBox error={categoryError} />}
      {categories.data && <div className="community-admin-list">{categories.data.map((cat) => <article className="card community-category-admin" key={cat.id}><strong>{t(`community.cat.${cat.slug}`)}</strong><span className={`pill ${cat.status}`}>{t(`communityAdmin.status.${cat.status}`)}</span><button type="button" className="btn small" onClick={() => setCategory(cat.id, cat.status === 'active' ? 'inactive' : 'active')}>{t(cat.status === 'active' ? 'communityAdmin.disable' : 'communityAdmin.enable')}</button></article>)}</div>}
    </>}
    {stats.data && (
      <details className="card overview-details community-admin-stats">
        <summary>{t('stats.activity')}</summary>
        <div className="activity-totals">{otherStats.map(renderStat)}</div>
      </details>
    )}
  </>;
}
