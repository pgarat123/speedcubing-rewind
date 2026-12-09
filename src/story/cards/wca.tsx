import { motion } from 'motion/react';
import { useContext, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { YEAR } from '../../config';
import { haversineKm, isMultiLocation, type PrBroken } from '../../lib/wca/season';
import type { WcaCompetition } from '../../lib/wca/types';
import type { CardSpec, Tally } from '../build';
import { CardFrame, CountUp, Eyebrow, Hero, Reveal, ScrollList, Spacer, Stagger, StoryHoldCtx, THEMES, useCardTheme, type ChromeProps } from '../CardFrame';
import { useFmt, type Fmt } from '../fmt';
import { mbldDelta } from '../../lib/format';
import { ofCountryFr } from '../../lib/countryFr';
import { groupPrs } from '../prGroups';
import { cubesEndToEnd } from '../distance';
import { ChevronRight } from '../../ui/icons';
import { PuzzleArt } from '../PuzzleArt';
import { bestEventFor, modesFor, rankOf, topBucket, useRankMode, useRankWords } from '../rankMode';
import { competitionMilestone, firstFunny } from '../eggs';
import { bigOrdinal, EggStamp, FunnyLine } from './eggs';
import { CubeLayoutCtx, CubeScene, IDENTITY, INTRO_CAMERA, TILT, useStillCube } from '../CubeScene';
import type { StaffedCompetition } from '../../lib/wca/staff';

/** "Urnieta, Gipuzkoa" → "Urnieta" : la WCA ajoute parfois la région au nom de ville. */
export function cityName(city: string): string {
  return city.split(',')[0]!.trim();
}

type Props<K extends CardSpec['id']> = { card: Extract<CardSpec, { id: K }>; chrome: ChromeProps };


/** Le cube en entier, exactement comme la scène le montre au départ de l'intro. */
function IntroCube() {
  const layout = useContext(CubeLayoutCtx)!;
  const m = useStillCube(INTRO_CAMERA, TILT);
  return (
    <motion.div className="pointer-events-none absolute inset-0" initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}>
      <CubeScene layout={layout} base={IDENTITY} turn={null} m={m} />
      {/* Appui long sur le cube : easter egg (géré par le lecteur). */}
      <div data-egg-cube className="pointer-events-auto absolute" style={{ left: 72, top: 98, width: 262, height: 270 }} />
    </motion.div>
  );
}

export function IntroCard({ card, chrome }: Props<'intro'>) {
  const { t } = useTranslation();
  const layout = useContext(CubeLayoutCtx);
  const sources = card.hasWca && card.hasTimer ? 'both' : card.hasWca ? 'wca' : card.offYear && !card.hasTimer ? 'off' : 'timer';
  return (
    <CardFrame theme={THEMES.ink} chrome={chrome}>
      {/* Le cube de la story : chaque face est un chapitre, chaque case une carte. */}
      {layout ? (
        <IntroCube />
      ) : (
        <div className="mt-5 w-fit origin-top-left -rotate-7">
          <PuzzleArt event={card.mainEvent} />
        </div>
      )}
      <Spacer />
      <div className="relative flex flex-col gap-4">
        <Reveal step={1}>
          <Hero size={124}>{YEAR}</Hero>
        </Reveal>
        <Reveal step={2}>
          <p className="m-0 text-[30px] leading-[1.12] font-bold [font-stretch:105%]">
            {card.name ? t('cards.intro.titleName', { name: card.name }) : t('cards.intro.titleAnon')}
          </p>
        </Reveal>
        <Reveal step={3}>
          <p className="m-0 text-[15px] leading-[1.45] text-quiet">{t(`cards.intro.${sources}`)}</p>
        </Reveal>
      </div>
      <Reveal step={4} className="relative mt-7 flex items-center gap-2 text-[13px] font-semibold text-quiet">
        <span>{t('story.tapToAdvance')}</span>
        <ChevronRight />
      </Reveal>
    </CardFrame>
  );
}

