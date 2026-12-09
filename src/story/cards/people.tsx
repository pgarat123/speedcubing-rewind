import { useTranslation } from 'react-i18next';
import { YEAR } from '../../config';
import type { CardSpec, SeniorityFact } from '../build';
import { CardFrame, CountUp, Eyebrow, Hero, Reveal, ScrollList, Spacer, Stagger, THEMES, useCardTheme, type ChromeProps } from '../CardFrame';
import { useFmt, type Fmt } from '../fmt';
import type { TFunction } from 'i18next';
import { isRoundSeniority } from '../eggs';
import { EggStamp } from './eggs';

type Props<K extends CardSpec['id']> = { card: Extract<CardSpec, { id: K }>; chrome: ChromeProps };

function factText(t: TFunction, f: Fmt, x: SeniorityFact): string {
  // Records en centièmes, comme les résultats WCA.
  const wr = (v: number) => f.wca('333', v, 'single');
  switch (x.key) {
    case 'unborn':
    case 'notYet':
      return t(`cards.seniority.fact.${x.key}`, { name: x.name });
    case 'wr':
      return t('cards.seniority.fact.wr', { value: wr(x.value), name: x.name, now: wr(x.now) });
    case 'scene':
      return t('cards.seniority.fact.scene', { year: x.year, comps: f.int(x.comps), people: f.int(x.people), now: YEAR, compsNow: f.int(x.compsNow), peopleNow: f.int(x.peopleNow) });
    case 'newcomer':
      return t('cards.seniority.fact.newcomer', { pct: f.pct(x.share), year: YEAR });
    case 'wrFell':
      return t('cards.seniority.fact.wrFell', { value: wr(x.value), name: x.name });
  }
}

export function SeniorityCard({ card, chrome }: Props<'seniority'>) {
  const { t } = useTranslation();
  const f = useFmt();
  const s = card.seniority;
  const theme = useCardTheme(THEMES.graphite);
  const fresh = s.seasons === 1;
  return (
    <CardFrame theme={theme} chrome={chrome}>
      <Eyebrow>
        <span style={{ color: theme.accent }}>{t('cards.seniority.eyebrow')}</span>
      </Eyebrow>
      <Reveal step={1} className="mt-1">
        <Hero size={170} style={{ color: theme.accent }}>
          {fresh ? t('cards.seniority.firstBig') : <CountUp value={s.seasons} format={(v) => String(Math.round(v))} />}
        </Hero>
        <p className="mt-1 text-[28px] leading-[1.05] font-extrabold [font-stretch:110%]">{t(fresh ? 'cards.seniority.firstLabel' : 'cards.seniority.label', { count: s.seasons })}</p>
      </Reveal>
      {isRoundSeniority(s.seasons) && <EggStamp>{t('eggs.seniority', { n: s.seasons })}</EggStamp>}
      <Reveal step={2}>
        <p className="mt-3 text-[17px] leading-[1.3] font-bold">
          {s.first ? t('cards.seniority.since', { name: s.first.name, date: f.date(s.first.date) }) : t('cards.seniority.sinceYear', { year: s.startYear })}
        </p>
      </Reveal>
      <Spacer />
      {s.facts.length > 0 && (
        <Reveal step={3} className="mt-4">
          <p className="mb-2 text-xs font-bold tracking-[0.1em]" style={{ color: theme.quiet }}>{t(fresh ? 'cards.seniority.factsFresh' : 'cards.seniority.facts')}</p>
          <div className="flex flex-col gap-2">
            {s.facts.map((x, i) => (
              <Stagger key={x.key} i={i} step={3} gap={0.5} className="rounded-2xl bg-ink px-3.5 py-2.5 text-[14px] leading-[1.35] font-semibold text-paper">
                {factText(t, f, x)}
              </Stagger>
            ))}
          </div>
        </Reveal>
      )}
    </CardFrame>
  );
}

