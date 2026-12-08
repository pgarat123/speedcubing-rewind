import { animate, AnimatePresence, motion, useMotionValue, useReducedMotion, type AnimationPlaybackControls, type MotionValue } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { CardBoundary } from './CardBoundary';
import { CARD_H, CARD_W, StoryHoldCtx, type ChromeProps } from './CardFrame';
import type { CardSpec } from './build';
import { renderCard } from './cards';
import { cubeLayout } from './cube';
import { CENTER_CAMERA, coverCamera, CubeLayoutCtx, CubeScene, INTRO_CAMERA, TILT, type Camera, type CubeMotion } from './CubeScene';

/** Temps d'affichage d'une carte avant de passer à la suivante (assez pour tout lire). */
const CARD_MS = 12000;
/** Un appui plus long que ça met en pause au lieu d'avancer. */
const HOLD_MS = 220;
/** Glissé minimal (px d'écran) pour changer de carte ou fermer. */
const SWIPE_PX = 40;

/**
 * Passage d'une carte à l'autre dans une même face du cube : glissé
 * horizontal entre deux cases d'une ligne, vertical quand on change de
 * ligne. `none` : la carte change sous la scène du cube, qui la cache.
 */
type Turn = { dir: number; kind: 'x' | 'y' | 'none' | 'fade' };
const FIRST: Turn = { dir: 1, kind: 'none' };
const EASE = [0.32, 0.72, 0, 1] as const;
const slide = (axis: 'x' | 'y', v: string) => (axis === 'x' ? { x: v, y: '0%' } : { x: '0%', y: v });
const face = {
  enter: ({ dir, kind }: Turn = FIRST) =>
    kind === 'x' || kind === 'y' ? { ...slide(kind, `${dir * 100}%`), opacity: 1 } : kind === 'fade' ? { x: '0%', y: '0%', opacity: 0 } : { x: '0%', y: '0%', opacity: 1 },
  center: { x: '0%', y: '0%', opacity: 1 },
  exit: ({ dir, kind }: Turn = FIRST) =>
    kind === 'x' || kind === 'y'
      ? { ...slide(kind, `${-dir * 100}%`), pointerEvents: 'none' as const, transition: { duration: 0.5, ease: EASE } }
      : { opacity: 0, pointerEvents: 'none' as const, transition: { duration: kind === 'fade' ? 0.3 : 0 } },
};

/** Ralenti pour régler la scène en développement : ?slowmo=6. */
const SLOW = import.meta.env.DEV ? Number(new URLSearchParams(window.location.search).get('slowmo')) || 1 : 1;
/** Durées de la scène du cube, en secondes. */
const T = Object.fromEntries(Object.entries({ show: 0.14, out: 0.42, turn: 0.48, solve: 0.45, in: 0.44, hide: 0.2 }).map(([k, v]) => [k, v * SLOW])) as Record<'show' | 'out' | 'turn' | 'solve' | 'in' | 'hide', number>;

