import Brand from '../Brand.jsx';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, X } from 'lucide-react';
import { usePrivate } from './PrivateContext.jsx';
import { useI18n } from '../i18n/index.jsx';

export function QuickExit() {
  const { quickExit } = usePrivate();
  const { t } = useI18n();
  return (
    <button type="button" className="quick-exit" onClick={quickExit}>
      <X size={18} aria-hidden="true" /> <span>{t('common.quickExit')}</span>
    </button>
  );
}

export function Screen({ title, back = '/home', tone, children }) {
  const navigate = useNavigate();
  const { t } = useI18n();
  return (
    <div className={`screen ${tone || ''}`}>
      <header className="topbar">
        {back ? (
          <button type="button" className="icon-btn" onClick={() => navigate(back)} aria-label={t('common.back')}>
            <ArrowLeft aria-hidden="true" />
          </button>
        ) : <Brand />}
        <QuickExit />
      </header>
      <main className="screen-main">
        {title && <h1>{title}</h1>}
        {children}
      </main>
    </div>
  );
}

export function ActionButton({ icon: Icon, label, text, onClick, href, variant = '' }) {
  const inner = (
    <>
      {Icon && <span className="action-icon"><Icon aria-hidden="true" /></span>}
      <span className="action-label"><strong>{label}</strong>{text && <small>{text}</small>}</span>
    </>
  );
  return href
    ? <a className={`action ${variant}`} href={href} onClick={onClick}>{inner}</a>
    : <button type="button" className={`action ${variant}`} onClick={onClick}>{inner}</button>;
}

export function Status({ loading, error, reload }) {
  const { t } = useI18n();
  if (loading) return <p className="state" role="status">{t('common.loading')}</p>;
  if (!error) return null;
  return (
    <div className="state state-error" role="alert">
      <p>{t(`error.${['network', 'not_found', 'rate_limited'].includes(error.code) ? error.code : 'server_error'}`)}</p>
      <button type="button" className="btn" onClick={reload}>{t('common.retry')}</button>
    </div>
  );
}
