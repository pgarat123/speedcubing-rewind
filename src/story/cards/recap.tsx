import type { TFunction } from 'i18next';
import { useContext, useRef, useState, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { YEAR } from '../../config';
import { ArrowRight, Check, Download, LinkIcon, Share } from '../../ui/icons';
import { sharedLink, useApp } from '../../state/app';
import type { CardSpec, RecapTile } from '../build';
import { CardFrame, CountUp, Eyebrow, Hero, Reveal, ScrollList, Spacer, THEMES, useCardTheme, type ChromeProps, FitTitle } from '../CardFrame';
import { useFmt, type Fmt } from '../fmt';
import { exportCard, shareLink } from '../exportCard';
import { cityName } from './wca';
import { CubeLayoutCtx, faceGeometry, STICKER_SHADOW } from '../CubeScene';
import { modesFor, topBucket, useRankMode, useRankWords, type RankMode } from '../rankMode';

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

  const theme = useCardTheme(THEMES.comp);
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
        <p className="mb-1 text-xs font-bold tracking-[0.1em] text-quiet">{t('cards.homeVsComp.list')}</p>
        <ScrollList className="flex-1" fade={theme.bg}>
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
                  <div className="font-mono text-xs text-quiet">{t('cards.homeVsComp.row', { home: f.time(x.homeMs), comp: f.time(x.compMs) })}</div>
                </div>
                <div className="text-right">
                  <div className="rounded-md bg-ink px-[7px] py-[3px] font-mono text-[13px] font-bold text-paper">{`${slower ? '+' : '−'}${f.time(Math.abs(x.deltaMs))}`}</div>
                </div>
              </div>
            );
          })}
        </ScrollList>
      </Reveal>
      <p className="mt-3 mb-0 text-[12px] leading-[1.4] font-semibold text-quiet">{t('cards.homeVsComp.how')}</p>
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
  careerComps: '#FF4D3D',
  careerEvents: '#FFD23F',
  careerMedals: '#21C16B',
};
const LIGHT_TEXT = new Set(['#0F0F12', '#2457E6', '#26262D']);

/** Valeur d'une tuile : nombre animé (compteur, ou top % qui descend) ou texte fixe. */
type TileValue = { mono: boolean } & ({ text: string } | { value: number; format: (v: number) => string; log?: boolean; from?: number });

/** Classement choisi sur « Tes épreuves » : la tuile « meilleure épreuve » le reprend. */
type TileRank = { mode: RankMode; scope: string };

function tileValue(f: Fmt, t: TFunction, tile: RecapTile, rank?: TileRank): TileValue {
  if (tile.key === 'best' && rank && rank.mode !== 'pct' && tile.byMode?.[rank.mode]) {
    const r = tile.byMode[rank.mode]!.value;
    return { text: t('cards.events.top', { n: f.int(topBucket(r)) }), mono: false };
  }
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
    case 'best': {
      const v = tile.byMode?.pct?.value ?? tile.value;
      return { value: v, from: 1, log: true, format: (x) => `top ${f.top(x)}`, mono: false };
    }
    default:
      return { value: tile.value, format: int, mono: false };
  }
}