export function CompetitionsCard({ card, chrome }: Props<'competitions'>) {
  const { t } = useTranslation();
  const f = useFmt();
  const comps = card.season.competitions.map((v) => v.competition);
  const n = comps.length;
  const first = comps[0]!;
  const last = comps[n - 1]!;
  const theme = useCardTheme(THEMES.inkComp);
  const milestone = competitionMilestone(card.career, n);
  return (
    <CardFrame theme={THEMES.inkComp} chrome={chrome}>
      <Eyebrow>{t('cards.competitions.eyebrow')}</Eyebrow>
      {/* Chiffre puis texte dessous : à côté d'un seul chiffre, le texte frôlait le bord. */}
      <Reveal step={1} className="mt-1">
        <Hero size={200} style={{ color: theme.accent }}><CountUp value={n} format={(v) => String(Math.round(v))} /></Hero>
        <p className="mt-1 text-[28px] leading-[1.05] font-extrabold [font-stretch:110%]">{t('cards.competitions.label', { count: n, year: YEAR })}</p>
      </Reveal>
      {milestone && comps[milestone.index] && <EggStamp>{t('eggs.comps', { nth: bigOrdinal(f, milestone.count), name: comps[milestone.index]!.name })}</EggStamp>}
      <Reveal step={2}>
        <p className="mt-4 text-[22px] leading-[1.2] font-bold">{t('cards.competitions.days', { count: card.season.competitionDays })}</p>
        {card.cmp && (
          <p className="mt-2 text-[16px] leading-[1.35] font-semibold text-quiet">
            {t(n === 1 ? 'cards.competitions.cmpOne' : 'cards.competitions.cmp', { pct: n === 1 ? f.pct(card.cmp.same) : f.pctBelow(card.cmp.below), mean: f.dec(card.cmp.mean) })}
          </p>
        )}
      </Reveal>
      <Spacer />
      <div className="flex flex-col gap-2.5">
        {(n === 1 ? [['only', first] as const] : ([['first', first], ['last', last]] as const)).map(([k, c], i) => (
          <Reveal key={k} step={3 + i}>
            <div className="rounded-2xl bg-graphite px-4 py-3.5">
              <div className="text-xs font-extrabold tracking-[0.12em] text-quiet">{t(`cards.competitions.${k}`).toUpperCase()}</div>
              <div className="mt-1 text-lg leading-tight font-bold">{c.name}</div>
              <div className="mt-0.5 text-sm text-quiet">
                {cityName(c.city)} · {f.date(c.start_date)}
              </div>
            </div>
          </Reveal>
        ))}
      </div>
    </CardFrame>
  );
}

interface Stop {
  key: string;
  city: string;
  country: string;
  months: number[];
  count: number;
  lat: number;
  lon: number;
}

function stopsOf(comps: readonly WcaCompetition[]): Stop[] {
  const map = new Map<string, Stop>();
  for (const c of comps) {
    const key = `${c.city}|${c.country_iso2}`;
    const s = map.get(key) ?? { key, city: cityName(c.city), country: c.country_iso2, months: [], count: 0, lat: c.latitude_degrees, lon: c.longitude_degrees };
    s.count++;
    const m = Number(c.start_date.slice(5, 7)) - 1;
    if (!s.months.includes(m)) s.months.push(m);
    map.set(key, s);
  }
  return [...map.values()];
}

const STOP_COLORS = ['#FFD23F', '#FF8A1F', '#21C16B', '#FF4D3D', '#0F0F12'];
/**
 * Couleurs des étapes selon le fond de la carte : seulement celles qui
 * ressortent nettement (pas d'orange ni de vert sur le rouge, par exemple).
 */
const STOPS_ON: Record<string, string[]> = {
  '#FF4D3D': ['#F6F4EE', '#FFD23F', '#0F0F12'],
  '#FF8A1F': ['#F6F4EE', '#0F0F12', '#2457E6'],
  '#FFD23F': ['#0F0F12', '#FF4D3D', '#2457E6'],
  '#21C16B': ['#F6F4EE', '#0F0F12', '#FFD23F'],
  '#2457E6': STOP_COLORS,
  '#F6F4EE': ['#0F0F12', '#FF4D3D', '#2457E6', '#21C16B', '#FF8A1F'],
};

