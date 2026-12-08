import { createContext, useContext, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { EVENTS, isEventId } from '../lib/events';
import { formatMs, formatWcaResult } from '../lib/format';

/**
 * Genre WCA de la personne ('m', 'f', 'o') : sert de contexte i18next pour
 * accorder les rares mots genrés (organisateur, délégué, polyvalent).
 * Sans genre connu ou pour 'o', on garde la forme inclusive.
 */
export const GenderCtx = createContext<string | undefined>(undefined);

/** Nombre formaté avec le séparateur de milliers de la locale, mais toujours un point décimal (comme les temps). */
function dotDecimal(nf: Intl.NumberFormat, n: number): string {
  return nf
    .formatToParts(n)
    .map((p) => (p.type === 'decimal' ? '.' : p.value))
    .join('');
}

/** Formatage dépendant de la langue, partagé par les écrans et les cartes. */
export function useFmt() {
  const { t, i18n } = useTranslation();
  const gender = useContext(GenderCtx);
  const locale = i18n.language === 'fr' ? 'fr-FR' : 'en-US';
  return useMemo(() => {
    const nf = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
    const pfRaw = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 });
    const pf = { format: (n: number) => dotDecimal(pfRaw, n) };
    const month = new Intl.DateTimeFormat(locale, { month: 'long', timeZone: 'UTC' });
    const dayMonth = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', timeZone: 'UTC' });
    const dayMonthYear = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
    const weekday = new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' });
    // Heure locale du navigateur, comme les stats d'entraînement.
    const dayDateLocal = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' });
    const clockLocal = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' });
    const weekdayNarrow = new Intl.DateTimeFormat(locale, { weekday: 'narrow', timeZone: 'UTC' });
    const ordinalRules = new Intl.PluralRules(locale, { type: 'ordinal' });
    // 2024-01-01 est un lundi : base pour nommer les jours (index 0 = lundi).
    const mondayUtc = Date.UTC(2024, 0, 1);
    return {
      locale,
      /** Contexte i18next du genre : 'm', 'f', ou undefined (forme inclusive). */
      g: gender === 'm' || gender === 'f' ? gender : undefined,
      int: (n: number) => nf.format(n),
      /** Décimal avec point : "4.7", "1 234.5". */
      dec: (n: number, digits = 1) => dotDecimal(new Intl.NumberFormat(locale, { maximumFractionDigits: digits }), n),
      pct: (share: number) => pf.format(share),
      /**
       * Part arrondie vers le bas, pour « plus que X % » : 99.6 % ne doit pas
       * devenir 100 %, impossible puisqu'on compte parmi les autres. Une
       * décimale au-delà de 99 % (« 99.6 % »).
       */
      pctBelow: (share: number) => {
        if (share >= 1) return pf.format(1);
        const fine = share >= 0.99;
        // Le petit epsilon évite 0.29 × 100 = 28.999… → 28.
        const v = fine ? Math.floor(share * 1000 + 1e-9) / 1000 : Math.floor(share * 100 + 1e-9) / 100;
        return dotDecimal(new Intl.NumberFormat(locale, { style: 'percent', minimumFractionDigits: fine ? 1 : 0, maximumFractionDigits: fine ? 1 : 0 }), v);
      },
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
      /** "12 mars 2019" */
      fullDate: (iso: string) => dayMonthYear.format(Date.parse(`${iso}T12:00:00Z`)),
      /** "samedi 14 mars", à partir d'un horodatage (heure locale). */
      dayDate: (ts: number) => dayDateLocal.format(ts),
      /** "14:05" / "2:05 PM" (heure locale). */
      clock: (ts: number) => clockLocal.format(ts),
      monthOf: (iso: string) => month.format(Date.parse(`${iso}T12:00:00Z`)),
      weekday: (i: number) => weekday.format(mondayUtc + i * 86_400_000),
      weekdayShort: (i: number) => weekdayNarrow.format(mondayUtc + i * 86_400_000),
      ordinal: (n: number) => {
        if (locale.startsWith('fr')) return n === 1 ? '1er' : `${n}e`;
        const suffix = { one: 'st', two: 'nd', few: 'rd', other: 'th', zero: 'th', many: 'th' }[ordinalRules.select(n)];
        return `${n}${suffix}`;
      },
      /**
       * Part du classement mondial : "21 %" au-dessus de 1 %, puis "0.4 %",
       * puis "0.05 %", pour que le sommet ne s'affiche jamais "0 %".
       */
      top: (share: number) => {
        if (share >= 0.01) return pf.format(Math.ceil(share * 100) / 100);
        const digits = share >= 0.001 ? 1 : 2;
        const step = 10 ** (digits + 2);
        const rounded = Math.ceil(share * step) / step;
        if (rounded >= 0.01) return pf.format(rounded);
        return dotDecimal(new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: digits, minimumFractionDigits: digits }), rounded);
      },
      /** Liste naturelle : "mars et mai" / "March and May". */
      list: (items: string[]) => new Intl.ListFormat(locale, { type: 'conjunction' }).format(items),
    };
  }, [locale, t, gender]);
}

export type Fmt = ReturnType<typeof useFmt>;
