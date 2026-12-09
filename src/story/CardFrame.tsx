import { motion, useReducedMotion } from 'motion/react';
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { YEAR } from '../config';
import { Close, Download } from '../ui/icons';
import { exportCard } from './exportCard';

export const CARD_W = 405;
export const CARD_H = 720;

export interface Theme {
  bg: string;
  fg: string;
  /** Couleur d'accent (eyebrow, chiffres). */
  accent: string;
  /** Texte secondaire. */
  quiet: string;
}

export const THEMES = {
  ink: { bg: '#0F0F12', fg: '#F6F4EE', accent: '#F6F4EE', quiet: '#A8A8B3' },
  inkComp: { bg: '#0F0F12', fg: '#F6F4EE', accent: '#FF4D3D', quiet: '#A8A8B3' },
  inkTime: { bg: '#0F0F12', fg: '#F6F4EE', accent: '#FF8A1F', quiet: '#A8A8B3' },
  inkHabit: { bg: '#0F0F12', fg: '#F6F4EE', accent: '#21C16B', quiet: '#A8A8B3' },
  travel: { bg: '#2457E6', fg: '#F6F4EE', accent: '#F6F4EE', quiet: '#DCE4FF' },
  record: { bg: '#FFD23F', fg: '#0F0F12', accent: '#0F0F12', quiet: '#4A4232' },
  comp: { bg: '#FF4D3D', fg: '#0F0F12', accent: '#0F0F12', quiet: '#3D1410' },
  habit: { bg: '#21C16B', fg: '#0F0F12', accent: '#0F0F12', quiet: '#0E3B21' },
  paper: { bg: '#F6F4EE', fg: '#0F0F12', accent: '#FF4D3D', quiet: '#5A5A64' },
  time: { bg: '#FF8A1F', fg: '#0F0F12', accent: '#0F0F12', quiet: '#4A2A0A' },
  graphite: { bg: '#26262D', fg: '#F6F4EE', accent: '#FFD23F', quiet: '#A8A8B3' },
} satisfies Record<string, Theme>;

const ThemeCtx = createContext<Theme>(THEMES.ink);
export const useTheme = () => useContext(ThemeCtx);

/** Vibration de la story (sans effet en mode léger). */
export const VibrateCtx = createContext<(pattern: number | number[]) => void>(() => undefined);

/** Couleur de la case du cube de la carte affichée : elle devient son fond. */
export const CardColorCtx = createContext<string | null>(null);
/** Thème de chaque couleur de case (texte foncé, sauf sur le bleu). */
const BY_STICKER: Record<string, Theme> = {
  '#F6F4EE': { ...THEMES.paper, accent: '#0F0F12' },
  '#FFD23F': THEMES.record,
  '#FF4D3D': THEMES.comp,
  '#FF8A1F': THEMES.time,
  '#2457E6': THEMES.travel,
  '#21C16B': THEMES.habit,
};
/** Le thème de la carte : celui de sa case dans le cube, sinon le sien. */
export function useCardTheme(own: Theme): Theme {
  const c = useContext(CardColorCtx);
  return (c && BY_STICKER[c]) || own;
}

export interface ChromeProps {
  index: number;
  total: number;
  paused: boolean;
  /** Durée d'affichage avant passage automatique, null pour ne pas avancer seul. */
  durationMs: number | null;
  onDone: () => void;
  onClose: () => void;
}