export function RouteCard({ card, chrome }: Props<'route'>) {
  const { t, i18n } = useTranslation();
  const f = useFmt();
  const s = card.season;
  const comps = s.competitions.map((v) => v.competition);
  const stops = stopsOf(comps.filter((c) => !isMultiLocation(c)));
  const regions = new Intl.DisplayNames([i18n.language], { type: 'region' });
  const mainCountry = mostCommon(comps.map((c) => c.country_iso2));
  const ref = card.home ?? stops[0]!;
  const farthest = stops.length > (card.home ? 0 : 1) ? stops.reduce((a, b) => (dist(ref, b) > dist(ref, a) ? b : a)) : null;
  const single = comps.length === 1 && !card.home;
  const theme = useCardTheme(THEMES.travel);
  const stopColors = STOPS_ON[theme.bg] ?? STOP_COLORS;

  return (
    <CardFrame theme={THEMES.travel} chrome={chrome}>
      <Eyebrow>{t('cards.route.eyebrow')}</Eyebrow>
      <Reveal step={1} className="mt-3.5">
        {single ? (
          <Hero size={76}>{cityName(comps[0]!.city)}</Hero>
        ) : (
          <Hero size={76}>
            <CountUp value={s.travelKm} format={(v) => f.int(Math.round(v))} duration={1500} />
            <span className="text-[36px] tracking-normal"> {t('common.km')}</span>
          </Hero>
        )}
      </Reveal>
      <Reveal step={2}>
        <p className="mt-4 text-[22px] leading-[1.2] font-bold">
          {single
            ? t('cards.route.single', { city: cityName(comps[0]!.city) })
            : t('cards.route.summary', {
                cities: t('cards.route.cities', { count: s.cities.length }),
                countries: t('cards.route.countries', { count: s.countries.length }),
              })}
        </p>
        {!single && s.travelKm > 0 && (
          <p className="mt-3 inline-block rounded-xl bg-[rgba(15,15,18,.22)] px-3 py-2 text-[15px] leading-[1.3] font-bold">
            {t('cards.route.cubes', { n: f.int(cubesEndToEnd(s.travelKm)) })}
          </p>
        )}
      </Reveal>

      <Reveal step={3} className="mt-8 flex min-h-0 flex-1 flex-col">
        <ScrollList className="flex-1" fade={theme.bg}>
          <div className="relative flex flex-col gap-[22px] pt-1 pb-6">
            <div aria-hidden="true" className="absolute top-4 bottom-9 left-2.5 border-l-2 border-dashed opacity-55" style={{ borderColor: theme.fg }} />
            {stops.map((st, i) => {
              const months = f.list(st.months.map((m) => f.month(m)));
              const when = [st.count > 1 ? t('cards.route.stopMany', { months, count: st.count }) : months, st === farthest ? t('cards.route.farthest') : null].filter(Boolean).join(' · ');
              const city = st.country !== mainCountry ? `${st.city}, ${regions.of(st.country) ?? st.country}` : st.city;
              return (
                <Stagger key={st.key} i={i} step={3}>
                  <StopRow color={stopColors[i % stopColors.length]!} ring={theme.bg} city={city} when={when} />
                </Stagger>
              );
            })}
          </div>
        </ScrollList>
      </Reveal>

      {!single && <p className="mt-3 mb-0 text-[13px] leading-[1.45] text-quiet">{s.travelFromHome ? t('cards.route.footHome') : t('cards.route.footChain')}</p>}
    </CardFrame>
  );
}

function StopRow({ color, ring, city, when }: { color: string; ring: string; city: string; when: string }) {
  return (
    <div className="relative flex items-center gap-4">
      <div className="size-[22px] shrink-0 rounded-md" style={{ background: color, boxShadow: `0 0 0 4px ${ring}` }} />
      <div className="min-w-0">
        <div className="truncate text-xl font-extrabold [font-stretch:110%]">{city}</div>
        <div className="text-sm text-quiet">{when}</div>
      </div>
    </div>
  );
}

const dist = (a: { lat: number; lon: number }, b: { lat: number; lon: number }) => haversineKm(a, b);