export function CommunityCard({ card, chrome }: Props<'community'>) {
  const { t } = useTranslation();
  const f = useFmt();
  const c = card.community;
  const theme = useCardTheme(THEMES.record);
  const always = c.always.slice(0, 3).map((p) => p.name);
  const extra = c.always.length - always.length;
  return (
    <CardFrame theme={theme} chrome={chrome}>
      <Eyebrow>{t('cards.community.eyebrow')}</Eyebrow>
      <Reveal step={1} className="mt-1">
        <Hero size={150}><CountUp value={c.met} format={(v) => f.int(Math.round(v))} duration={1800} /></Hero>
        {/* Plus petit que les autres cartes : la phrase tient sur deux lignes. */}
        <p className="mt-1 text-[22px] leading-[1.15] font-extrabold">
          {t('cards.community.met', { count: c.met })}
          {c.countries > 1 && <>, {t('cards.community.countries', { count: c.countries, n: f.int(c.countries) })}</>}
        </p>
      </Reveal>
      <Reveal step={2}>
        {c.repeat > 0 && <p className="mt-3 text-[18px] leading-[1.3] font-bold">{t('cards.community.repeat', { count: c.repeat, n: f.int(c.repeat) })}</p>}
      </Reveal>
      {c.partners.length > 0 && (
        <Reveal step={3} className="mt-5 flex min-h-0 flex-1 flex-col">
          <p className="mb-1 text-xs font-bold tracking-[0.1em]" style={{ color: theme.quiet }}>{t('cards.community.partners')}</p>
          <ScrollList className="flex-1" fade={theme.bg}>
            <div className="flex flex-col pb-1">
              {c.partners.map((p, i) => (
                <Stagger key={p.wcaId} i={i} step={3} className="flex items-baseline justify-between gap-3 border-b-[1.5px] border-[rgba(15,15,18,.2)] py-2.5">
                  <span className="truncate text-[16px] font-extrabold">{p.name}</span>
                  <span className="shrink-0 font-mono text-[13px] font-bold">{t('cards.community.shared', { n: p.shared, total: c.competitions })}</span>
                </Stagger>
              ))}
            </div>
          </ScrollList>
        </Reveal>
      )}
      {c.partners.length === 0 && <Spacer />}
      {always.length > 0 && (
        <p className="mt-3 mb-0 text-[15px] leading-[1.35] font-bold">
          {t('cards.community.always', { count: c.always.length, names: f.list(extra > 0 ? [...always, t('cards.community.others', { count: extra })] : always), total: c.competitions })}
        </p>
      )}
    </CardFrame>
  );
}

/** Années pleines entre une date (YYYY-MM-DD) et aujourd'hui. */
export function yearsSince(iso: string, now = new Date()): number {
  const d = new Date(`${iso}T12:00:00Z`);
  let y = now.getUTCFullYear() - d.getUTCFullYear();
  if (now.getUTCMonth() < d.getUTCMonth() || (now.getUTCMonth() === d.getUTCMonth() && now.getUTCDate() < d.getUTCDate())) y--;
  return Math.max(0, y);
}

/** Mois pleins entre une date (YYYY-MM-DD) et aujourd'hui. */
export function monthsSince(iso: string, now = new Date()): number {
  const d = new Date(`${iso}T12:00:00Z`);
  let m = (now.getUTCFullYear() - d.getUTCFullYear()) * 12 + now.getUTCMonth() - d.getUTCMonth();
  if (now.getUTCDate() < d.getUTCDate()) m--;
  return Math.max(0, m);
}

