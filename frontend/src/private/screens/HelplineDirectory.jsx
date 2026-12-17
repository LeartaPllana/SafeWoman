import { useState } from 'react';
import { ExternalLink, Phone } from 'lucide-react';
import { Screen } from '../ui.jsx';
import { useI18n } from '../../i18n/index.jsx';
import { HELPLINES, phoneHref } from '../../lib/helplines.js';

export default function HelplineDirectory() {
  const { t } = useI18n();
  const [selected, setSelected] = useState(HELPLINES[0].id);
  const item = HELPLINES.find((entry) => entry.id === selected) || HELPLINES[0];
  return <Screen title={t('helplines.title')} tone="helpline-screen"><div className="helpline-directory">
    <p className="note">{t('helplines.intro')}</p>
    <label className="field"><span>{t('helplines.selectCountry')}</span><select value={selected} onChange={(event) => setSelected(event.target.value)}>{HELPLINES.map((entry) => <option key={entry.id} value={entry.id}>{entry.flag} {t(`helplines.country.${entry.countryKey}`)}</option>)}</select></label>
    <article className="helpline-card"><div className="helpline-country"><span className="helpline-flag" aria-hidden="true">{item.flag}</span><h2>{t(`helplines.country.${item.countryKey}`)}</h2></div>
      <dl className="helpline-details"><div><dt>{t('helplines.service')}</dt><dd>{t(`helplines.service.${item.serviceKey}`)}</dd></div><div><dt>{t('helplines.phone')}</dt><dd className="helpline-numbers">{item.phones.map((phone) => <a key={phone} href={phoneHref(phone)}>{phone}</a>)}</dd></div><div><dt>{t('helplines.source')}</dt><dd><a href={item.sourceUrl} target="_blank" rel="noreferrer">{t(`helplines.source.${item.sourceKey}`)} <ExternalLink size={14} aria-hidden="true" /></a></dd></div><div><dt>{t('helplines.verified')}</dt><dd>{item.verifiedOn}</dd></div></dl>
      <div className="helpline-actions">{item.phones.map((phone) => <a className="btn btn-call" key={phone} href={phoneHref(phone)}><Phone size={17} aria-hidden="true" /> {t('helplines.call')} · {phone.split('—')[0].trim()}</a>)}</div>
    </article><p className="note helpline-disclaimer">{t('helplines.disclaimer')}</p>
  </div></Screen>;
}
