import { useState } from 'react';
import { api } from '../../lib/api.js';
import { useI18n, formatDate } from '../../i18n/index.jsx';
import { useAuth, Field, Pill, useAction } from '../ui.jsx';

export default function ReviewPanel({ type, item, onChange }) {
  const { t } = useI18n();
  const { is } = useAuth();
  const [notes, setNotes] = useState('');
  const action = useAction();
  const setStatus = (status) => {
    if (status === 'archived' && !window.confirm(t('adm.confirmArchive'))) return;
    action.run(() => api('/verification', { method: 'POST', body: { type, id: item.id, status, notes } }), () => { setNotes(''); onChange(); });
  };
  const publish = (published) => action.run(() => api('/verification/publish', { method: 'POST', body: { type, id: item.id, published } }), onChange);
  return (
    <section className="card review">
      <h2>{t('admin.verification')}</h2>
      <p><Pill value={item.status} /> <Pill value={item.is_published ? 'published' : 'unpublished'} /></p>
      <p className="note">{t('adm.verifiedAt')}: {formatDate(item.verified_at) || '—'} · {t('adm.lastReview')}: {formatDate(item.last_reviewed_at) || '—'} · {t('adm.responsible')}: {item.reviewer_name || '—'}</p>
      {is('reviewer') && (
        <>
          <Field label={t('field.notes')}><textarea name="review-notes" rows={3} value={notes} maxLength={3000} onChange={(e) => setNotes(e.target.value)} /></Field>
          <div className="row">
            <button type="button" className="btn btn-primary" data-action="verify" disabled={action.busy} onClick={() => setStatus('verified')}>{t('adm.verify')}</button>
            {item.is_published
              ? <button type="button" className="btn" data-action="unpublish" disabled={action.busy} onClick={() => publish(false)}>{t('adm.unpublish')}</button>
              : <button type="button" className="btn" data-action="publish" disabled={action.busy || item.status !== 'verified'} onClick={() => publish(true)}>{t('adm.publish')}</button>}
            <button type="button" className="btn" disabled={action.busy} onClick={() => setStatus('needs_review')}>{t('adm.needsReview')}</button>
            {item.status === 'archived'
              ? <button type="button" className="btn" disabled={action.busy} onClick={() => setStatus('pending')}>{t('adm.restore')}</button>
              : <button type="button" className="btn btn-danger" disabled={action.busy} onClick={() => setStatus('archived')}>{t('adm.archive')}</button>}
          </div>
        </>
      )}
      {action.feedback}
    </section>
  );
}
