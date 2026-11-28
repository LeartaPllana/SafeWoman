// Regenerates src/i18n/{sq,mk,bcms}.js from strings.psv.  Run: node scripts/build-i18n.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const dir = new URL('../src/i18n/', import.meta.url);
const rows = readFileSync(new URL('strings.psv', dir), 'utf8').split('\n').filter((l) => l && !l.startsWith('#')).map((l) => l.split('|'));
const bad = rows.filter((r) => r.length !== 4 || r.some((c) => !c.trim()));
if (bad.length) throw new Error(`Incomplete rows: ${bad.map((r) => r[0])}`);
if (new Set(rows.map((r) => r[0])).size !== rows.length) throw new Error('Duplicate keys');
['sq', 'mk', 'bcms'].forEach((lang, i) => {
  const body = rows.map((r) => `  ${JSON.stringify(r[0])}: ${JSON.stringify(r[i + 1])},`).join('\n');
  writeFileSync(new URL(`${lang}.js`, dir), `// Generated from strings.psv - do not edit by hand.\nexport default {\n${body}\n};\n`);
});
console.log(`${rows.length} keys x 3 languages`);
