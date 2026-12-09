import { Trans, useTranslation } from 'react-i18next';
import type { TimeGroup } from '../../lib/stats/training';
import { useApp } from '../../state/app';
import type { CardSpec } from '../build';
import { motion } from 'motion/react';
import { STICKER_SHADOW } from '../CubeScene';
import { CardFrame, CountUp, FitTitle, stepDelay, Stagger, cleanName, Eyebrow, Hero, Reveal, ScrollList, Spacer, THEMES, useCardTheme, type ChromeProps } from '../CardFrame';
import { useFmt } from '../fmt';
import { firstFunny } from '../eggs';
import { bigOrdinal, EggStamp, FunnyLine } from './eggs';

type Props<K extends CardSpec['id']> = { card: Extract<CardSpec, { id: K }>; chrome: ChromeProps };

const SPLIT_COLORS = ['#FF8A1F', '#FFD23F', '#F6F4EE', '#2457E6', '#21C16B'];
const REST_COLOR = '#4A4A54';

/** Paire la plus parlante : un groupe avec moins de solves mais plus de temps qu'un autre. */
function contrastPair(groups: readonly TimeGroup[]): [TimeGroup, TimeGroup] | null {
  const events = groups.filter((g) => g.kind === 'event');
  let best: [TimeGroup, TimeGroup] | null = null;
  let ratio = 1.5;
  for (const a of events) {
    for (const b of events) {
      if (a.chronoMs > b.chronoMs && a.solves < b.solves && b.solves / a.solves > ratio) {
        ratio = b.solves / a.solves;
        best = [a, b];
      }
    }
  }
  return best;
}

export function TrainingCard({ card, chrome }: Props<'training'>) {
  const { t } = useTranslation();
  const f = useFmt();
  const tr = card.training;
  const top = tr.groups.slice(0, 5);
  const rest = tr.groups.slice(5);
  const restShare = rest.reduce((s, g) => s + g.share, 0);
  const restSolves = rest.reduce((s, g) => s + g.solves, 0);
  const pair = contrastPair(tr.groups);
  const label = (g: TimeGroup) => (g.kind === 'event' ? g.label : cleanName(g.label));
  const theme = useCardTheme(THEMES.inkTime);
  // Pas de segment de la couleur du fond : il disparaîtrait.
  const split = [...SPLIT_COLORS.filter((c) => c !== theme.bg), '#0F0F12'];
  const segments = [
    ...top.map((g, i) => ({ key: g.key, color: split[i]!, share: g.share, name: label(g), detail: g.kind === 'drill' ? t('cards.training.drillSolves', { count: g.solves }) : t('sessions.solves', { count: g.solves }) })),
    ...(rest.length ? [{ key: 'rest', color: REST_COLOR, share: restShare, name: t('cards.training.rest'), detail: t('sessions.solves', { count: restSolves }) }] : []),
  ];

  return (
    <CardFrame theme={THEMES.inkTime} chrome={chrome}>
      <Eyebrow>{t('cards.training.eyebrow')}</Eyebrow>
      <Reveal step={1} className="mt-2.5">
        <Hero size={116} style={{ color: theme.accent }}><CountUp value={tr.practiceMs} format={(v) => (v >= tr.practiceMs ? f.duration(v) : t('common.hours', { h: Math.round(v / 3.6e6) }))} /></Hero>
      </Reveal>
      <Reveal step={2}>
        <p className="mt-4 text-[21px] leading-[1.2] font-bold">{t('cards.training.sub', { count: tr.sittings, n: f.int(tr.sittings), chrono: f.duration(tr.chronoMs.total) })}</p>
      </Reveal>
      {tr.solveMilestone && <EggStamp>{t('eggs.solves', { nth: bigOrdinal(f, tr.solveMilestone.count), date: f.dayDate(tr.solveMilestone.timestamp) })}</EggStamp>}

      <Reveal step={3}>
        <p className="mt-[30px] mb-2.5 text-xs font-bold tracking-[0.1em] text-quiet">{t('cards.training.split')}</p>
        <div role="img" aria-label={segments.map((s) => `${s.name} ${f.pct(s.share)}`).join(', ')} className="flex gap-[3px]">
          {segments.map((s) => (
            <div key={s.key} className="h-14 rounded-[9px]" style={{ flex: Math.max(s.share, 0.015), background: s.color }} />
          ))}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
          {segments.map((s) => (
            <div key={s.key} className="flex min-w-0 items-center gap-2.5">
              <i className="size-3.5 shrink-0 rounded" style={{ background: s.color }} />
              <div className="min-w-0">
                <b className="block truncate text-sm font-bold">
                  {s.name} · {f.pct(s.share)}
                </b>
                <span className="block text-xs text-quiet">{s.detail}</span>
              </div>
            </div>
          ))}
        </div>
      </Reveal>

      <Spacer />
      <Reveal step={4}>
        <p className="m-0 rounded-[14px] bg-graphite px-4 py-3.5 text-base leading-[1.35] font-semibold text-paper">
          {pair
            ? t('cards.training.compare', { count: pair[0].solves, a: f.int(pair[0].solves), ea: pair[0].label, b: f.int(pair[1].solves), eb: pair[1].label })
            : t('cards.training.favorite', { label: label(tr.groups[0]!), pct: f.pct(tr.groups[0]!.share) })}
        </p>
        <p className="mt-2.5 mb-0 text-[11px] leading-[1.4] text-quiet">{t('cards.training.foot')}</p>
      </Reveal>
    </CardFrame>
  );
}