function mostCommon(xs: string[]): string {
  const c = new Map<string, number>();
  for (const x of xs) c.set(x, (c.get(x) ?? 0) + 1);
  return [...c.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
}

export function EventsCard({ card, chrome }: Props<'events'>) {
  const { t } = useTranslation();
  const f = useFmt();
  const st = card.style;
  const theme = useCardTheme(THEMES.paper);
  const avg = (n: number) => f.dec(n);
  const modes = modesFor(card.continent);
  const [shown, cycle] = useRankMode(modes);
  const words = useRankWords(card.country, card.continent);
  const hold = useContext(StoryHoldCtx);
  // Après un changement de mode, les lignes se remplacent de haut en bas (au premier affichage, l'entrée habituelle).
  const [switched, setSwitched] = useState(false);
  const best = bestEventFor(st, shown);
  // Les épreuves dans l'ordre du mode choisi (rang croissant), celles sans rang à la fin.
  const events = shown === 'pct' ? st.events : [...st.events].sort((a, b) => (rankOf(a, shown) ?? Infinity) - (rankOf(b, shown) ?? Infinity));
  const bestRank = best ? rankOf(best, shown) : null;
  const ord = (r: number) => f.ordinal(r).replace(String(r), f.int(r));
  const sweep = (i: number) => ({ initial: { opacity: 0, x: 14 }, animate: { opacity: 1, x: 0 }, transition: { delay: i * 0.05, duration: 0.36, ease: [0.2, 0.8, 0.2, 1] as const } });

  return (
    <CardFrame theme={THEMES.paper} chrome={chrome}>
      <Eyebrow>{t('cards.events.eyebrow')}</Eyebrow>
      <Reveal step={1}>
        <div className="mt-3">
          <Hero size={52}>{t(`cards.events.style.${st.kind}`, { event: f.event(st.topEvent), context: f.g })}</Hero>
        </div>
      </Reveal>
      <Reveal step={2}>
        <p className="mt-4 text-[19px] leading-[1.3] font-bold">
          {t('cards.events.line', { count: st.distinct, avg: avg(st.avgEntered) })}
        </p>
        {best?.best?.share != null && (
          <p className="mt-3 overflow-hidden rounded-xl bg-ink px-3.5 py-2.5 text-[15px] leading-[1.35] font-semibold text-paper">
            {/* Deux lignes réservées : la phrase change de longueur selon le mode, la pastille et la liste ne bougent pas. */}
            <motion.span key={shown} className="block min-h-[2.7em]" {...(switched ? sweep(0) : { initial: false })}>
              {bestRank !== null
                ? t('cards.events.bestTop', { event: f.event(best.event), top: f.int(topBucket(bestRank)), scope: words.scope(shown) })
                : t('cards.events.best', { event: f.event(best.event), pct: sharePct(f, best.best.share) })}
            </motion.span>
          </p>
        )}
      </Reveal>
      <Reveal step={3} className="mt-5 flex min-h-0 flex-1 flex-col">
        <div className="mb-1.5 flex items-center justify-between gap-3">
          <p className="m-0 text-xs font-bold tracking-[0.1em] text-quiet">{t('cards.events.list')}</p>
          {/* Un vrai bouton : ailleurs, un tap fait avancer la story. */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              // Le temps de lire le nouveau classement : la story attend 6 s après le dernier changement.
              hold(6000);
              setSwitched(true);
              cycle();
            }}
            aria-label={t('cards.events.modeAria', { mode: words.chip(shown) })}
            className="-my-1 flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full border-[1.5px] px-2.5 text-[11px] font-extrabold tracking-[0.06em] uppercase"
            style={{ borderColor: theme.fg }}
          >
            {words.chip(shown)}
            <ChevronRight size={12} />
          </button>
        </div>
        <ScrollList className="flex-1" fade={theme.bg}>
          <div className="flex flex-col pb-1">
            {events.map((e, i) => {
              const r = rankOf(e, shown);
              const row = (
                <>
                  <span className="truncate text-[15px] font-bold">{f.event(e.event)}</span>
                  <span className="text-xs font-semibold whitespace-nowrap text-quiet">{t('cards.events.comps', { count: e.comps, done: e.comps, offered: e.offered })}</span>
                  <span className="min-w-[74px] text-right font-mono text-[13px] font-bold whitespace-nowrap">
                    {shown === 'pct'
                      ? e.best?.share != null && (switched ? `top ${sharePct(f, e.best.share)}` : <CountUp value={e.best.share} from={1} log step={3} duration={1400} format={(v) => `top ${sharePct(f, v)}`} />)
                      : r !== null ? ord(r) : '–'}
                  </span>
                </>
              );
              const cls = 'grid grid-cols-[minmax(0,1fr)_auto_auto] items-baseline gap-3 border-b border-[rgba(15,15,18,.12)] py-2';
              // La ligne n reçoit les données du nouveau mode, n × 45 ms après la première.
              return switched ? (
                <motion.div key={`${shown}-${i}`} className={cls} {...sweep(i)}>
                  {row}
                </motion.div>
              ) : (
                <Stagger key={e.event} i={i} step={3} className={cls}>
                  {row}
                </Stagger>
              );
            })}
          </div>
        </ScrollList>
      </Reveal>
    </CardFrame>
  );
}

/** Gain entre deux résultats, quelle que soit l'épreuve (MBLD : points, puis temps). */
function resultDelta(f: Fmt, event: string, previous: number, value: number, kind: 'single' | 'average'): string {
  if (event === '333mbf') return mbldDelta(previous, value);
  return `−${f.wca(event, previous - value, kind)}`;
}

function prDelta(f: Fmt, p: PrBroken): string {
  return p.previous === null ? '' : resultDelta(f, p.event, p.previous, p.value, p.kind);
}


