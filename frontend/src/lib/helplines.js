export const HELPLINE_VERIFIED_ON = '17 December 2026';
export const HELPLINES = [
  { id: 'kosovo', countryKey: 'kosovo', flag: '🇽🇰', serviceKey: 'women', phones: ['0800 11 112'], sourceKey: 'age', sourceUrl: 'https://abgj.rks-gov.net/' },
  { id: 'albania', countryKey: 'albania', flag: '🇦🇱', serviceKey: 'counselling', phones: ['116 117'], sourceKey: 'coe', sourceUrl: 'https://mb.gov.al/dhuna-ne-familje/' },
  { id: 'north-macedonia', countryKey: 'northMacedonia', flag: '🇲🇰', serviceKey: 'domestic', phones: ['070 141 700', '075 141 700', '077 141 700'], sourceKey: 'mspCoe', sourceUrl: 'https://cms.mtsp.gov.mk/april-2020-ns_article-prijavete-semejno-nasilstvo-instituciite-postapuvaat-servisite-za-zashtita-se-funkcional.nspx' },
  { id: 'serbia', countryKey: 'serbia', flag: '🇷🇸', serviceKey: 'nationalWomen', phones: ['0800 222 003'], sourceKey: 'serbiaMinistry', sourceUrl: 'https://www.minrzs.gov.rs/srb-lat' },
  { id: 'montenegro', countryKey: 'montenegro', flag: '🇲🇪', serviceKey: 'womenChildren', phones: ['080 111 111'], sourceKey: 'unhcr', sourceUrl: 'https://www.gov.me/clanak/zastita-zena-zrtava-nasilja' },
  { id: 'bosnia-and-herzegovina', countryKey: 'bosnia', flag: '🇧🇦', serviceKey: 'domestic', phones: ['1265 — Federation of Bosnia and Herzegovina', '1264 — Republika Srpska'], sourceKey: 'ageBih', sourceUrl: 'https://fbihvlada.gov.ba/bs/fmrsp-sistemski-odgovor-na-nasilje-nad-zenama-sigurne-kuce-nisu-samo-sklonista' },
].map((entry) => ({ ...entry, verifiedOn: entry.verifiedOn || HELPLINE_VERIFIED_ON }));
export function phoneHref(phone) { return `tel:${phone.split('—')[0].replace(/\D/g, '')}`; }
