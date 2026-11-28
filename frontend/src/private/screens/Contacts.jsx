import { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { Screen } from '../ui.jsx';
import { usePrivate } from '../PrivateContext.jsx';
import { upsertContact, removeContact } from '../contacts.js';
import { useI18n } from '../../i18n/index.jsx';

const empty = { id: null, name: '', phone: '' };

export default function Contacts() {
  const { t } = useI18n();
  const { contacts, updateContacts } = usePrivate();
  const [form, setForm] = useState(empty);
  const [feedback, setFeedback] = useState(null);
  const [confirm, setConfirm] = useState(null);

  function submit(e) {
    e.preventDefault();
    const next = upsertContact(contacts, form);
    if (!next) return setFeedback('contacts.invalid');
    const stored = updateContacts(next);
    setForm(empty);
    return setFeedback(stored ? 'common.saved' : 'common.saveFailed');
  }

  return (
    <Screen title={t('contacts.title')}>
      <p className="notice">{t('contacts.local')}</p>
      <form className="card" onSubmit={submit} noValidate>
        <label className="field">{t('contacts.name')}
          <input name="contact-name" value={form.name} maxLength={60} autoComplete="off" onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </label>
        <label className="field">{t('contacts.phone')}
          <input name="contact-phone" type="tel" value={form.phone} maxLength={40} autoComplete="off" onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </label>
        <div className="row">
          <button className="btn btn-primary" type="submit">{t(form.id ? 'common.save' : 'contacts.add')}</button>
          {form.id && <button className="btn" type="button" onClick={() => setForm(empty)}>{t('common.cancel')}</button>}
        </div>
        {feedback && <p className="note" role="status">{t(feedback)}</p>}
      </form>
      {contacts.length === 0 && <p className="empty">{t('contacts.empty')}</p>}
      <ul className="stack plain">
        {contacts.map((c) => (
          <li className="card contact" key={c.id}>
            <div><strong>{c.name}</strong><br /><span className="number">{c.phone}</span></div>
            {confirm === c.id ? (
              <div className="row">
                <button type="button" className="btn btn-danger" onClick={() => { updateContacts(removeContact(contacts, c.id)); setConfirm(null); setForm(empty); }}>{t('common.delete')}</button>
                <button type="button" className="btn" onClick={() => setConfirm(null)}>{t('common.cancel')}</button>
              </div>
            ) : (
              <div className="row">
                <button type="button" className="icon-btn" aria-label={`${t('common.edit')}: ${c.name}`} onClick={() => { setForm(c); setFeedback(null); }}><Pencil size={18} /></button>
                <button type="button" className="icon-btn" aria-label={`${t('common.delete')}: ${c.name}`} onClick={() => setConfirm(c.id)}><Trash2 size={18} /></button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </Screen>
  );
}
