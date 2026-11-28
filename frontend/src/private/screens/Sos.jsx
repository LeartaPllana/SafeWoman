import { Link, useNavigate } from 'react-router-dom';
import { MapPin, Phone, MessageSquare, Siren, PhoneIncoming, ShieldCheck } from 'lucide-react';
import { Screen, ActionButton } from '../ui.jsx';
import { ContactCalls, LocationPanel, MessagePanel, EmergencyCall } from '../components.jsx';
import { usePrivate } from '../PrivateContext.jsx';
import { useI18n } from '../../i18n/index.jsx';

export function Sos() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { startFakeCall } = usePrivate();
  return (
    <Screen title={t('sos.title')} tone="emergency">
      <p className="notice">{t('sos.notMonitored')}</p>
      <div className="stack">
        <ActionButton icon={Phone} label={t('sos.callTrusted')} onClick={() => navigate('/quick-call')} />
        <ActionButton icon={MapPin} label={t('sos.shareLocation')} onClick={() => navigate('/location')} />
        <ActionButton icon={MessageSquare} label={t('sos.message')} onClick={() => navigate('/message')} />
        <ActionButton icon={Siren} label={t('sos.emergencyCall')} onClick={() => navigate('/emergency')} />
        <ActionButton icon={PhoneIncoming} label={t('sos.fake')} onClick={() => startFakeCall(0)} />
        <ActionButton icon={ShieldCheck} label={t('sos.safety')} onClick={() => navigate('/safety')} />
        <Link className="text-link center" to="/sos/active">{t('sos.moreTools')}</Link>
      </div>
    </Screen>
  );
}

/** Everything urgent on one page: no confirmations, and nothing happens automatically. */
export function SosActive() {
  const { t } = useI18n();
  const { startFakeCall } = usePrivate();
  return (
    <Screen title={t('sos.activeTitle')} back="/sos" tone="emergency">
      <p className="notice" role="status">{t('sos.notContacted')}</p>
      <h2>{t('sos.callTrusted')}</h2>
      <ContactCalls />
      <h2>{t('sos.emergencyCall')}</h2>
      <EmergencyCall />
      <h2>{t('sos.shareLocation')}</h2>
      <LocationPanel />
      <h2>{t('sos.message')}</h2>
      <MessagePanel />
      <ActionButton icon={PhoneIncoming} label={t('sos.fake')} onClick={() => startFakeCall(0)} />
      <Link className="text-link center" to="/safety">{t('sos.safety')}</Link>
    </Screen>
  );
}

export const LocationScreen = () => {
  const { t } = useI18n();
  return <Screen title={t('loc.title')} back="/sos" tone="emergency"><LocationPanel /><Link className="text-link" to="/message">{t('sos.message')}</Link></Screen>;
};
export const MessageScreen = () => {
  const { t } = useI18n();
  return <Screen title={t('msg.title')} back="/sos" tone="emergency"><LocationPanel /><MessagePanel /></Screen>;
};
export const EmergencyScreen = () => {
  const { t } = useI18n();
  return <Screen title={t('emergency.title')} back="/sos" tone="emergency"><EmergencyCall /></Screen>;
};
export const QuickCall = () => {
  const { t } = useI18n();
  return <Screen title={t('call.title')}><p className="notice">{t('call.explain')}</p><ContactCalls /></Screen>;
};
