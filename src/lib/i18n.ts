import { hi } from '@/locales/hi';

import { settings, type Language } from './settings';

/** The UI language for this run of the app (changing it reloads the app). */
export const language: Language = settings.language;

const table: Record<string, string> | null = language === 'hi' ? hi : null;

/**
 * Translates an English UI string. The English text is the key, so untranslated
 * strings fall back to English. `{name}` placeholders are filled from `vars`.
 *
 *   t('Save PDF')                       → 'PDF सेव करें'
 *   t('{n} pages', { n: 3 })            → '3 पेज'
 */
export function t(en: string, vars?: Record<string, string | number>): string {
  const s = table?.[en] ?? en;
  return vars ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : s;
}

/** Picks the singular or plural English form, then translates it. */
export function tn(n: number, one: string, many: string, vars?: Record<string, string | number>): string {
  return t(n === 1 ? one : many, { n, ...vars });
}
