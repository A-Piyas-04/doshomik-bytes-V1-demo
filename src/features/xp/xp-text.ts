import { shortDate, translate } from '@/i18n';
import type { Lang } from '@/lib/prefs';

/** An alias or a rule in the reader's language (the API sends both). */
export const localName = (item: { name: string; name_bn: string }, lang: Lang): string => (lang === 'bn' ? item.name_bn : item.name);

const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** The header of a dated list: "Today", "Yesterday" or "12 Mar". */
export function dayLabel(iso: string, lang: Lang): string {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (sameDay(date, today)) return translate('day.today', undefined, lang);
  if (sameDay(date, yesterday)) return translate('day.yesterday', undefined, lang);
  return shortDate(iso, lang);
}

/** Splits a newest-first list into day sections, for section headers between rows. */
export function byDay<T>(items: T[], at: (item: T) => string, lang: Lang): { label: string; items: T[] }[] {
  const sections: { label: string; items: T[] }[] = [];
  for (const item of items) {
    const label = dayLabel(at(item), lang);
    const last = sections.at(-1);
    if (last && last.label === label) last.items.push(item);
    else sections.push({ label, items: [item] });
  }
  return sections;
}
