import { toBlob } from 'html-to-image';
import type { TFunction } from 'i18next';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { YEAR } from '../../config';
import { Download, Share } from '../../ui/icons';
import type { CardSpec, RecapTile } from '../build';
import { CARD_W, CardFrame, Eyebrow, Hero, Reveal, Spacer, THEMES, type ChromeProps } from '../CardFrame';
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
  const max = Math.max(home, comp) * 1.04;
  const sign = delta >= 0 ? '+' : '−';
  const abs = f.time(Math.abs(delta));
  const compLabel = (id: string) => {
    const x = card.wca.competitions.get(id);
    return x ? `${cityName(x.city)}, ${f.monthOf(x.start_date)}` : id;
  };
  const rows = [
    c.biggestGap && { key: 'gap', cmp: c.biggestGap },
    c.bestComposure && c.bestComposure !== c.biggestGap && { key: 'composure', cmp: c.bestComposure },
  ].filter(Boolean) as { key: string; cmp: NonNullable<typeof c.biggestGap> }[];

  return (
    <CardFrame theme={THEMES.comp} chrome={chrome}>
      <Eyebrow>{t('cards.homeVsComp.eyebrow')}</Eyebrow>
      <Reveal step={1} className="mt-2.5">
        <Hero size={96}>{`${sign}${abs}`}</Hero>
      </Reveal>
      <Reveal step={2}>
        <p className="mt-4 text-[22px] leading-[1.2] font-bold">{t(delta >= 0 ? 'cards.homeVsComp.slower' : 'cards.homeVsComp.faster', { delta: abs, event: f.event(c.event) })}</p>
      </Reveal>
      <Reveal step={3} className="mt-7 flex flex-col gap-4">
        {[
          { k: 'home', v: home, color: '#F6F4EE' },
          { k: 'comp', v: comp, color: '#0F0F12' },
        ].map((b) => (
          <div key={b.k} className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-bold">{t(`cards.homeVsComp.${b.k}`)}</span>
              <b className="font-mono text-2xl font-bold">{f.time(b.v)}</b>
            </div>
            <div className="h-[18px] rounded-md bg-[rgba(15,15,18,.18)]">
              <div className="h-full rounded-md" style={{ width: `${(b.v / max) * 100}%`, background: b.color }} />
            </div>
          </div>
        ))}
      </Reveal>
      {rows.length > 0 && (
        <Reveal step={4} className="mt-[26px] flex flex-col">
          {rows.map(({ key, cmp }, i) => (
            <div
              key={key}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3 border-t-[1.5px] border-[rgba(15,15,18,.8)] py-[11px] text-[15px] font-semibold"
              style={i === rows.length - 1 ? { borderBottom: '1.5px solid rgba(15,15,18,.8)' } : undefined}
            >
              <div>
                {compLabel(cmp.competitionId)}
                <br />
                <small className="text-xs font-semibold text-[#3D1410]">{t(`cards.homeVsComp.${key}`)}</small>
              </div>
              <b className="font-mono text-[15px]">{`${cmp.deltaMs >= 0 ? '+' : '−'}${f.time(Math.abs(cmp.deltaMs))}`}</b>
            </div>
          ))}
        </Reveal>
      )}
      <Spacer />
      <p className="m-0 text-xs leading-[1.45] font-semibold text-[#3D1410]">{t('cards.homeVsComp.foot')}</p>
    </CardFrame>
  );
}

const TILE_COLORS: Record<RecapTile['key'], string> = {
  competitions: '#FF4D3D',
  prs: '#FFD23F',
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
  const profileKey = `cards.recap.profile.${card.tier}_${card.period}`;
  const profile = t(profileKey, { defaultValue: t(`cards.recap.profile.${card.tier}`) });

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
      </Reveal>
      <Reveal step={2} className="mt-[22px] grid gap-2" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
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