export function InviteCard({ chrome }: Props<'invite'>) {
  const { t } = useTranslation();
  const { go } = useApp();
  return (
    <CardFrame theme={THEMES.inkTime} chrome={chrome}>
      <Eyebrow>{t('cards.invite.eyebrow')}</Eyebrow>
      <Reveal step={1}>
        <p className="mt-4 text-[60px] leading-[.92] font-black tracking-[-0.03em] [font-stretch:125%]">{t('cards.invite.title')}</p>
      </Reveal>
      <Reveal step={2}>
        <p className="mt-5 text-[20px] leading-[1.3] font-semibold">{t('cards.invite.text')}</p>
      </Reveal>
      <Spacer />
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          go('depot');
        }}
        className="flex h-14 cursor-pointer items-center justify-center rounded-[14px] bg-ink text-[17px] font-extrabold text-paper"
      >
        {t('cards.invite.button')}
      </button>
    </CardFrame>
  );
}

const HEAT = ['#1E1E24', '#143C28', '#18683E', '#1D9455', '#21C16B'];
/**
 * Niveaux de la heatmap sur une case colorée : la couleur du texte, de plus
 * en plus franche (le vert sur fond noir d'origine jurait sur le rouge).
 */
function heatScale(fg: string, dark: boolean): string[] {
  if (dark) return HEAT;
  const [r, g, b] = fg === '#F6F4EE' ? [246, 244, 238] : [15, 15, 18];
  return [0.1, 0.28, 0.48, 0.7, 1].map((a) => `rgba(${r}, ${g}, ${b}, ${a})`);
}