function tileLabel(t: TFunction, f: Fmt, tile: RecapTile, rank?: TileRank): string {
  if (tile.key === 'best' && rank && rank.mode !== 'pct' && tile.byMode?.[rank.mode]) {
    return t('cards.recap.tiles.bestRank', { event: f.event(tile.byMode[rank.mode]!.event), scope: rank.scope });
  }
  switch (tile.key) {
    case 'single':
      return t('cards.recap.tiles.single', { event: f.event(tile.event ?? '') });
    case 'best':
      return t('cards.recap.tiles.best', { event: f.event(tile.byMode?.pct?.event ?? tile.event ?? '') });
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

/** Côté de la grille du récap, en px de carte. */
const GRID = 340;

/** Couleurs des cases du récap : la face du cube qui lui revient, sinon les couleurs des tuiles. */
function useTileColors(tiles: readonly RecapTile[]): string[] {
  const layout = useContext(CubeLayoutCtx);
  return Array.from({ length: 9 }, (_, i) => layout?.recapColors?.[i] ?? (tiles[i] ? TILE_COLORS[tiles[i]!.key] : '#26262D'));
}

/** Les 9 cases du récap sur le corps noir du cube, les chiffres de l'année dans les premières. */
function RecapFace({ tiles }: { tiles: readonly RecapTile[] }) {
  const { t } = useTranslation();
  const f = useFmt();
  const colors = useTileColors(tiles);
  const g = faceGeometry(GRID);
  const bestTile = tiles.find((x) => x.key === 'best');
  const [mode] = useRankMode(modesFor(bestTile?.continent ?? null));
  const words = useRankWords(bestTile?.country ?? '', bestTile?.continent ?? null);
  const rank: TileRank = { mode, scope: words.scope(mode) };
  return (
    // Trois lignes égales : une case ne grandit jamais avec son texte, la face reste carrée.
    <div data-recap-grid className="mx-auto mt-[18px] grid shrink-0 grid-cols-3 grid-rows-3 bg-ink" style={{ width: GRID, height: GRID, padding: g.gap, gap: g.gap, borderRadius: g.radius }}>
      {colors.map((bg, i) => {
        const tile = tiles[i];
        const v = tile ? tileValue(f, t, tile, rank) : null;
        return (
          <div key={i} className="flex min-h-0 min-w-0 flex-col justify-end gap-1 overflow-hidden p-2.5" style={{ background: bg, color: LIGHT_TEXT.has(bg) ? '#F6F4EE' : '#0F0F12', borderRadius: g.stickerRadius, boxShadow: STICKER_SHADOW }}>
            {tile && v && (
              <>
                <Hero size={v.mono ? 22 : 24} mono={v.mono} className={v.mono ? '' : '[font-stretch:112%]! tracking-[-0.02em]!'}>
                  {'text' in v ? v.text : <CountUp value={v.value} from={v.from} log={v.log} step={1 + i * 0.6} format={v.format} />}
                </Hero>
                {/* Trois lignes réservées : les chiffres sont à la même hauteur dans toutes les cases. */}
                <span className="line-clamp-3 h-[3.54em] text-[11px] leading-[1.18] font-bold">{tileLabel(t, f, tile, rank)}</span>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function RecapCard({ card, chrome }: Props<'recap'>) {
  const { t } = useTranslation();
  const { exitShared } = useApp();
  const ref = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const { profile, reason, also } = useRecapTexts(card);

  async function run(mode: 'share' | 'download') {
    const node = ref.current;
    if (!node) return;
    setBusy(true);
    try {
      await exportCard(node, `speedcubing-rewind-${YEAR}.png`, mode, t('cards.recap.shareText', { year: YEAR }));
    } finally {
      setBusy(false);
    }
  }

  async function link() {
    if (!card.wcaId) return;
    const res = await shareLink(sharedLink(card.wcaId), t('cards.recap.shareText', { year: YEAR }));
    if (res === 'copied') {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  }

  const stop = (fn: () => void) => (e: MouseEvent) => {
    e.stopPropagation();
    fn();
  };
  return (
    <CardFrame theme={THEMES.paper} chrome={chrome} cardRef={ref}>
      <Reveal>
        <p className="mt-4 truncate text-[13px] font-extrabold tracking-[0.14em]">
          {card.name ? t('cards.recap.eyebrow', { name: card.name.toUpperCase(), year: YEAR }) : t('cards.recap.eyebrowAnon', { year: YEAR })}
        </p>
      </Reveal>
      <Reveal step={1}>
        <FitTitle size={42} className="mt-2.5 leading-[.95] font-black tracking-[-0.03em] [font-stretch:125%]">{profile}</FitTitle>
        {reason && <p className="mt-2.5 text-[15px] leading-[1.3] font-semibold text-[#5A5A64]">{reason}</p>}
        {also && <p className="mt-1 text-[13px] leading-[1.3] font-bold text-[#0F0F12]">{also}</p>}
      </Reveal>
      {/* Une face du cube : la scène vient s'y poser exactement, d'où l'absence d'animation d'entrée. */}
      <RecapFace tiles={card.tiles} />
      <Spacer />
      {card.shared ? (
        <div className="grid grid-cols-[1fr_48px] gap-2" data-export-ignore="true">
          <button type="button" onClick={stop(exitShared)} className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-xl bg-ink text-[15px] font-bold text-paper">
            {t('cards.recap.makeYours')}
            <ArrowRight />
          </button>
          <LinkButton onClick={stop(() => void link())} copied={copied} />
        </div>
      ) : (
        <div className={`grid gap-2 ${card.wcaId ? 'grid-cols-[1fr_1fr_48px]' : 'grid-cols-2'}`} data-export-ignore="true">
          <button type="button" disabled={busy} onClick={stop(() => void run('share'))} className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-xl bg-ink text-[15px] font-bold text-paper disabled:opacity-50">
            <Share />
            {busy ? t('cards.recap.exporting') : t('cards.recap.share')}
          </button>
          <button type="button" disabled={busy} onClick={stop(() => void run('download'))} className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border-[1.5px] border-ink text-[15px] font-bold text-ink disabled:opacity-50">
            <Download />
            {t('cards.recap.image')}
          </button>
          {card.wcaId && <LinkButton onClick={stop(() => void link())} copied={copied} />}
        </div>
      )}
      {copied && (
        <div data-export-ignore="true" role="status" className="pointer-events-none absolute inset-x-0 bottom-[88px] flex justify-center">
          <span className="rounded-full bg-ink px-4 py-2 text-[13px] font-bold text-paper shadow-[0_8px_24px_rgba(0,0,0,.25)]">{t('cards.recap.linkCopied')}</span>
        </div>
      )}
    </CardFrame>
  );
}

function LinkButton({ onClick, copied }: { onClick: (e: MouseEvent) => void; copied: boolean }) {
  const { t } = useTranslation();
  return (
    <button type="button" onClick={onClick} aria-label={t('cards.recap.linkTitle')} title={t('cards.recap.linkTitle')} className="flex h-12 cursor-pointer items-center justify-center rounded-xl border-[1.5px] border-ink text-ink">
      {copied ? <Check /> : <LinkIcon />}
    </button>
  );
}

/** Titre, raison et bonus du récap, mis en forme selon la langue. */
function useRecapTexts(card: Extract<CardSpec, { id: 'recap' }>) {
  const { t } = useTranslation();
  const f = useFmt();
  const title = (key: string, event?: string) => t(`cards.recap.profile.${key}`, { context: f.g, event: event ? f.event(event) : undefined });
  const profile = title(card.profile.key, typeof card.profile.reason?.values.event === 'string' ? card.profile.reason.values.event : undefined);
  // « Bonus : polyvalent et pilier de la communauté. » (titres sans leur point final, en minuscule).
  const also = card.profile.also.length
    ? t('cards.recap.also', { list: f.list(card.profile.also.map((a) => lowerFirst(title(a.key, a.event).replace(/\.$/, '')))) })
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
        pct: typeof r.values.share === 'number' ? (r.key.startsWith('specialist') || r.key === 'elite' ? f.top(r.values.share) : f.pct(r.values.share)) : undefined,
        event: typeof r.values.event === 'string' ? f.event(r.values.event) : undefined,
        event2: typeof r.values.event2 === 'string' ? f.event(r.values.event2) : undefined,
        range: card.period ? t(`cards.when.range.${card.period}`) : '',
      })
    : null;
  return { profile, reason, also };
}