export function RecordsCard({ card, chrome }: Props<'records'>) {
  const { t } = useTranslation();
  const f = useFmt();
  const theme = useCardTheme(THEMES.record);
  const prs = card.season.prs;
  const n = prs.length;

  if (n === 0) {
    const top = card.season.events[0]?.event;
    const best = top ? Math.min(...card.wca.results.filter((r) => r.event_id === top && r.best > 0 && card.season.competitions.some((c) => c.competition.id === r.competition_id)).map((r) => r.best)) : null;
    return (
      <CardFrame theme={THEMES.record} chrome={chrome}>
        <Eyebrow>{t('cards.records.eyebrow')}</Eyebrow>
        <Reveal step={1}>
          <p className="mt-4 text-[44px] leading-[.98] font-black tracking-[-0.03em] [font-stretch:120%]">{t('cards.records.noneTitle')}</p>
        </Reveal>
        {top && best && Number.isFinite(best) && (
          <Reveal step={2}>
            <p className="mt-5 text-[22px] leading-[1.25] font-bold">
              {t('cards.records.noneBest', { time: f.wca(top, best, 'single'), event: f.event(top), kind: t('common.single') })}
            </p>
          </Reveal>
        )}
        <Spacer />
      </CardFrame>
    );
  }

  const groups = groupPrs(prs, card.mainEvent);
  const funny = firstFunny(prs);
  return (
    <CardFrame theme={THEMES.record} chrome={chrome}>
      <Eyebrow>{t('cards.records.eyebrow')}</Eyebrow>
      <Reveal step={1} className={n < 10 ? 'mt-1 flex items-end gap-4' : 'mt-1'}>
        <Hero size={n < 10 ? 200 : 150}><CountUp value={n} format={(v) => String(Math.round(v))} /></Hero>
        <p className={`text-[28px] leading-[1.05] font-extrabold [font-stretch:110%] ${n < 10 ? 'mb-3.5 whitespace-pre-line' : 'mt-2'}`}>
          {t('cards.records.label', { count: n, year: YEAR }).replace('\n', n < 10 ? '\n' : ' ')}
        </p>
      </Reveal>
      <Reveal step={2} className={`${n < 10 ? 'mt-6' : 'mt-4'} flex min-h-0 flex-1 flex-col`}>
        <ScrollList className="flex-1" fade={theme.bg}>
          {groups.map((g, gi) => (
            <Stagger key={g.event} i={gi} className="border-t-[1.5px] border-[rgba(15,15,18,.85)] py-3" style={gi === groups.length - 1 ? { borderBottom: '1.5px solid rgba(15,15,18,.85)' } : undefined}>
              <div className="flex items-baseline justify-between">
                <span className="text-[17px] font-extrabold">{f.event(g.event)}</span>
                <span className="text-xs font-bold" style={{ color: theme.quiet }}>{t('cards.records.groupCount', { count: g.count })}</span>
              </div>
              {g.chains.map((c) => {
                const last = c.steps[c.steps.length - 1]!;
                const values = c.start === null ? c.steps : [c.start, ...c.steps];
                // Gain depuis le PR d'avant l'année, ou depuis le premier résultat si l'épreuve est nouvelle.
                const from = c.start ?? (c.steps.length > 1 ? c.steps[0]! : null);
                const delta = from === null ? '' : resultDelta(f, g.event, from, last, c.kind);
                // PR seulement égalé dans l'année (fréquent en FMC) : pas d'écart à afficher.
                const tied = from !== null && from === last;
                return (
                  <div key={c.kind} className="mt-1.5 grid grid-cols-[62px_minmax(0,1fr)_auto] items-start gap-2">
                    <span className="pt-px text-xs font-semibold" style={{ color: theme.quiet }}>{t(`common.${c.kind}`)}</span>
                    <span className="flex flex-wrap items-baseline gap-x-1 font-mono text-[14px] leading-[1.45]">
                      {values.map((v, i) => (
                        <span key={i} className="whitespace-nowrap">
                          {i === values.length - 1 ? <b className="font-bold">{f.wca(g.event, v, c.kind)}</b> : <span style={{ color: theme.quiet }}>{f.wca(g.event, v, c.kind)}</span>}
                          {i < values.length - 1 && <span style={{ color: theme.quiet }}>{values[i + 1] === v ? ' =' : ' →'}</span>}
                        </span>
                      ))}
                    </span>
                    <span className="rounded-md bg-ink px-[7px] py-[3px] font-mono text-[12px] font-bold whitespace-nowrap text-record">{tied ? t('cards.records.tied') : delta || t('cards.records.first')}</span>
                  </div>
                );
              })}
            </Stagger>
          ))}
        </ScrollList>
      </Reveal>
      {funny && <FunnyLine funny={funny.funny} event={funny.event} value={f.wca(funny.event, funny.value, funny.kind)} kind={t(`common.${funny.kind}`)} />}
    </CardFrame>
  );
}

