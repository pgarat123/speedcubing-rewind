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

export default function Player({ cards, onClose }: { cards: CardSpec[]; onClose: () => void }) {
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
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
  const holdTimer = useRef<number | undefined>(undefined);

  const total = cards.length;
  const next = useCallback(() => setIndex((i) => Math.min(i + 1, total - 1)), [total]);
  const prev = useCallback(() => setIndex((i) => Math.max(i - 1, 0)), []);
  // Fin du minuteur d'une carte : n'avance que si cette carte est encore celle affichée
  // (la carte qui sort pendant la transition finit parfois son animation).
  const advanceFrom = useCallback((from: number) => setIndex((i) => (i === from ? Math.min(from + 1, total - 1) : i)), [total]);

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
    holdTimer.current = window.setTimeout(() => setHeld(true), HOLD_MS);
  };
  const onPointerUp = (e: PointerEvent) => {
    window.clearTimeout(holdTimer.current);
    if (!pressAt.current) return;
    const wasHold = Date.now() - pressAt.current >= HOLD_MS;
    pressAt.current = 0;
    setHeld(false);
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
    <div className="fixed inset-0 flex items-center justify-center overflow-hidden bg-black" style={{ touchAction: 'manipulation' }}>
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
        <div className="absolute top-0 left-0 overflow-hidden rounded-[20px] max-sm:rounded-none" style={{ width: CARD_W, height: CARD_H, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
          <AnimatePresence initial={false} mode="popLayout">
            <motion.div
              key={index}
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              aria-live="polite"
            >
              <StoryHoldCtx.Provider value={hold}>
                <CardBoundary resetKey={index} onError={() => (index < total - 1 ? advanceFrom(index) : onClose())}>
                  {renderCard(cards[index]!, chrome)}
                </CardBoundary>
              </StoryHoldCtx.Provider>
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
