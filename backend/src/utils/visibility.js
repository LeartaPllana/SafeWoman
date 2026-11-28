// Single definition of what the public may see.
export const publicWhere = (alias) => `${alias}.status = 'verified' AND ${alias}.is_published = 1`;

export const pickLang = (rows, lang) =>
  rows.find((r) => r.lang === lang) || rows.find((r) => r.lang === 'sq') || rows[0] || null;
