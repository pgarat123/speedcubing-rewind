import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { CardBoundary } from './CardBoundary';
import { CARD_H, CARD_W, StoryHoldCtx, type ChromeProps } from './CardFrame';
import type { CardSpec } from './build';
import { renderCard } from './cards';

/** Temps d'affichage d'une carte avant de passer à la suivante (assez pour tout lire). */
const CARD_MS = 12000;
/** Un appui plus long que ça met en pause au lieu d'avancer. */
const HOLD_MS = 220;
/** Glissé minimal (px d'écran) pour changer de carte ou fermer. */
const SWIPE_PX = 40;

/**
 * Passage d'une carte à l'autre en cube, comme les stories : la carte
 * suivante pivote sur l'arête commune pendant que l'autre s'éloigne et
 * s'assombrit. `dir` vaut 1 en avançant, -1 en reculant.
 */
const CUBE_EASE = [0.32, 0.72, 0, 1] as const;
const cube = {
  enter: (dir: number) => ({ x: `${dir * 100}%`, rotateY: dir * 90, transformOrigin: dir > 0 ? '0% 50%' : '100% 50%' }),
  center: { x: '0%', rotateY: 0 },
  exit: (dir: number) => ({ x: `${-dir * 100}%`, rotateY: -dir * 90, transformOrigin: dir > 0 ? '100% 50%' : '0% 50%', pointerEvents: 'none' as const }),
};
/** Voile sombre sur la face qui tourne : seule l'opacité bouge, moins coûteux qu'un filtre. */
const shade = { enter: { opacity: 0.5 }, center: { opacity: 0 }, exit: { opacity: 0.5 } };

export default function Player({ cards, onClose }: { cards: CardSpec[]; onClose: () => void }) {
  const { t } = useTranslation();
  const [[index, dir], setPage] = useState<[number, number]>([0, 1]);
  const setIndex = useCallback((f: (i: number) => number) => setPage(([i]) => {
    const n = f(i);
    return [n, n >= i ? 1 : -1];
  }), []);
  const [held, setHeld] = useState(false);
  const [hidden, setHidden] = useState(document.hidden);
  // Défilement d'une liste dans une carte : pause, puis reprise 2 s après le dernier mouvement.
  const [scrolling, setScrolling] = useState(false);
  const scrollTimer = useRef<number | undefined>(undefined);
  const hold = useCallback(() => {
    setScrolling(true);
    window.clearTimeout(scrollTimer.current);
    scrollTimer.current = window.setTimeout(() => setScrolling(false), 2000);
  }, []);
  const scale = useFitScale();
  const pressAt = useRef(0);
  const pressPos = useRef({ x: 0, y: 0 });
  const holdTimer = useRef<number | undefined>(undefined);

  const total = cards.length;
  const next = useCallback(() => setIndex((i) => Math.min(i + 1, total - 1)), [total, setIndex]);
  const prev = useCallback(() => setIndex((i) => Math.max(i - 1, 0)), [setIndex]);
  // Fin du minuteur d'une carte : n'avance que si cette carte est encore celle affichée
  // (la carte qui sort pendant la transition finit parfois son animation).
  const advanceFrom = useCallback((from: number) => setIndex((i) => (i === from ? Math.min(from + 1, total - 1) : i)), [total, setIndex]);

  useEffect(() => {
    const onVis = () => setHidden(document.hidden);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        next();
      } else if (e.key === 'ArrowLeft') prev();
      else if (e.key === 'Escape') onClose();
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('keydown', onKey);
    };
  }, [next, prev, onClose]);

  const onPointerDown = (e: PointerEvent) => {
    if ((e.target as HTMLElement).closest('button, a, select, input')) return;
    pressAt.current = Date.now();
    pressPos.current = { x: e.clientX, y: e.clientY };
    holdTimer.current = window.setTimeout(() => setHeld(true), HOLD_MS);
  };
  const onPointerUp = (e: PointerEvent) => {
    window.clearTimeout(holdTimer.current);
    if (!pressAt.current) return;
    const wasHold = Date.now() - pressAt.current >= HOLD_MS;
    pressAt.current = 0;
    setHeld(false);
    // Glissé : à gauche la suivante, à droite la précédente, vers le bas on ferme.
    const dx = e.clientX - pressPos.current.x;
    const dy = e.clientY - pressPos.current.y;
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) next();
      else prev();
      return;
    }
    if (dy > SWIPE_PX * 2 && dy > Math.abs(dx) * 1.5) {
      onClose();
      return;
    }
    if (wasHold) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    if (e.clientX - rect.left < rect.width * 0.3) prev();
    else next();
  };

  const isLast = index === total - 1;
  const chrome: ChromeProps = {
    index,
    total,
    paused: held || hidden || scrolling,
    durationMs: isLast ? null : CARD_MS,
    onDone: () => advanceFrom(index),
    onClose,
  };

  return (
    // pinch-zoom seul : les glissés arrivent jusqu'ici (les listes d'une carte défilent quand même).
    <div className="fixed inset-0 flex items-center justify-center overflow-hidden bg-black" style={{ touchAction: 'pinch-zoom' }}>
      <div
        className="relative select-none"
        style={{ width: CARD_W * scale, height: CARD_H * scale }}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          window.clearTimeout(holdTimer.current);
          pressAt.current = 0;
          setHeld(false);
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className="absolute top-0 left-0" style={{ width: CARD_W, height: CARD_H, transform: `scale(${scale})`, transformOrigin: 'top left', perspective: 1400 }}>
          <AnimatePresence initial={false} custom={dir}>
            <motion.div
              key={index}
              custom={dir}
              variants={cube}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.6, ease: CUBE_EASE }}
              className="absolute inset-0 overflow-hidden rounded-[20px] backface-hidden max-sm:rounded-none"
              style={{ willChange: 'transform' }}
              aria-live="polite"
            >
              <StoryHoldCtx.Provider value={hold}>
                <CardBoundary resetKey={index} onError={() => (index < total - 1 ? advanceFrom(index) : onClose())}>
                  {renderCard(cards[index]!, chrome)}
                </CardBoundary>
              </StoryHoldCtx.Provider>
              <motion.div aria-hidden="true" variants={shade} transition={{ duration: 0.6, ease: CUBE_EASE }} className="pointer-events-none absolute inset-0 bg-black" />
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
      {/* Navigation explicite pour le clavier et les lecteurs d'écran (les zones de tap ne sont pas focusables). */}
      <div className="sr-only">
        <button type="button" onClick={prev} disabled={index === 0}>{t('story.previous')}</button>
        <button type="button" onClick={next} disabled={isLast}>{t('story.next')}</button>
      </div>
    </div>
  );
}

/** Échelle qui fait tenir la carte 405 × 720 dans la fenêtre, plein écran sur mobile. */
function useFitScale(): number {
  const compute = () => Math.min(window.innerWidth / CARD_W, window.innerHeight / CARD_H);
  const [scale, setScale] = useState(compute);
  useEffect(() => {
    const onResize = () => setScale(compute());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return scale;
}