/** Carte 9:16 de 405 × 720 px avec la barre de progression, le logo texte et le bouton fermer. */
export function CardFrame({ theme: own, chrome, children, cardRef }: { theme: Theme; chrome: ChromeProps; children: ReactNode; cardRef?: React.RefObject<HTMLDivElement | null> }) {
  const { t } = useTranslation();
  const theme = useCardTheme(own);
  const ownRef = useRef<HTMLDivElement>(null);
  const ref = cardRef ?? ownRef;
  const [exporting, setExporting] = useState(false);
  // Pendant l'export et un court instant après (le temps de lire la confirmation), la story ne bouge plus.
  const [saved, setSaved] = useState(false);
  const paused = chrome.paused || exporting || saved;
  const dark = theme.fg === '#0F0F12';
  const segOff = dark ? 'rgba(15,15,18,.22)' : 'rgba(246,244,238,.28)';
  return (
    <ThemeCtx.Provider value={theme}>
      <div
        ref={ref}
        data-card
        className="relative flex flex-col overflow-hidden px-7 pt-[76px] pb-7"
        // --color-quiet : le texte secondaire suit le fond (les encadrés sombres le remettent en gris clair).
        style={{ width: CARD_W, height: CARD_H, background: theme.bg, color: theme.fg, '--color-quiet': theme.quiet } as CSSProperties}
      >
        <div className="absolute inset-x-0 top-0 flex flex-col gap-3 px-4 pt-3.5">
          <div className="flex gap-[3px]" data-export-ignore="true" role="progressbar" aria-valuemin={1} aria-valuemax={chrome.total} aria-valuenow={chrome.index + 1} aria-label={t('story.progress', { n: chrome.index + 1, total: chrome.total })}>
            {Array.from({ length: chrome.total }, (_, i) => (
              <div key={i} className="h-[3px] flex-1 overflow-hidden rounded-sm" style={{ background: i < chrome.index ? theme.fg : segOff }}>
                {i === chrome.index && (
                  <div
                    key={`${chrome.index}`}
                    className={`h-full w-full ${chrome.durationMs ? 'seg-fill' : ''} ${paused ? 'paused' : ''}`}
                    style={{ background: theme.fg, '--seg-duration': `${chrome.durationMs ?? 0}ms` } as CSSProperties}
                    onAnimationEnd={chrome.onDone}
                  />
                )}
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-extrabold tracking-[0.16em] [font-stretch:115%]">SPEEDCUBING REWIND {YEAR}</span>
            <div className="-my-3 -mr-3 flex items-center" data-export-ignore="true">
            {!cardRef && (
              <button
                type="button"
                aria-label={t('story.saveCard')}
                title={t('story.saveCard')}
                disabled={exporting}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!ref.current) return;
                  setExporting(true);
                  void exportCard(ref.current, `speedcubing-rewind-${YEAR}-${chrome.index + 1}.png`, 'auto', t('cards.recap.shareText', { year: YEAR }))
                    .then(() => {
                      setSaved(true);
                      window.setTimeout(() => setSaved(false), 2500);
                    })
                    .finally(() => setExporting(false));
                }}
                className="flex size-11 cursor-pointer items-center justify-center disabled:opacity-40"
              >
                <Download />
              </button>
            )}
            <button
              type="button"
              aria-label={t('common.closeStory')}
              onClick={(e) => {
                e.stopPropagation();
                chrome.onClose();
              }}
              className="flex size-11 cursor-pointer items-center justify-center"
            >
              <Close />
            </button>
            </div>
          </div>
        </div>
        {children}
        {(exporting || saved) && (
          <div data-export-ignore="true" role="status" className="pointer-events-none absolute inset-x-0 top-[66px] z-10 flex justify-center">
            <span className="rounded-full bg-ink/90 px-4 py-2 text-[13px] font-bold text-paper shadow-[0_8px_24px_rgba(0,0,0,.35)]">
              {exporting ? t('story.saving') : t('story.saved')}
            </span>
          </div>
        )}
      </div>
    </ThemeCtx.Provider>
  );
}

/** Délai d'apparition d'un `Reveal` de cette étape, en secondes. */
export const stepDelay = (step: number) => 0.2 + step * 0.2;

/**
 * Chiffre qui défile jusqu'à sa valeur quand la carte apparaît : compteur
 * montant (compétitions, km), ou descendant en échelle log pour un
 * classement (« top 100 % » → « top 7 % »). Sans animation si l'utilisateur
 * a demandé de réduire les mouvements.
 */
export function CountUp({
  value,
  format,
  from = 0,
  step = 1,
  duration = 2400,
  log = false,
}: {
  value: number;
  format: (v: number) => string;
  from?: number;
  /** Étape du Reveal qui contient le chiffre : le défilement commence avec lui. */
  step?: number;
  duration?: number;
  log?: boolean;
}) {
  const reduce = useReducedMotion();
  const [v, setV] = useState(reduce ? value : from);
  useEffect(() => {
    if (reduce || value === from) {
      setV(value);
      return;
    }
    let raf = 0;
    const start = performance.now() + stepDelay(step) * 1000;
    const tick = (now: number) => {
      const k = Math.min(1, Math.max(0, (now - start) / duration));
      // Ease-out exponentiel : départ rapide, puis longue approche très douce
      // de la valeur finale.
      const e = k >= 1 ? 1 : 1 - 2 ** (-10 * k);
      setV(log && from > 0 && value > 0 ? Math.exp(Math.log(from) + (Math.log(value) - Math.log(from)) * e) : from + (value - from) * e);
      if (k < 1) raf = requestAnimationFrame(tick);
      else setV(value);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, from, step, duration, log, reduce]);
  // Largeur réservée dès le départ (la plus large des deux bornes) : le texte
  // autour ne bouge pas, et Hero mesure la bonne taille au premier rendu.
  return (
    <span className="inline-grid tabular-nums">
      <span aria-hidden="true" className="invisible col-start-1 row-start-1">{format(value)}</span>
      <span aria-hidden="true" className="invisible col-start-1 row-start-1">{format(from)}</span>
      <span className="col-start-1 row-start-1">{format(v)}</span>
    </span>
  );
}

/** Ligne d'une liste qui entre après la précédente (arrêts, compétitions, PR). */
export function Stagger({
  i,
  step = 2,
  gap = 0.09,
  children,
  className,
  style,
}: {
  i: number;
  step?: number;
  /** Écart entre deux lignes, en secondes. */
  gap?: number;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <motion.div
      className={className}
      style={style}
      initial={{ opacity: 0, x: -14 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.55, delay: stepDelay(step) + 0.15 + Math.min(i, 12) * gap, ease: [0.2, 0.8, 0.2, 1] }}
    >
      {children}
    </motion.div>
  );
}

/** Apparition en fondu montant, décalée selon `step`. */
export function Reveal({ step = 0, children, className, style }: { step?: number; children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <motion.div
      className={className}
      style={style}
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, delay: stepDelay(step), ease: [0.2, 0.8, 0.2, 1] }}
    >
      {children}
    </motion.div>
  );
}

