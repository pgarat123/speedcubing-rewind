import type { TFunction } from 'i18next';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { YEAR } from '../../config';
import { Download, Share } from '../../ui/icons';
import type { CardSpec, RecapTile } from '../build';
import { CardFrame, CountUp, Eyebrow, Hero, Stagger, Reveal, ScrollList, Spacer, THEMES, type ChromeProps, FitTitle } from '../CardFrame';
import { useFmt, type Fmt } from '../fmt';
import { exportCard } from '../exportCard';
import { cityName } from './wca';

type Props<K extends CardSpec['id']> = { card: Extract<CardSpec, { id: K }>; chrome: ChromeProps };

export function HomeVsCompCard({ card, chrome }: Props<'homeVsComp'>) {
  const { t } = useTranslation();
  const f = useFmt();
  const c = card.cross;
  const delta = c.meanDeltaMs ?? 0;
  const home = c.homeMeanMs ?? 0;
  const abs = f.time(Math.abs(delta));
  // Moins de 5 centièmes d'écart : on parle d'égalité.
  const verdict = Math.abs(delta) < 50 ? 'same' : delta > 0 ? 'slower' : 'faster';
  const place = (id: string) => {
    const x = card.wca.competitions.get(id);
    return x ? `${cityName(x.city)}, ${f.monthOf(x.start_date)}` : id;
  };

  return (
    <CardFrame theme={THEMES.comp} chrome={chrome}>
      <Eyebrow>{t('cards.homeVsComp.eyebrow', { event: f.event(c.event) })}</Eyebrow>
      {/* L'écart compte plus que les moyennes globales, qui bougent toute l'année. */}
      <Reveal step={1} className="mt-3">
        <Hero size={120} mono>{verdict === 'same' ? '±0' : <CountUp value={Math.abs(delta)} format={(v) => `${delta > 0 ? '+' : '−'}${v >= 10 ? f.time(v) : '0.00'}`} />}</Hero>
        <p className="mt-2 text-[20px] leading-[1.2] font-extrabold [font-stretch:110%]">{t('cards.homeVsComp.gapLabel')}</p>
      </Reveal>
      <Reveal step={2}>
        <p className="mt-4 text-[17px] leading-[1.3] font-bold">{t(`cards.homeVsComp.${verdict}`, { delta: abs, pct: f.pct(Math.abs(delta) / home) })}</p>
      </Reveal>
      <Reveal step={3} className="mt-5 flex min-h-0 flex-1 flex-col">
        <p className="mb-1 text-xs font-bold tracking-[0.1em] text-[#3D1410]">{t('cards.homeVsComp.list')}</p>
        <ScrollList className="flex-1" fade="#FF4D3D">
          {c.comparisons.map((x, i) => {
            const slower = x.deltaMs >= 0;
            return (
              <div
                key={x.competitionId}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-t-[1.5px] border-[rgba(15,15,18,.8)] py-2.5"
                style={i === c.comparisons.length - 1 ? { borderBottom: '1.5px solid rgba(15,15,18,.8)' } : undefined}
              >
                <div className="min-w-0">
                  <div className="truncate text-[15px] font-bold">{place(x.competitionId)}</div>
                  <div className="font-mono text-xs text-[#3D1410]">{t('cards.homeVsComp.row', { home: f.time(x.homeMs), comp: f.time(x.compMs) })}</div>
                </div>
                <div className="text-right">
                  <div className="rounded-md bg-ink px-[7px] py-[3px] font-mono text-[13px] font-bold text-paper">{`${slower ? '+' : '−'}${f.time(Math.abs(x.deltaMs))}`}</div>
                </div>
              </div>
            );
          })}
        </ScrollList>
      </Reveal>
      <p className="mt-3 mb-0 text-[12px] leading-[1.4] font-semibold text-[#3D1410]">{t('cards.homeVsComp.how')}</p>
    </CardFrame>
  );
}

const TILE_COLORS: Record<RecapTile['key'], string> = {
  competitions: '#FF4D3D',
  prs: '#FFD23F',
  staff: '#21C16B',
  best: '#0F0F12',
  wins: '#21C16B',
  km: '#2457E6',
  events: '#0F0F12',
  practice: '#FF8A1F',
  solves: '#0F0F12',
  single: '#2457E6',
  average: '#21C16B',
  activeDays: '#2457E6',
  streak: '#FF8A1F',
  longest: '#FFD23F',
  countries: '#2457E6',
  officialSolves: '#FF4D3D',
};
const LIGHT_TEXT = new Set(['#0F0F12', '#2457E6']);

/** Valeur d'une tuile : nombre animé (compteur, ou top % qui descend) ou texte fixe. */
type TileValue = { mono: boolean } & ({ text: string } | { value: number; format: (v: number) => string; log?: boolean; from?: number });

function tileValue(f: Fmt, t: TFunction, tile: RecapTile): TileValue {
  const int = (v: number) => f.int(Math.round(v));
  switch (tile.key) {
    case 'practice':
      return { value: tile.value, format: (v) => (v >= tile.value ? f.duration(v) : t('common.hours', { h: Math.round(v / 3.6e6) })), mono: false };
    case 'single':
    case 'average':
      return { text: f.time(tile.value), mono: true };
    case 'streak':
      return { value: tile.value, format: (v) => t('cards.recap.tiles.streakValue', { count: Math.round(v) }), mono: false };
    case 'longest':
      return { text: f.event(tile.event ?? ''), mono: false };
    case 'best':
      return { value: tile.value, from: 1, log: true, format: (v) => `top ${f.top(v)}`, mono: false };
    default:
      return { value: tile.value, format: int, mono: false };
  }
}