export function OldestPrCard({ card, chrome }: Props<'oldestPr'>) {
  const { t } = useTranslation();
  const f = useFmt();
  const p = card.pr;
  const theme = useCardTheme(THEMES.graphite);
  const years = yearsSince(p.competition.date);
  // Date inconnue (compétition introuvable) : seulement l'année.
  const exact = !p.competition.date.endsWith('-01-01') || p.competition.name !== p.competition.id;
  const kind = t(`common.${p.kind}`);
  const value = f.wca(p.event, p.value, p.kind);
  const gap = p.thisYearBest !== null ? p.thisYearBest - p.value : null;
  return (
    <CardFrame theme={THEMES.graphite} chrome={chrome}>
      <Eyebrow>
        <span style={{ color: theme.accent }}>{t('cards.oldestPr.eyebrow')}</span>
      </Eyebrow>
      <Reveal step={1} className="mt-1">
        <Hero size={150} style={{ color: theme.accent }}>
          {years >= 1 ? t('cards.oldestPr.years', { count: years }) : t('cards.oldestPr.months', { count: Math.max(1, monthsSince(p.competition.date)) })}
        </Hero>
        <p className="mt-2 text-[26px] leading-[1.08] font-extrabold [font-stretch:110%]">{t('cards.oldestPr.label', { event: f.event(p.event), kind })}</p>
      </Reveal>
      <Reveal step={2}>
        <p className="mt-5 font-mono text-[44px] leading-none font-bold tracking-[-0.03em]">{value}</p>
        <p className="mt-2 text-[16px] leading-[1.35] font-semibold">
          {exact ? t('cards.oldestPr.set', { comp: p.competition.name, date: f.fullDate(p.competition.date) }) : t('cards.oldestPr.setYear', { year: p.competition.date.slice(0, 4) })}
        </p>
      </Reveal>
      <Spacer />
      <Reveal step={3}>
        <p className="m-0 rounded-[14px] bg-ink px-4 py-3.5 text-base leading-[1.35] font-semibold">
          {gap !== null && p.thisYearBest !== null
            ? t('cards.oldestPr.close', { year: card.year, best: f.wca(p.event, p.thisYearBest, p.kind), gap: f.wca(p.event, gap, p.kind) })
            : t('cards.oldestPr.none', { year: card.year, next: card.year + 1 })}
        </p>
      </Reveal>
    </CardFrame>
  );
}

/** Pas de compétition dans l'année : la dernière, et la carrière. */
export function OffYearCard({ card, chrome }: Props<'offYear'>) {
  const { t } = useTranslation();
  const f = useFmt();
  const theme = useCardTheme(THEMES.graphite);
  const ago = card.last ? yearsSince(card.last.date) : 0;
  return (
    <CardFrame theme={THEMES.graphite} chrome={chrome}>
      <Eyebrow>
        <span style={{ color: theme.accent }}>{t('cards.offYear.eyebrow', { year: card.year })}</span>
      </Eyebrow>
      <Reveal step={1}>
        <p className="mt-3 text-[56px] leading-[.92] font-black tracking-[-0.03em] [font-stretch:125%]" style={{ color: theme.accent }}>{t('cards.offYear.title')}</p>
        <p className="mt-4 text-[22px] leading-[1.2] font-bold">{t('cards.offYear.none', { year: card.year })}</p>
      </Reveal>
      {card.last && (
        <Reveal step={2}>
          <p className="mt-5 text-[17px] leading-[1.35] font-semibold">
            {ago >= 1 ? t('cards.offYear.last', { name: card.last.name, date: f.fullDate(card.last.date), count: ago }) : t('cards.offYear.lastRecent', { name: card.last.name, date: f.fullDate(card.last.date) })}
          </p>
        </Reveal>
      )}
      <Spacer />
      <Reveal step={3}>
        <p className="m-0 rounded-[14px] bg-ink px-4 py-3.5 text-base leading-[1.35] font-semibold">
          {t('cards.offYear.career', {
            // Chaque nombre s'accorde (1 médaille, 1 record) ; médailles et records seulement s'il y en a.
            list: f.list([
              t('cards.offYear.careerComps', { count: card.comps }),
              ...(card.medals > 0 ? [t('cards.offYear.careerMedals', { count: card.medals })] : []),
              ...(card.records > 0 ? [t('cards.offYear.careerRecords', { count: card.records })] : []),
            ]),
          })}
        </p>
        <p className="mt-3 mb-0 text-[15px] font-bold">{t('cards.offYear.next', { next: card.year + 1 })}</p>
      </Reveal>
    </CardFrame>
  );
}