export function WhenCard({ card, chrome }: Props<'when'>) {
  const { t } = useTranslation();
  const f = useFmt();
  const a = card.training.activity;
  const period = a.dominantPeriod ?? 'evening';
  // "22 h - minuit" quand c'est l'essentiel de la nuit, comme sur la maquette.
  const useLate = period === 'night' && a.lateEveningShare >= a.periodShare.night * 0.6;
  const share = useLate ? a.lateEveningShare : a.periodShare[period];
  const range = useLate ? 'late' : period;
  const max = Math.max(1, ...a.heatmap.flat());
  const level = (v: number) => (v === 0 ? 0 : Math.min(4, Math.ceil((v / max) * 4)));
  const fav = a.favoriteWeekday ?? 0;
  const theme = useCardTheme(THEMES.inkHabit);
  const heat = heatScale(theme.fg, theme === THEMES.inkHabit);

  return (
    <CardFrame theme={THEMES.inkHabit} chrome={chrome}>
      <Eyebrow>{t('cards.when.eyebrow')}</Eyebrow>
      <Reveal step={1}>
        <FitTitle size={60} className="mt-3 leading-[.92] font-black tracking-[-0.03em] [font-stretch:125%]">{t(`cards.when.${period}`)}</FitTitle>
      </Reveal>
      <Reveal step={2}>
        <p className="mt-[18px] text-[22px] leading-[1.2] font-bold">
          <Trans i18nKey="cards.when.share" values={{ pct: f.pct(share), range: t(`cards.when.range.${range}`) }} components={[<span style={{ color: theme.accent }} key="0" />]} />
        </p>
      </Reveal>

      <Reveal step={3} className="mt-9 flex flex-col gap-[3px]">
        <div role="img" aria-label={t('cards.when.aria')} className="flex flex-col gap-[3px]">
          {a.heatmap.map((row, d) => (
            <div key={d} className="flex items-center gap-1.5">
              <span className="w-4 text-[11px] leading-[13px] font-bold text-quiet uppercase">{f.weekdayShort(d)}</span>
              <div className="grid flex-1 grid-cols-24 gap-[2px]">
                {row.map((v, h) => (
                  <div key={h} className="h-[13px] rounded-[3px]" style={{ background: heat[level(v)] }} />
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-1.5 flex gap-1.5">
          <span className="w-4" />
          <div className="relative h-3 flex-1 text-[11px] text-quiet">
            {[0, 6, 12, 18, 22].map((h) => (
              <span key={h} className={`absolute whitespace-nowrap ${h === 22 && period === 'night' ? 'font-extrabold' : ''}`} style={{ left: `${(h / 24) * 100}%`, color: h === 22 && period === 'night' ? theme.accent : undefined }}>
                {f.locale.startsWith('fr') ? `${h} h` : `${h === 0 ? 12 : h > 12 ? h - 12 : h}${h < 12 ? 'am' : 'pm'}`}
              </span>
            ))}
          </div>
        </div>
      </Reveal>

      <Reveal step={3} className="mt-[18px] flex items-center gap-1 text-[11px] text-quiet">
        <span className="mr-1">{t('cards.when.less')}</span>
        {heat.map((c) => (
          <span key={c} className="size-[13px] rounded-[3px]" style={{ background: c }} />
        ))}
        <span className="ml-1">{t('cards.when.more')}</span>
      </Reveal>

      <Spacer />
      <Reveal step={4}>
        <p className="m-0 rounded-[14px] bg-graphite px-[18px] py-4 text-[17px] leading-[1.35] font-semibold text-paper">
          {t('cards.when.favorite', { day: f.weekday(fav), count: a.perWeekday[fav] ?? 0 })}
        </p>
      </Reveal>
    </CardFrame>
  );
}

export function ProgressCard({ card, chrome }: Props<'progress'>) {
  const { t } = useTranslation();
  const f = useFmt();
  const e = card.stats;
  const n = e.ao100 ? 100 : e.ao12 ? 12 : 5;
  const bestAvg = n === 100 ? e.ao100 : n === 12 ? e.ao12 : e.ao5;
  const months = e.monthlyMean.map((v, m) => ({ m, v })).filter((x): x is { m: number; v: number } => x.v !== null);
  const first = months[0];
  const last = months[months.length - 1];

  // PB maison en millisecondes : le temps affiché, en centièmes, pour les blagues.
  const homePbs: { event: string; value: number; ms: number; label: string }[] = [];
  for (const [k, ms] of [['single', e.single], ['ao5', e.ao5], ['ao12', e.ao12], ['ao100', e.ao100]] as [string, number | null][]) {
    if (ms !== null) homePbs.push({ event: e.event, value: Math.round(ms / 10), ms, label: k === 'single' ? t('common.single') : k });
  }
  const funny = firstFunny(homePbs);
  const pbs: [string, number | null][] = [
    [t('common.single'), e.single],
    ['ao5', e.ao5],
    ['ao12', e.ao12],
    ['ao100', e.ao100],
  ];

  return (
    <CardFrame theme={THEMES.habit} chrome={chrome}>
      <Eyebrow>{t('cards.progress.eyebrow')}</Eyebrow>
      <Reveal step={1} className="mt-3">
        {/* Le temps descend jusqu'au PB, comme un chrono qui s'améliore. */}
        <Hero size={104} mono>{bestAvg === null ? '–' : <CountUp value={bestAvg} from={bestAvg * 1.6} duration={1600} format={(v) => f.time(v)} />}</Hero>
      </Reveal>
      <Reveal step={2}>
        <p className="mt-3 text-[24px] leading-[1.15] font-extrabold [font-stretch:110%]">{t('cards.progress.best', { n, event: f.event(e.event) })}</p>
      </Reveal>

      <Reveal step={3} className="mt-6">
        <p className="mb-2 text-xs font-bold tracking-[0.1em] text-quiet">{t('cards.progress.bests')}</p>
        <div className="grid grid-cols-4 gap-2">
          {pbs.map(([k, v], i) => (
            <Stagger key={k} i={i} step={3} gap={0.3} className="rounded-xl bg-ink px-2.5 py-2.5 text-paper">
              <div className="text-[11px] font-bold text-quiet">{k}</div>
              <div className="mt-0.5 font-mono text-[17px] font-bold">{v === null ? '–' : <CountUp value={v} from={v * 1.6} step={3 + i * 1.5} duration={1300} format={(x) => f.time(x)} />}</div>
            </Stagger>
          ))}
        </div>
      </Reveal>

      {funny && <FunnyLine funny={funny.funny} event={e.event} value={f.time(funny.ms)} kind={funny.label} />}
      <Spacer />
      {first && last && first !== last && last.v < first.v && (
        <Reveal step={4}>
          <p className="m-0 rounded-[14px] bg-ink px-4 py-3.5 text-base leading-[1.35] font-semibold text-paper">
            {t('cards.progress.delta', { from: f.time(first.v), m1: f.month(first.m), to: f.time(last.v), m2: f.month(last.m) })}
          </p>
        </Reveal>
      )}
    </CardFrame>
  );
}

/** Arrondit vers le haut à 1, 2 ou 5 × 10^k : « 1 case = 200 solves » plutôt que 185. */
export function niceUnit(x: number): number {
  if (x <= 1) return 1;
  const p = 10 ** Math.floor(Math.log10(x));
  return [1, 2, 5, 10].map((m) => m * p).find((v) => v >= x)!;
}

export function MonthCard({ card, chrome }: Props<'month'>) {
  const { t } = useTranslation();
  const f = useFmt();
  const a = card.training.activity;
  const month = a.perMonth.reduce((best, v, i) => (v > a.perMonth[best]! ? i : best), 0);
  const max = Math.max(1, ...a.perMonth);
  const day = a.busiestDay;
  const dayInMonth = day && Number(day.date.slice(5, 7)) - 1 === month;
  const name = f.month(month);
  const theme = useCardTheme(THEMES.time);
  // Le mois en tête ressort en blanc, ou en noir sur une case blanche.
  const peak = theme.bg === '#F6F4EE' ? '#FF4D3D' : '#F6F4EE';
  const unit = niceUnit(max / 8);
  const bar = theme.fg === '#F6F4EE' ? 'rgba(15,15,18,.55)' : '#0F0F12';

  return (
    <CardFrame theme={THEMES.time} chrome={chrome}>
      <Eyebrow>{t('cards.month.eyebrow')}</Eyebrow>
      <Reveal step={1} className="mt-3">
        <Hero size={96}>{name.charAt(0).toUpperCase() + name.slice(1)}</Hero>
      </Reveal>
      <Reveal step={2}>
        <p className="mt-4 text-[22px] leading-[1.2] font-bold">
          {dayInMonth
            ? t('cards.month.solves', { n: f.int(a.perMonth[month]!), day: f.int(day.solves), date: f.date(day.date), d: Number(day.date.slice(8, 10)) })
            : t('cards.month.solvesOnly', { n: f.int(a.perMonth[month]!) })}
        </p>
        {day && !dayInMonth && <p className="mt-2 text-[17px] leading-[1.35] font-semibold">{t('cards.month.record', { n: f.int(day.solves), date: f.date(day.date) })}</p>}
      </Reveal>
      <Spacer />
      <Reveal step={3}>
        {/* Des colonnes de cases du cube : chaque case vaut `unit` solves, le mois en tête en a au plus 8. */}
        <div role="img" aria-label={t('cards.month.aria')} className="flex items-end gap-[5px]">
          {a.perMonth.map((v, i) => (
            <div key={i} className="flex flex-1 flex-col items-stretch gap-1.5">
              <div className="flex flex-col-reverse gap-1">
                {Array.from({ length: v > 0 ? Math.max(1, Math.round(v / unit)) : 0 }, (_, k) => (
                  <motion.div
                    key={k}
                    className="aspect-square rounded-[5px]"
                    style={{ background: i === month ? peak : bar, boxShadow: STICKER_SHADOW }}
                    initial={{ opacity: 0, y: -14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: stepDelay(3) + 0.25 + k * 0.06 + i * 0.02, duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }}
                  />
                ))}
              </div>
              <span className="text-center text-[10px] font-bold uppercase">{f.month(i).charAt(0)}</span>
            </div>
          ))}
        </div>
        <p className="mt-3 mb-0 text-[12px] font-bold text-quiet">{t('cards.month.unit', { n: f.int(unit) })}</p>
      </Reveal>
    </CardFrame>
  );
}

export function DrillsCard({ card, chrome }: Props<'drills'>) {
  const { t } = useTranslation();
  const f = useFmt();
  const tr = card.training;
  const drills = tr.groups.filter((g) => g.kind === 'drill').sort((a, b) => b.solves - a.solves);
  const fav = tr.favoriteDrill!;
  const share = tr.drillSolves / Math.max(1, tr.totalSolves);
  const max = drills[0]?.solves ?? 1;
  const theme = useCardTheme(THEMES.graphite);

  return (
    <CardFrame theme={THEMES.graphite} chrome={chrome}>
      <Eyebrow>{t('cards.drills.eyebrow')}</Eyebrow>
      <Reveal step={1} className="mt-2.5">
        <Hero size={116} style={{ color: theme.accent }}><CountUp value={share} format={(v) => f.pct(v)} /></Hero>
      </Reveal>
      <Reveal step={2}>
        <p className="mt-3 text-[24px] leading-[1.15] font-extrabold [font-stretch:110%]">{t('cards.drills.share')}</p>
        <p className="mt-3 text-[17px] leading-[1.35] font-semibold">{t('cards.drills.main', { n: f.int(fav.solves), name: cleanName(fav.label) })}</p>
      </Reveal>
      <Reveal step={3} className="mt-6 flex min-h-0 flex-1 flex-col">
        <p className="mb-2 text-xs font-bold tracking-[0.1em] text-quiet">{t('cards.drills.list')}</p>
        <ScrollList className="flex-1" fade={theme.bg}>
          <div className="flex flex-col gap-2.5 pb-1">
            {drills.map((d) => (
              <div key={d.key} className="grid grid-cols-[110px_minmax(0,1fr)_auto] items-center gap-3">
                <span className="truncate text-sm font-bold">{cleanName(d.label)}</span>
                <div className="h-3.5 rounded bg-ink">
                  <div className="h-full rounded bg-record" style={{ width: `${Math.max(4, (d.solves / max) * 100)}%` }} />
                </div>
                <span className="w-12 text-right font-mono text-sm">{f.int(d.solves)}</span>
              </div>
            ))}
          </div>
        </ScrollList>
      </Reveal>
    </CardFrame>
  );
}

export function MarathonCard({ card, chrome }: Props<'marathon'>) {
  const { t } = useTranslation();
  const f = useFmt();
  const s = card.sitting;
  const theme = useCardTheme(THEMES.travel);
  const groups = s.groups.slice(0, 4);
  const others = s.groups.slice(4).reduce((n, g) => n + g.solves, 0);
  const max = groups[0]?.solves ?? 1;
  const every = Math.max(1, Math.round(s.durationMs / s.solves / 1000));
  return (
    <CardFrame theme={THEMES.travel} chrome={chrome}>
      <Eyebrow>{t('cards.marathon.eyebrow')}</Eyebrow>
      <Reveal step={1} className="mt-2.5">
        <Hero size={116}><CountUp value={s.durationMs} format={(v) => (v >= s.durationMs ? f.duration(v) : f.duration(Math.round(v / 60_000) * 60_000))} /></Hero>
        <p className="mt-3 text-[24px] leading-[1.15] font-extrabold [font-stretch:110%]">{t('cards.marathon.label', { date: f.dayDate(s.start) })}</p>
      </Reveal>
      <Reveal step={2}>
        <p className="mt-3 text-[17px] leading-[1.35] font-semibold">{t('cards.marathon.span', { from: f.clock(s.start), to: f.clock(s.end), count: s.solves, n: f.int(s.solves) })}</p>
      </Reveal>
      <Reveal step={3} className="mt-6">
        <p className="mb-2 text-xs font-bold tracking-[0.1em]" style={{ color: theme.quiet }}>{t('cards.marathon.list')}</p>
        <div className="flex flex-col gap-2.5">
          {groups.map((g, i) => (
            <Stagger key={g.key} i={i} step={3} gap={0.2} className="grid grid-cols-[110px_minmax(0,1fr)_auto] items-center gap-3">
              <span className="truncate text-sm font-bold">{g.kind === 'event' ? g.label : cleanName(g.label)}</span>
              <div className="h-3.5 rounded bg-[rgba(15,15,18,.22)]">
                <div className="h-full rounded" style={{ width: `${Math.max(4, (g.solves / max) * 100)}%`, background: theme.fg }} />
              </div>
              <span className="w-12 text-right font-mono text-sm">{f.int(g.solves)}</span>
            </Stagger>
          ))}
          {others > 0 && <p className="text-[13px] font-semibold" style={{ color: theme.quiet }}>{t('cards.marathon.others', { count: others, n: f.int(others) })}</p>}
        </div>
      </Reveal>
      <Spacer />
      <Reveal step={4}>
        <p className="m-0 rounded-[14px] bg-ink px-4 py-3.5 text-base leading-[1.35] font-semibold text-paper">
          {t('cards.marathon.pace', { s: every })}
          {s.event && s.meanMs !== null && <> {t('cards.marathon.mean', { event: f.event(s.event), mean: f.time(s.meanMs) })}</>}
        </p>
        <p className="mt-2.5 mb-0 text-[11px] leading-[1.4]" style={{ color: theme.quiet }}>{t('cards.marathon.foot')}</p>
      </Reveal>
    </CardFrame>
  );
}