export function HighlightCard({ card, chrome }: Props<'highlight'>) {
  const { t } = useTranslation();
  const f = useFmt();
  const h = card.season.highlight!;
  const comp = card.wca.competitions.get(h.competitionId);
  const event = f.event(h.event);

  let big: string;
  // Couleurs des records comme sur le site WCA : NR vert, record continental jaune, WR rouge.
  let theme = THEMES.comp;
  let line: string;
  let sub: string;
  if (h.type === 'record') {
    // NR, record continental (ER, AsR, NAR, SAR, AfR, OcR) ou WR.
    const code = h.record!;
    const scope = code === 'WR' ? 'world' : code === 'NR' ? 'national' : 'continental';
    theme = scope === 'national' ? THEMES.habit : scope === 'continental' ? THEMES.record : THEMES.comp;
    const iso = card.wca.person.person.country_iso2;
    const country = new Intl.DisplayNames([f.locale], { type: 'region' }).of(iso) ?? iso;
    big = code;
    line = t(`cards.highlight.recordLine.${scope}`, {
      continent: t(`cards.highlight.continent.${code}`, { defaultValue: code }),
      country,
      ofCountry: ofCountryFr(country),
      event,
      kind: t(`common.${h.recordKind ?? 'single'}`),
    });
    sub = t(`cards.highlight.recordSub.${scope}`);
  } else if (h.type === 'podium' || h.type === 'final') {
    big = f.ordinal(h.pos!);
    line = t(`cards.highlight.${h.type}`, { event });
    sub = t(h.type === 'podium' && h.pos === 1 ? 'cards.highlight.winSub' : `cards.highlight.${h.type}Sub`);
  } else {
    const p = h.pr!;
    big = prDelta(f, p) || f.wca(p.event, p.value, p.kind);
    line = t('cards.highlight.pr', { event, kind: t(`common.${p.kind}`) });
    sub = p.previous !== null ? t('cards.highlight.prSub', { from: f.wca(p.event, p.previous, p.kind), to: f.wca(p.event, p.value, p.kind) }) : '';
  }

  // "3 victoires cette année. La plus belle :" quand il y a plusieurs résultats du même genre.
  const manyKey =
    h.count > 1 && h.type !== 'pr'
      ? `cards.highlight.many.${h.type === 'podium' ? (h.pos === 1 ? 'wins' : 'podiums') : h.type === 'record' ? 'records' : 'finals'}`
      : null;

  return (
    <CardFrame theme={theme} chrome={chrome}>
      <Eyebrow>{t('cards.highlight.eyebrow')}</Eyebrow>
      {manyKey && (
        <Reveal step={1}>
          <p className="mt-2 text-[17px] leading-[1.3] font-bold">{t(manyKey, { count: h.count })}</p>
        </Reveal>
      )}
      <Reveal step={1} className="mt-2">
        <Hero size={190} mono={h.type === 'pr'}>{big}</Hero>
      </Reveal>
      <Reveal step={2}>
        <p className="mt-5 text-[30px] leading-[1.08] font-extrabold [font-stretch:110%]">{line}</p>
        {sub && <p className="mt-3 text-[17px] leading-[1.35] font-semibold">{sub}</p>}
      </Reveal>
      {/* La compétition juste sous le moment fort : en bas de carte, on ne voyait pas le lien. */}
      {comp && (
        <Reveal step={2}>
          <div className="mt-4 rounded-2xl bg-ink px-4 py-3 text-paper">
            <div className="text-[17px] leading-tight font-bold">{comp.name}</div>
            <div className="mt-0.5 text-sm text-quiet">
              {cityName(comp.city)} · {f.date(comp.start_date)}
            </div>
          </div>
        </Reveal>
      )}
      <Spacer />
      <TallyRow tally={card.tally} />
    </CardFrame>
  );
}

/** "21 %", ou "0,4 %" sous 1 % pour ne pas afficher "top 0 %". */
const MEDALS = [
  ['gold', '#FFD23F'],
  ['silver', '#C9CED6'],
  ['bronze', '#D08A4E'],
] as const;

/** Couleurs WCA : NR vert, record continental jaune, WR rouge. */
const recordColor = (code: string) => (code === 'NR' ? '#21C16B' : code === 'WR' ? '#FF4D3D' : '#FFD23F');

