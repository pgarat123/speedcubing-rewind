import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { EVENTS, isEventId } from '../lib/events';
import { formatMs, formatWcaResult } from '../lib/format';

/** Formatage dépendant de la langue, partagé par les écrans et les cartes. */
export function useFmt() {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === 'fr' ? 'fr-FR' : 'en-US';
  return useMemo(() => {
    const nf = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
    const pf = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 });
    const month = new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' });
    const dayMonth = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', timeZone: 'UTC' });
    const weekday = new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' });
    const weekdayNarrow = new Intl.DateTimeFormat(locale, { weekday: 'narrow', timeZone: 'UTC' });
    const ordinalRules = new Intl.PluralRules(locale, { type: 'ordinal' });
    // 2024-01-01 est un lundi : base pour nommer les jours (index 0 = lundi).
    const mondayUtc = Date.UTC(2024, 0, 1);
    return {
      locale,
      int: (n: number) => nf.format(n),
      pct: (share: number) => pf.format(share),
      /** "29 h" au-delà de 10 h, sinon "8 h 52 min". */
      duration: (ms: number) => {
        const totalMin = Math.round(ms / 60_000);
        const h = Math.floor(totalMin / 60);
        const m = totalMin % 60;
        if (h >= 10) return t('common.hours', { h: Math.round(ms / 3.6e6) });
        if (h === 0) return t('common.minutes', { m });
        return m ? t('common.hoursMinutes', { h, m }) : t('common.hours', { h });
      },
      hoursOnly: (ms: number) => Math.round(ms / 3.6e6),
      time: (ms: number | null) => formatMs(ms),
      wca: (event: string, value: number, kind: 'single' | 'average') => formatWcaResult(event, value, kind),
      event: (id: string) => (isEventId(id) ? EVENTS[id].short : id),
      month: (m: number) => month.format(Date.UTC(2024, m, 15)),
      date: (iso: string) => dayMonth.format(Date.parse(`${iso}T12:00:00Z`)),
      monthOf: (iso: string) => month.format(Date.parse(`${iso}T12:00:00Z`)),
      weekday: (i: number) => weekday.format(mondayUtc + i * 86_400_000),
      weekdayShort: (i: number) => weekdayNarrow.format(mondayUtc + i * 86_400_000),
      ordinal: (n: number) => {
        if (locale.startsWith('fr')) return n === 1 ? '1er' : `${n}e`;
        const suffix = { one: 'st', two: 'nd', few: 'rd', other: 'th', zero: 'th', many: 'th' }[ordinalRules.select(n)];
        return `${n}${suffix}`;
      },
      /**
       * Part du classement mondial : "21 %" au-dessus de 1 %, puis "0,4 %",
       * puis "0,05 %", pour que le sommet ne s'affiche jamais "0 %".
       */
      top: (share: number) => {
        if (share >= 0.01) return pf.format(Math.ceil(share * 100) / 100);
        const digits = share >= 0.001 ? 1 : 2;
        const step = 10 ** (digits + 2);
        const rounded = Math.ceil(share * step) / step;
        if (rounded >= 0.01) return pf.format(rounded);
        return new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: digits, minimumFractionDigits: digits }).format(rounded);
      },
      /** Liste naturelle : "mars et mai" / "March and May". */
      list: (items: string[]) => new Intl.ListFormat(locale, { type: 'conjunction' }).format(items),
    };
  }, [locale, t]);
}

export type Fmt = ReturnType<typeof useFmt>;
