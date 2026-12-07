import { toBlob } from 'html-to-image';
import type { TFunction } from 'i18next';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { YEAR } from '../../config';
import { Download, Share } from '../../ui/icons';
import type { CardSpec, RecapTile } from '../build';
import { CARD_W, CardFrame, Eyebrow, Hero, Reveal, ScrollList, Spacer, THEMES, type ChromeProps } from '../CardFrame';
import { useFmt, type Fmt } from '../fmt';
import { cityName } from './wca';

type Props<K extends CardSpec['id']> = { card: Extract<CardSpec, { id: K }>; chrome: ChromeProps };

export function HomeVsCompCard({ card, chrome }: Props<'homeVsComp'>) {
  const { t } = useTranslation();
  const f = useFmt();
  const c = card.cross;
  const delta = c.meanDeltaMs ?? 0;
  const home = c.homeMeanMs ?? 0;
  const comp = c.compMeanMs ?? 0;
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
      <Reveal step={1} className="mt-4 grid grid-cols-2 gap-2">
        {[
          { k: 'home', v: home, bg: '#F6F4EE' },
          { k: 'comp', v: comp, bg: '#0F0F12' },
        ].map((b) => (
          <div key={b.k} className="rounded-2xl px-3.5 py-3" style={{ background: b.bg, color: b.bg === '#0F0F12' ? '#F6F4EE' : '#0F0F12' }}>
            <div className="text-[13px] font-extrabold">{t(`cards.homeVsComp.${b.k}`)}</div>
            <div className="mt-1 font-mono text-[34px] leading-none font-bold tracking-[-0.03em]">{f.time(b.v)}</div>
            <div className="mt-1.5 text-[11px] leading-[1.3] font-semibold opacity-70">{t(`cards.homeVsComp.${b.k}Hint`)}</div>
          </div>
        ))}
      </Reveal>
      <Reveal step={2}>
        <p className="mt-5 text-[22px] leading-[1.2] font-bold">{t(`cards.homeVsComp.${verdict}`, { delta: abs })}</p>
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
                  <div className="mt-0.5 text-[10px] font-bold">{t(slower ? 'cards.homeVsComp.slowerShort' : 'cards.homeVsComp.fasterShort')}</div>
                </div>
              </div>
            );
          })}
        </ScrollList>
      </Reveal>
    </CardFrame>
  );
}

const TILE_COLORS: Record<RecapTile['key'], string> = {
  competitions: '#FF4D3D',
  prs: '#FFD23F',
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

function tileValue(f: Fmt, t: TFunction, tile: RecapTile): { text: string; mono: boolean } {
  switch (tile.key) {
    case 'practice':
      return { text: f.duration(tile.value), mono: false };
    case 'single':
    case 'average':
      return { text: f.time(tile.value), mono: true };
    case 'streak':
      return { text: t('cards.recap.tiles.streakValue', { count: tile.value }), mono: false };
    case 'longest':
      return { text: f.event(tile.event ?? ''), mono: false };
    default:
      return { text: f.int(tile.value), mono: false };
  }
}

function tileLabel(t: TFunction, f: Fmt, tile: RecapTile): string {
  switch (tile.key) {
    case 'single':
      return t('cards.recap.tiles.single', { event: f.event(tile.event ?? '') });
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

/** 1080 × 1920 : format story Instagram / TikTok. */
const EXPORT_RATIO = 1080 / CARD_W;

export function RecapCard({ card, chrome }: Props<'recap'>) {
  const { t } = useTranslation();
  const f = useFmt();
  const ref = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const profile = t(`cards.recap.profile.${card.profile.key}`);
  const r = card.profile.reason;
  // Valeurs mises en forme selon la langue (km, parts en %).
  const reason = r
    ? t(`cards.recap.reason.${r.key}`, {
        count: r.values.count,
        n: r.values.count !== undefined ? f.int(r.values.count) : undefined,
        km: r.values.km !== undefined ? f.int(r.values.km) : undefined,
        countries: r.values.countries,
        hours: r.values.hours,
        year: r.values.year,
        pct: r.values.share !== undefined ? f.pct(r.values.share) : undefined,
        range: card.period ? t(`cards.when.range.${card.period}`) : '',
      })
    : null;

  async function makeImage(): Promise<File | null> {
    if (!ref.current) return null;
    const blob = await toBlob(ref.current, {
      pixelRatio: EXPORT_RATIO,
      cacheBust: true,
      filter: (node) => !(node instanceof HTMLElement && node.dataset.exportIgnore === 'true'),
    });
    return blob ? new File([blob], `speedcubing-rewind-${YEAR}.png`, { type: 'image/png' }) : null;
  }

  async function run(mode: 'share' | 'download') {
    setBusy(true);
    try {
      const file = await makeImage();
      if (!file) return;
      if (mode === 'share' && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: t('cards.recap.shareText', { year: YEAR }) }).catch(() => undefined);
        return;
      }
      const url = URL.createObjectURL(file);
      const a = document.createElement('a');
      a.href = url;
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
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
        <h2 className="mt-2.5 text-[46px] leading-[.95] font-black tracking-[-0.03em] [font-stretch:125%]">{profile}</h2>
        {reason && <p className="mt-2.5 text-[15px] leading-[1.3] font-semibold text-[#5A5A64]">{reason}</p>}
      </Reveal>
      <Reveal step={2} className="mt-[18px] grid gap-2" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {card.tiles.map((tile) => {
          const bg = TILE_COLORS[tile.key];
          const v = tileValue(f, t, tile);
          return (
            <div key={tile.key} className="flex aspect-square flex-col justify-end gap-1 overflow-hidden rounded-2xl p-3" style={{ background: bg, color: LIGHT_TEXT.has(bg) ? '#F6F4EE' : '#0F0F12' }}>
              <Hero size={v.mono ? 23 : 25} mono={v.mono} className={v.mono ? '' : '[font-stretch:112%]! tracking-[-0.02em]!'}>
                {v.text}
              </Hero>
              <span className="text-xs leading-[1.2] font-bold">{tileLabel(t, f, tile)}</span>
            </div>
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