/** Bilan de l'année sous le moment fort : podiums en finale et records. */
function TallyRow({ tally }: { tally: Tally }) {
  const { t } = useTranslation();
  const medals = MEDALS.filter(([k]) => tally[k] > 0);
  const total = tally.gold + tally.silver + tally.bronze;
  if (!total && !tally.records.length) return null;
  return (
    <Reveal step={3}>
      <p className="mb-1.5 text-xs font-bold tracking-[0.1em]">{t('cards.highlight.year')}</p>
      <div className="flex flex-wrap items-stretch gap-1.5">
        {total > 0 && (
          <div className="rounded-2xl bg-ink px-3.5 py-2 text-paper">
            <div className="text-[17px] leading-tight font-extrabold">{t('cards.highlight.medals', { count: total })}</div>
            <div className="mt-1 flex flex-wrap gap-x-2.5 gap-y-0.5 text-[13px] font-semibold text-quiet">
              {medals.map(([k, color]) => (
                <span key={k} className="flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
                  {t(`cards.highlight.medal.${k}`, { count: tally[k] })}
                </span>
              ))}
            </div>
          </div>
        )}
        {tally.records.map((r) => (
          <div key={r.code} className="flex items-center rounded-2xl bg-ink px-3.5 py-2 font-mono text-[17px] font-bold text-paper">
            {r.count}&nbsp;<span style={{ color: recordColor(r.code) }}>{r.code}</span>
          </div>
        ))}
      </div>
    </Reveal>
  );
}

function sharePct(f: Fmt, share: number): string {
  return f.top(share);
}

export function JumpCard({ card, chrome }: Props<'jump'>) {
  const { t } = useTranslation();
  const f = useFmt();
  const [best, ...rest] = card.jumps;
  const j = best!;
  const event = f.event(j.pr.event);
  const kind = t(`common.${j.pr.kind}`);
  const others = rest.filter((x) => x.from !== null && x.gain > 0).slice(0, 3);

  const theme = useCardTheme(THEMES.ink);
  // Sur fond noir, le jaune fait ressortir les chiffres ; sur une case colorée, la couleur du texte.
  const accent = theme === THEMES.ink ? '#FFD23F' : theme.accent;
  return (
    <CardFrame theme={THEMES.ink} chrome={chrome}>
      <Eyebrow>
        <span style={{ color: accent }}>{t('cards.jump.eyebrow')}</span>
      </Eyebrow>
      <Reveal step={1} className="mt-2.5">
        <Hero size={104} style={{ color: accent }}>
          {/* Le classement descend du point de départ (ou de 100 %) jusqu'au nouveau top. */}
          <CountUp value={j.to} from={j.from ?? 1} log duration={1500} format={(v) => t('cards.jump.top', { pct: sharePct(f, v) })} />
        </Hero>
      </Reveal>
      <Reveal step={2}>
        <p className="mt-4 text-[22px] leading-[1.2] font-bold">
          {j.from === null
            ? t('cards.jump.first', { event, kind, to: sharePct(f, j.to) })
            : t('cards.jump.line', { event, kind, from: sharePct(f, j.from), to: sharePct(f, j.to) })}
        </p>
      </Reveal>

      {j.from !== null && (
        <Reveal step={3} className="mt-4">
          <p className="text-[17px] leading-[1.35] font-semibold">
            <Trans i18nKey="cards.jump.passed" values={{ pct: f.pctBelow(j.gain) }} components={[<b style={{ color: accent }} key="0" />]} />
          </p>
        </Reveal>
      )}

      {others.length > 0 && (
        <Reveal step={4} className="mt-7">
          <p className="mb-1 text-xs font-bold tracking-[0.1em] text-quiet">{t('cards.jump.others')}</p>
          {others.map((o) => (
            <div key={`${o.pr.event}-${o.pr.kind}-${o.pr.competitionId}-${o.pr.roundTypeId}`} className="flex items-baseline justify-between border-b border-graphite py-2.5 text-[15px]">
              <span className="font-bold">
                {f.event(o.pr.event)} <span className="font-medium text-quiet">{t(`common.${o.pr.kind}`)}</span>
              </span>
              <span className="font-mono text-sm">
                <span className="text-quiet">top {sharePct(f, o.from!)} → </span>
                <b style={{ color: accent }}>top {sharePct(f, o.to)}</b>
              </span>
            </div>
          ))}
        </Reveal>
      )}
      <Spacer />
      <p className="m-0 text-[11px] leading-[1.4] text-quiet">{t('cards.jump.foot')}</p>
    </CardFrame>
  );
}