export function Eyebrow({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return (
    <Reveal>
      <p className="mt-5 text-[13px] font-extrabold tracking-[0.14em]" style={{ color: theme.accent }}>
        {children}
      </p>
    </Reveal>
  );
}

/**
 * Chiffre héros en Archivo Expanded Black, réduit automatiquement s'il
 * dépasse la largeur de la carte (12 345 km, 1:07.84...).
 */
export function Hero({ children, size, className = '', style, mono = false }: { children: ReactNode; size: number; className?: string; style?: CSSProperties; mono?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.fontSize = `${size}px`;
    // Largeur utile du parent, padding exclu (sinon le texte déborde dans la marge des tuiles).
    const parent = el.parentElement;
    const cs = parent ? getComputedStyle(parent) : null;
    const avail = parent && cs ? parent.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) : el.clientWidth;
    if (el.scrollWidth > avail) el.style.fontSize = `${Math.floor((size * avail) / el.scrollWidth)}px`;
  });
  return (
    <div
      ref={ref}
      className={`w-max max-w-none leading-[.86] font-black whitespace-nowrap ${mono ? 'font-mono tracking-[-0.04em]' : 'tracking-[-0.04em] [font-stretch:125%]'} ${className}`}
      style={{ fontSize: size, ...style }}
    >
      {children}
    </div>
  );
}

/**
 * Titre sur plusieurs lignes dont la taille baisse tant qu'un mot dépasse
 * la largeur ("communauté." à 46 px ne tient pas sur une ligne de carte).
 */
export function FitTitle({ children, size, className = '' }: { children: ReactNode; size: number; className?: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let px = size;
    el.style.fontSize = `${px}px`;
    while (el.scrollWidth > el.clientWidth && px > size * 0.6) {
      px -= 2;
      el.style.fontSize = `${px}px`;
    }
  });
  return (
    <h2 ref={ref} className={className} style={{ fontSize: size }}>
      {children}
    </h2>
  );
}

export function Spacer() {
  return <div className="grow" />;
}

/** Retire les emojis et symboles en tête des noms de sessions csTimer ("🧩 2x2 cll" → "2x2 cll"). */
export function cleanName(name: string): string {
  return name.replace(/^[\p{Extended_Pictographic}\p{Regional_Indicator}\u{1F3FB}-\u{1F3FF}\uFE0F\u200D\s]+/u, '').trim() || name;
}

/** Permet à une carte de mettre la story en pause un instant (défilement d'une liste). */
export const StoryHoldCtx = createContext<(ms?: number) => void>(() => undefined);

/**
 * Liste qui défile à l'intérieur d'une carte quand elle est trop longue
 * (tous les PR, toutes les villes). Un dégradé indique qu'il y a une suite,
 * et la story se met en pause pendant le défilement.
 */
export function ScrollList({ children, className = '', fade }: { children: ReactNode; className?: string; fade: string }) {
  const hold = useContext(StoryHoldCtx);
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ top: false, bottom: false });
  const update = () => {
    const el = ref.current;
    if (!el) return;
    setEdges({ top: el.scrollTop > 2, bottom: el.scrollTop + el.clientHeight < el.scrollHeight - 2 });
  };
  useLayoutEffect(update, [children]);
  return (
    <div className={`relative min-h-0 overflow-hidden ${className}`}>
      <div
        ref={ref}
        onScroll={() => {
          update();
          hold();
        }}
        className="h-full overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{ touchAction: 'pan-y' }}
      >
        {children}
      </div>
      {/* Les dégradés débordent d'1 px et sont opaques avant le bord : la mise à l'échelle de la carte laissait passer un liseré. */}
      {edges.top && <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 -top-px h-7" style={{ background: `linear-gradient(${fade} 20%, transparent)` }} />}
      {edges.bottom && <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 -bottom-px h-12" style={{ background: `linear-gradient(transparent, ${fade} 80%)` }} />}
    </div>
  );
}
