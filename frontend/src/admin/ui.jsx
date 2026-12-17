import { createContext, useContext, useState } from 'react';
import { useI18n, APP_LANGUAGES, LANGUAGES, DICTS } from '../i18n/index.jsx';

export const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export const Field = ({ label, children }) => <label className="field">{label}{children}</label>;

export function LangSelect() {
  const { locale, setLang, t } = useI18n();
  return (
    <select className="lang" aria-label={t('lang.title')} value={locale} onChange={(e) => setLang(e.target.value)}>
      {APP_LANGUAGES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
    </select>
  );
}

export function ErrorBox({ error }) {
  const { t } = useI18n();
  if (!error) return null;
  const known = DICTS.sq[`error.${error.code}`] ? error.code : 'server_error';
  const fields = error.fields ? Object.keys(error.fields).map((f) => (DICTS.sq[`field.${f}`] ? t(`field.${f}`) : f)).join(', ') : '';
  return <p className="alert" role="alert">{t(`error.${known}`)} {fields}</p>;
}

export function Loading({ loading, error, reload }) {
  const { t } = useI18n();
  if (loading) return <p className="state" role="status">{t('common.loading')}</p>;
  if (!error) return null;
  return <div><ErrorBox error={error} /><button type="button" className="btn" onClick={reload}>{t('common.retry')}</button></div>;
}

export const Pill = ({ value }) => {
  const { t } = useI18n();
  return <span className={`pill ${value}`}>{t(`status.${value}`)}</span>;
};

/** Runs a write request. Success is reported only after the server confirms it. */
export function useAction() {
  const { t } = useI18n();
  const [error, setError] = useState(null);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  async function run(request, onDone) {
    setBusy(true); setError(null); setMessage(null);
    try {
      const result = await request();
      const data = result?.data;
      setMessage(t(data?.requires_reverification ? 'adm.reverify' : 'common.saved'));
      await onDone?.(data);
      return true;
    } catch (err) {
      setError(err);
      return false;
    } finally {
      setBusy(false);
    }
  }
  const feedback = <><ErrorBox error={error} />{message && <p className="success" role="status">{message}</p>}</>;
  return { run, busy, feedback };
}

export function Table({ columns, rows, rowKey = 'id' }) {
  const { t } = useI18n();
  if (!rows?.length) return <p className="empty">{t('adm.empty')}</p>;
  // On narrow screens each row becomes a card; data-label supplies the column name.
  return (
    <table className="table">
      <thead><tr>{columns.map((c, i) => <th key={i} scope="col">{c.title}</th>)}</tr></thead>
      <tbody>
        {rows.map((r) => <tr key={r[rowKey]}>{columns.map((c, i) => <td key={i} data-label={c.title}>{c.render(r)}</td>)}</tr>)}
      </tbody>
    </table>
  );
}

/** Per-language inputs. spec: [[field, multiline]] */
export function TranslationFields({ spec, value, onChange }) {
  const { t } = useI18n();
  return LANGUAGES.map(([lang, name]) => (
    <fieldset key={lang} className="lang-set">
      <legend>{name}</legend>
      {spec.map(([field, multiline]) => {
        const props = {
          name: `${lang}.${field}`, value: value[lang]?.[field] || '',
          onChange: (e) => onChange({ ...value, [lang]: { ...value[lang], [field]: e.target.value } }),
        };
        return <Field key={field} label={t(`field.${field}`)}>{multiline ? <textarea rows={3} {...props} /> : <input {...props} />}</Field>;
      })}
    </fieldset>
  ));
}

/** Keeps only languages with content, and only the editable fields. */
export function cleanTranslations(value, spec) {
  const out = {};
  for (const [lang, fields] of Object.entries(value)) {
    const picked = Object.fromEntries(spec.map(([f]) => [f, fields?.[f] || '']));
    if (Object.values(picked).some((v) => v.trim())) out[lang] = picked;
  }
  return out;
}