export function BiggestCard({ card, chrome }: Props<'biggest'>) {
  const { t } = useTranslation();
  const f = useFmt();
  const b = card.biggest;
  const c = b.visit.competition;
  return (
    <CardFrame theme={THEMES.time} chrome={chrome}>
      <Eyebrow>{t('cards.biggest.eyebrow')}</Eyebrow>
      <Reveal step={1} className="mt-2">
        <Hero size={170}><CountUp value={b.competitors} format={(v) => f.int(Math.round(v))} duration={1500} /></Hero>
        <p className="mt-1 text-[28px] leading-[1.05] font-extrabold [font-stretch:110%]">
          {t('cards.biggest.competitors', { count: b.competitors })}
          {b.countries > 1 && <> {t('cards.biggest.countries', { count: b.countries })}</>}
        </p>
      </Reveal>
      <Reveal step={2}>
        <div className="mt-6 rounded-2xl bg-ink px-4 py-3.5 text-paper">
          <div className="text-lg leading-tight font-bold">{c.name}</div>
          <div className="mt-0.5 text-sm text-quiet">
            {cityName(c.city)} · {f.date(c.start_date)}
          </div>
        </div>
      </Reveal>
      <Spacer />
      <Reveal step={3} className="flex flex-col gap-2">
        {b.best && <p className="text-[19px] leading-[1.3] font-bold">{t('cards.biggest.you', { pos: f.ordinal(b.best.pos), event: f.event(b.best.event), round: t(`cards.biggest.round.${b.best.round}`) })}</p>}
        {b.smallest && <p className="text-[15px] leading-[1.35] font-semibold text-quiet">{t('cards.biggest.smallest', { name: b.smallest.name, count: b.smallest.competitors })}</p>}
      </Reveal>
    </CardFrame>
  );
}

export function StaffCard({ card, chrome }: Props<'staff'>) {
  const { t } = useTranslation();
  const f = useFmt();
  const list = card.staff;
  const n = list.length;
  // Rôles par compétition : orga seulement, délégation seulement, ou les deux à la fois.
  const roleOf = (s: StaffedCompetition) => (s.organizer && s.delegate ? 'both' : s.organizer ? 'organizer' : 'delegate');
  const counts = { organizer: 0, delegate: 0, both: 0 };
  for (const s of list) counts[roleOf(s)]++;
  const people = list.reduce((sum, s) => sum + (s.competition.competitors ?? 0), 0);
  const theme = useCardTheme(THEMES.habit);
  return (
    <CardFrame theme={THEMES.habit} chrome={chrome}>
      <Eyebrow>{t('cards.staff.eyebrow')}</Eyebrow>
      {/* Texte sous le chiffre : à côté, il frôlait le bord de la carte. */}
      <Reveal step={1} className="mt-1">
        <Hero size={170}><CountUp value={n} format={(v) => String(Math.round(v))} /></Hero>
        <p className="mt-2 text-[28px] leading-[1.05] font-extrabold [font-stretch:110%]">{t('cards.staff.label', { count: n }).replace('\n', ' ')}</p>
      </Reveal>
      <Reveal step={2}>
        {people > 0 && <p className="mt-4 text-[22px] leading-[1.2] font-extrabold"><CountUp value={people} step={2} format={(v) => t('cards.staff.people', { n: f.int(Math.round(v)) })} /></p>}
      </Reveal>
      <Reveal step={3} className="mt-5 flex min-h-0 flex-1 flex-col">
        <ScrollList className="flex-1" fade={theme.bg}>
          <div className="flex flex-col pb-1">
            {list.map((s, i) => (
              <Stagger key={s.competition.id} i={i} step={3} className="border-b-[1.5px] border-[rgba(15,15,18,.25)] py-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-[16px] font-extrabold">{s.competition.name}</span>
                  {(s.competition.competitors ?? 0) > 0 && <span className="shrink-0 text-xs font-bold" style={{ color: theme.quiet }}>{t('cards.staff.competitors', { count: s.competition.competitors })}</span>}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1">
                  <span className="text-[13px] font-semibold" style={{ color: theme.quiet }}>{cityName(s.competition.city)} · {f.date(s.competition.start_date)}</span>
                  <span className="rounded-md bg-ink px-1.5 py-0.5 text-[11px] font-bold text-paper">{t(`cards.staff.role.${roleOf(s)}`, { context: f.g })}</span>
                </div>
              </Stagger>
            ))}
          </div>
        </ScrollList>
      </Reveal>
    </CardFrame>
  );
}
