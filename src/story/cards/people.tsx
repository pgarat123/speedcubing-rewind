import { useTranslation } from 'react-i18next';
import { YEAR } from '../../config';
import type { CardSpec, SeniorityFact } from '../build';
import { CardFrame, CountUp, Eyebrow, Hero, Reveal, ScrollList, Spacer, Stagger, THEMES, type ChromeProps } from '../CardFrame';
import { useFmt, type Fmt } from '../fmt';
import type { TFunction } from 'i18next';

type Props<K extends CardSpec['id']> = { card: Extract<CardSpec, { id: K }>; chrome: ChromeProps };

function factText(t: TFunction, f: Fmt, x: SeniorityFact): string {
  // Records en centièmes, comme les résultats WCA.
  const wr = (v: number) => f.wca('333', v, 'single');
  switch (x.key) {
    case 'unborn':
    case 'notYet':
      return t(`cards.seniority.fact.${x.key}`, { name: x.name, value: wr(x.value) });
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
  const theme = THEMES.graphite;
  const fresh = s.seasons === 1;
  return (
    <CardFrame theme={theme} chrome={chrome}>
      <Eyebrow>
        <span style={{ color: theme.accent }}>{t('cards.seniority.eyebrow')}</span>
      </Eyebrow>
      <Reveal step={1} className="mt-1">
        <Hero size={140} style={{ color: theme.accent }}>
          {fresh ? t('cards.seniority.firstBig') : <CountUp value={s.seasons} format={(v) => String(Math.round(v))} />}
        </Hero>
        <p className="mt-1 text-[26px] leading-[1.05] font-extrabold [font-stretch:110%]">{t(fresh ? 'cards.seniority.firstLabel' : 'cards.seniority.label', { count: s.seasons })}</p>
      </Reveal>
      <Reveal step={2}>
        <p className="mt-3 text-[17px] leading-[1.3] font-bold">
          {s.first ? t('cards.seniority.since', { name: s.first.name, date: f.date(s.first.date) }) : t('cards.seniority.sinceYear', { year: s.startYear })}
        </p>
        {s.cmp && (
          <p className="mt-2 text-[15px] leading-[1.35] font-semibold" style={{ color: theme.quiet }}>
            {t('cards.seniority.cmp', { mean: f.dec(s.cmp.mean), year: YEAR })}{' '}
            {s.cmp.below >= 0.01 && <b className="text-paper">{t('cards.seniority.before', { pct: f.pct(s.cmp.below) })}</b>}
          </p>
        )}
      </Reveal>
      <Spacer />
      {s.facts.length > 0 && (
        <Reveal step={3} className="mt-4">
          <p className="mb-2 text-xs font-bold tracking-[0.1em]" style={{ color: theme.quiet }}>{t(fresh ? 'cards.seniority.factsFresh' : 'cards.seniority.facts')}</p>
          <div className="flex flex-col gap-2">
            {s.facts.map((x, i) => (
              <Stagger key={x.key} i={i} step={3} gap={0.5} className="rounded-2xl bg-ink px-3.5 py-2.5 text-[14px] leading-[1.35] font-semibold">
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
  const theme = THEMES.record;
  const always = c.always.slice(0, 3).map((p) => p.name);
  const extra = c.always.length - always.length;
  return (
    <CardFrame theme={theme} chrome={chrome}>
      <Eyebrow>{t('cards.community.eyebrow')}</Eyebrow>
      <Reveal step={1} className="mt-1">
        <Hero size={150}><CountUp value={c.met} format={(v) => f.int(Math.round(v))} duration={1800} /></Hero>
        <p className="mt-1 text-[28px] leading-[1.05] font-extrabold [font-stretch:110%]">
          {t('cards.community.met', { count: c.met })}
          {c.countries > 1 && <> {t('cards.community.countries', { count: c.countries })}</>}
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