export default function Player({ cards, onClose }: { cards: CardSpec[]; onClose: () => void }) {
  const { t } = useTranslation();
  const reduce = useReducedMotion();
  const layout = useMemo(() => cubeLayout(cards), [cards]);
  const [[index, turn], setPage] = useState<[number, Turn]>([0, FIRST]);
  const indexRef = useRef(0);
  indexRef.current = index;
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

  // Scène du cube : visible seulement pendant un changement de face.
  const m: CubeMotion = {
    camX: useMotionValue(0),
    camY: useMotionValue(0),
    camS: useMotionValue(1),
    rotY: useMotionValue(0),
    tiltX: useMotionValue(0),
    tiltY: useMotionValue(0),
  };
  const sceneOpacity = useMotionValue(0);
  const [scene, setScene] = useState<{ base: number; solved: boolean } | null>(null);
  const busy = useRef(false);
  const skipping = useRef(false);
  const running = useRef<AnimationPlaybackControls[]>([]);

  /** Un tap pendant la scène : on saute à la fin. */
  const skip = useCallback(() => {
    skipping.current = true;
    running.current.forEach((c) => c.complete());
  }, []);

  const runCube = useCallback(
    async (from: number, to: number) => {
      busy.current = true;
      skipping.current = false;
      const A = layout.byCard[from]!;
      const B = layout.byCard[to]!;
      const dir = to > from ? 1 : -1;
      const play = (mv: MotionValue<number>, value: number, duration: number, delay = 0): Promise<void> => {
        if (skipping.current) {
          mv.set(value);
          return Promise.resolve();
        }
        const c = animate(mv, value, { duration, delay, ease: [0.45, 0, 0.2, 1] });
        running.current.push(c);
        return Promise.resolve(c.finished).then(() => undefined);
      };
      const cam = (c: Camera, duration: number, delay = 0) => Promise.all([play(m.camX, c.x, duration, delay), play(m.camY, c.y, duration, delay), play(m.camS, c.s, duration, delay)]);
      const tilt = (x: number, y: number, duration: number, delay = 0) => Promise.all([play(m.tiltX, x, duration, delay), play(m.tiltY, y, duration, delay)]);
      const wait = (s: number) => (skipping.current ? Promise.resolve() : new Promise((r) => window.setTimeout(r, s * 1000)));
      const setCam = (c: Camera) => {
        m.camX.set(c.x);
        m.camY.set(c.y);
        m.camS.set(c.s);
      };

      // Point de départ : plongé dans la case de la carte, ou vue de l'intro.
      const fromFace = Math.max(A.face, 0);
      const leavingRecap = A.face >= 0 && A.face === layout.recapFace;
      setScene({ base: Math.max(0, Math.min(A.face, B.face)), solved: leavingRecap });
      m.rotY.set(-90 * fromFace);
      if (A.face < 0) {
        setCam(INTRO_CAMERA);
        m.tiltX.set(TILT.x);
        m.tiltY.set(TILT.y);
      } else {
        setCam(coverCamera(A.slot));
        m.tiltX.set(0);
        m.tiltY.set(0);
      }
      sceneOpacity.set(0);
      await new Promise((r) => requestAnimationFrame(() => r(undefined)));
      await play(sceneOpacity, 1, T.show);
      // En quittant le récap, le cube se mélange à nouveau pendant qu'on recule.
      if (leavingRecap) setScene((s) => (s ? { ...s, solved: false } : s));

      if (B.face < 0) {
        // Retour à l'intro : on recule jusqu'à la vue d'ensemble.
        await Promise.all([cam(INTRO_CAMERA, T.out), tilt(TILT.x, TILT.y, T.out)]);
      } else {
        if (A.face >= 0) {
          // Dézoom, puis le cube tourne vers la face suivante (ou précédente).
          await Promise.all([cam(CENTER_CAMERA, T.out), tilt(TILT.x, TILT.y, T.out), play(m.rotY, -90 * B.face, T.turn, T.out * 0.6)]);
        }
        if (B.face === layout.recapFace) {
          // Dernière face : le cube se résout avant d'ouvrir le récap.
          setScene((s) => (s ? { ...s, solved: true } : s));
          await wait(T.solve);
        }
        await Promise.all([cam(coverCamera(B.slot), T.in), tilt(0, 0, T.in)]);
      }

      // La carte change sous la case qui couvre tout, puis la scène s'efface.
      setPage([to, { dir, kind: 'none' }]);
      await new Promise((r) => requestAnimationFrame(() => r(undefined)));
      await play(sceneOpacity, 0, T.hide);
      setScene(null);
      running.current = [];
      busy.current = false;
    },
    // Les motion values sont stables d'un rendu à l'autre.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [layout],
  );

  const goTo = useCallback(
    (to: number) => {
      if (busy.current) {
        skip();
        return;
      }
      const from = indexRef.current;
      if (to === from || to < 0 || to >= total) return;
      const dir = to > from ? 1 : -1;
      const A = layout.byCard[from]!;
      const B = layout.byCard[to]!;
      if (A.face === B.face && A.face >= 0) {
        const sameRow = Math.floor(A.slot / 3) === Math.floor(B.slot / 3);
        setPage([to, { dir, kind: sameRow ? 'x' : 'y' }]);
        return;
      }
      // Moins d'animations demandées : un simple fondu entre les faces.
      if (reduce) {
        setPage([to, { dir, kind: 'fade' }]);
        return;
      }
      void runCube(from, to);
    },
    [layout, total, reduce, runCube, skip],
  );

  const next = useCallback(() => goTo(indexRef.current + 1), [goTo]);
  const prev = useCallback(() => goTo(indexRef.current - 1), [goTo]);
  // Fin du minuteur d'une carte : n'avance que si cette carte est encore celle affichée.
  const advanceFrom = useCallback((from: number) => {
    if (indexRef.current === from && !busy.current) goTo(from + 1);
  }, [goTo]);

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
    paused: held || hidden || scrolling || scene !== null,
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
        <div
          className="absolute top-0 left-0 overflow-hidden rounded-[20px] bg-ink max-sm:rounded-none"
          style={{ width: CARD_W, height: CARD_H, transform: `scale(${scale})`, transformOrigin: 'top left' }}
        >
          <CubeLayoutCtx.Provider value={layout}>
            <AnimatePresence initial={false} custom={turn}>
              <motion.div
                key={index}
                custom={turn}
                variants={face}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: turn.kind === 'none' ? 0 : turn.kind === 'fade' ? 0.3 : 0.5, ease: EASE }}
                className="absolute inset-0"
                aria-live="polite"
              >
                <StoryHoldCtx.Provider value={hold}>
                  <CardBoundary resetKey={index} onError={() => (index < total - 1 ? advanceFrom(index) : onClose())}>
                    {renderCard(cards[index]!, chrome)}
                  </CardBoundary>
                </StoryHoldCtx.Provider>
              </motion.div>
            </AnimatePresence>
          </CubeLayoutCtx.Provider>
          {scene && (
            <motion.div className="absolute inset-0 z-20 bg-ink" style={{ opacity: sceneOpacity }}>
              <CubeScene layout={layout} base={scene.base} solved={scene.solved} m={m} />
            </motion.div>
          )}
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