function tileLabel(t: TFunction, f: Fmt, tile: RecapTile): string {
  switch (tile.key) {
    case 'single':
      return t('cards.recap.tiles.single', { event: f.event(tile.event ?? '') });
    case 'best':
      return t('cards.recap.tiles.best', { event: f.event(tile.event ?? '') });
    case 'average':
      return t('cards.recap.tiles.average', { n: tile.avgSize });
    case 'practice':
    case 'streak':
    case 'longest':
    case 'officialSolves':
      return t(`cards.recap.tiles.${tile.key}`);
    default:
      return t(`cards.recap.tiles.${tile.key}`, { count: tile.value });
  }
}


/** Minuscule en tête de liste, sauf pour un sigle (« PR machine » ne devient pas « pR machine »). */
export function lowerFirst(s: string): string {
  return /^\p{Lu}{2}/u.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1);
}

export function RecapCard({ card, chrome }: Props<'recap'>) {
  const { t } = useTranslation();
  const f = useFmt();
  const ref = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const title = (key: string, event?: string) => t(`cards.recap.profile.${key}`, { context: f.g, event: event ? f.event(event) : undefined });
  const profile = title(card.profile.key, typeof card.profile.reason?.values.event === 'string' ? card.profile.reason.values.event : undefined);
  // « Bonus : polyvalent et pilier de la communauté. » (titres sans leur point final, en minuscule).
  const also = card.profile.also.length
    ? t('cards.recap.also', { list: f.list(card.profile.also.map((a) => { const s = title(a.key, a.event).replace(/\.$/, ''); return lowerFirst(s); })) })
    : null;
  const r = card.profile.reason;
  // Valeurs mises en forme selon la langue (km, parts en %).
  const reason = r
    ? t(`cards.recap.reason.${r.key}`, {
        count: r.values.count,
        n: typeof r.values.count === 'number' ? f.int(r.values.count) : undefined,
        km: typeof r.values.km === 'number' ? f.int(r.values.km) : undefined,
        countries: r.values.countries,
        hours: r.values.hours,
        year: r.values.year,
        pct: typeof r.values.share === 'number' ? (r.key === 'specialistTop' || r.key === 'elite' ? f.top(r.values.share) : f.pct(r.values.share)) : undefined,
        event: typeof r.values.event === 'string' ? f.event(r.values.event) : undefined,
        range: card.period ? t(`cards.when.range.${card.period}`) : '',
      })
    : null;

  async function run(mode: 'share' | 'download') {
    if (!ref.current) return;
    setBusy(true);
    try {
      await exportCard(ref.current, `speedcubing-rewind-${YEAR}.png`, mode, t('cards.recap.shareText', { year: YEAR }));
    } finally {
      setBusy(false);
    }
  }

  const cols = card.tiles.length >= 3 ? 3 : card.tiles.length;
  return (
    <CardFrame theme={THEMES.paper} chrome={chrome} cardRef={ref}>
      <Reveal>
        <p className="mt-4 text-[13px] font-extrabold tracking-[0.14em]">
          {card.name ? t('cards.recap.eyebrow', { name: card.name.toUpperCase(), year: YEAR }) : t('cards.recap.eyebrowAnon', { year: YEAR })}
        </p>
      </Reveal>
      <Reveal step={1}>
        <FitTitle size={46} className="mt-2.5 leading-[.95] font-black tracking-[-0.03em] [font-stretch:125%]">{profile}</FitTitle>
        {reason && <p className="mt-2.5 text-[15px] leading-[1.3] font-semibold text-[#5A5A64]">{reason}</p>}
        {also && <p className="mt-1 text-[13px] leading-[1.3] font-bold text-[#0F0F12]">{also}</p>}
      </Reveal>
      <Reveal step={2} className="mt-[18px] grid gap-2" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {card.tiles.map((tile, i) => {
          const bg = TILE_COLORS[tile.key];
          const v = tileValue(f, t, tile);
          return (
            <Stagger key={tile.key} i={i} gap={0.24} className="flex aspect-square flex-col justify-end gap-1 overflow-hidden rounded-2xl p-3" style={{ background: bg, color: LIGHT_TEXT.has(bg) ? '#F6F4EE' : '#0F0F12' }}>
              <Hero size={v.mono ? 23 : 25} mono={v.mono} className={v.mono ? '' : '[font-stretch:112%]! tracking-[-0.02em]!'}>
                {'text' in v ? v.text : <CountUp value={v.value} from={v.from} log={v.log} step={2 + i * 1.2} format={v.format} />}
              </Hero>
              {/* Libellé sur deux lignes réservées : les chiffres d'une même rangée restent alignés. */}
              <span className="min-h-[2.4em] text-xs leading-[1.2] font-bold">{tileLabel(t, f, tile)}</span>
            </Stagger>
          );
        })}
      </Reveal>
      <Spacer />
      <div className="grid grid-cols-2 gap-2" data-export-ignore="true">
        <button
          type="button"
          disabled={busy}
          onClick={(e) => {
            e.stopPropagation();
            void run('share');
          }}
          className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-xl bg-ink text-[15px] font-bold text-paper disabled:opacity-50"
        >
          <Share />
          {busy ? t('cards.recap.exporting') : t('cards.recap.share')}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={(e) => {
            e.stopPropagation();
            void run('download');
          }}
          className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border-[1.5px] border-ink text-[15px] font-bold text-ink disabled:opacity-50"
        >
          <Download />
          {t('cards.recap.image')}
        </button>
      </div>
    </CardFrame>
  );
}

