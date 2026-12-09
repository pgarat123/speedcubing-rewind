import { animate, AnimatePresence, motion, useMotionValue, useReducedMotion, type AnimationPlaybackControls, type MotionValue } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { CardBoundary } from './CardBoundary';
import { CARD_H, CARD_W, StoryHoldCtx, type ChromeProps } from './CardFrame';
import type { CardSpec } from './build';
import { renderCard } from './cards';
import { buzz, HAPTICS } from './haptics';
import { SpeedSolve } from './SpeedSolve';
import { cell, cubeLayout, IDENTITY, type Mat, type Turn } from './cube';
import { atRes, CENTER_CAMERA, coverCamera, CubeLayoutCtx, CubeResCtx, CubeScene, faceCamera, INTRO_CAMERA, TILT, type Camera, type CubeMotion } from './CubeScene';
import { CardColorCtx, VibrateCtx } from './CardFrame';

/** Temps d'affichage d'une carte avant de passer à la suivante (assez pour tout lire). */
const CARD_MS = 12000;
/** Un appui plus long que ça met en pause au lieu d'avancer. */
const HOLD_MS = 220;
/** En dessous, le cube est redessiné à taille réelle (mode léger automatique). */
const MIN_FPS = 30;

/**
 * Compte les images affichées pendant une animation. null si la mesure ne
 * veut rien dire (onglet caché, animation trop courte).
 */
function frameMeter(): { stop: () => number | null } {
  let frames = 0;
  let hidden = document.hidden;
  let raf = requestAnimationFrame(function tick() {
    frames++;
    hidden ||= document.hidden;
    raf = requestAnimationFrame(tick);
  });
  const t0 = performance.now();
  return {
    stop: () => {
      cancelAnimationFrame(raf);
      const s = (performance.now() - t0) / 1000;
      return hidden || s < 0.4 ? null : frames / s;
    },
  };
}

/** Appui long sur le cube de l'intro qui lance l'easter egg. */
const EGG_MS = 650;
/** Glissé minimal (px d'écran) pour changer de carte ou fermer. */
const SWIPE_PX = 40;

/**
 * Passage d'une carte à l'autre dans une même face du cube : glissé vers la
 * case voisine (le serpentin va à droite, descend, va à gauche, descend…).
 * `dir` : 1 si la carte arrive de la droite (ou du bas), -1 de la gauche (ou
 * du haut). `none` : la carte change sous la scène du cube, qui la cache.
 */
type Move = { dir: number; kind: 'x' | 'y' | 'none' | 'fade' };
const FIRST: Move = { dir: 1, kind: 'none' };
const EASE = [0.32, 0.72, 0, 1] as const;
const slide = (axis: 'x' | 'y', v: string) => (axis === 'x' ? { x: v, y: '0%' } : { x: '0%', y: v });
const face = {
  enter: ({ dir, kind }: Move = FIRST) =>
    kind === 'x' || kind === 'y' ? { ...slide(kind, `${dir * 100}%`), opacity: 1 } : kind === 'fade' ? { x: '0%', y: '0%', opacity: 0 } : { x: '0%', y: '0%', opacity: 1 },
  center: { x: '0%', y: '0%', opacity: 1 },
  exit: ({ dir, kind }: Move = FIRST) =>
    kind === 'x' || kind === 'y'
      ? { ...slide(kind, `${-dir * 100}%`), pointerEvents: 'none' as const, transition: { duration: 0.5, ease: EASE } }
      : { opacity: 0, pointerEvents: 'none' as const, transition: { duration: kind === 'fade' ? 0.3 : 0 } },
};

/** Ralenti pour régler la scène en développement : ?slowmo=6. */
const SLOW = import.meta.env.DEV ? Number(new URLSearchParams(window.location.search).get('slowmo')) || 1 : 1;
/** Durées de la scène du cube, en secondes. */
const T = Object.fromEntries(Object.entries({ show: 0.22, out: 1.39, turn: 1.51, in: 1.39, hide: 0.3 }).map(([k, v]) => [k, v * SLOW])) as Record<'show' | 'out' | 'turn' | 'in' | 'hide', number>;

export default function Player({ cards, onClose, lite = false }: { cards: CardSpec[]; onClose: () => void; lite?: boolean }) {
  const { t } = useTranslation();
  // Cube dessiné 3 fois plus grand (net au zoom), à taille réelle en mode léger.
  // Le zoom rame (vieux téléphone) : le cube repasse à taille réelle pour la suite.
  const [slow, setSlow] = useState(false);
  const res = lite || slow ? 1 : 3;
  const vibrate = useCallback((p: number | number[]) => !lite && buzz(p), [lite]);
  const reduce = useReducedMotion();
  const layout = useMemo(() => cubeLayout(cards), [cards]);
  const [[index, turn], setPage] = useState<[number, Move]>([0, FIRST]);
  const indexRef = useRef(0);
  indexRef.current = index;
  const [held, setHeld] = useState(false);
  const [hidden, setHidden] = useState(document.hidden);
  // Défilement d'une liste dans une carte : pause, puis reprise 2 s après le dernier mouvement.
  const [scrolling, setScrolling] = useState(false);
  const scrollTimer = useRef<number | undefined>(undefined);
  // Pause d'une carte le temps d'interagir : 2 s après un défilement, plus si la carte le demande.
  const hold = useCallback((ms = 2000) => {
    setScrolling(true);
    window.clearTimeout(scrollTimer.current);
    scrollTimer.current = window.setTimeout(() => setScrolling(false), ms);
  }, []);
  const scale = useFitScale();
  const pressAt = useRef(0);
  const pressPos = useRef({ x: 0, y: 0 });
  const holdTimer = useRef<number | undefined>(undefined);
  // Easter egg : appui long sur le cube de l'intro.
  const [egg, setEgg] = useState(false);
  const eggTimer = useRef<number | undefined>(undefined);
  const total = cards.length;

  // Scène du cube : visible seulement pendant un changement de face.
  const m: CubeMotion = {
    camX: useMotionValue(0),
    camY: useMotionValue(0),
    camS: useMotionValue(1),
    tiltX: useMotionValue(0),
    tiltY: useMotionValue(0),
    turn: useMotionValue(0),
  };
  const sceneOpacity = useMotionValue(0);
  const [scene, setScene] = useState<{ base: Mat; turn: Turn | null } | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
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
      const setCam = (c: Camera) => {
        m.camX.set(c.x);
        m.camY.set(c.y);
        m.camS.set(c.s);
      };

      const frame = () => new Promise((r) => requestAnimationFrame(() => r(undefined)));
      /** La grille du récap, mesurée dans la carte : la face du cube vient s'y poser. */
      const recapGrid = (): Camera | null => {
        const stage = stageRef.current;
        const grid = stage?.querySelector('[data-recap-grid]');
        if (!stage || !grid) return null;
        const sr = stage.getBoundingClientRect();
        const gr = grid.getBoundingClientRect();
        const k = sr.width / CARD_W;
        return faceCamera({ cx: (gr.left + gr.width / 2 - sr.left) / k, cy: (gr.top + gr.height / 2 - sr.top) / k, size: gr.width / k }, res);
      };

      // Orientation de départ, et quart de tour vers l'autre face (inverse en reculant).
      const faceA = layout.faces[Math.max(A.face, 0)];
      const turn: Turn | null =
        A.face < 0 || B.face < 0 ? null : B.face > A.face ? faceA!.next : (() => { const t = layout.faces[B.face]!.next!; return { axis: t.axis, deg: -t.deg }; })();
      setScene({ base: faceA?.base ?? IDENTITY, turn });
      m.turn.set(0);
      // Point de départ : plongé dans la case de la carte, posé sur la grille du récap, ou vue de l'intro.
      if (A.face < 0) {
        setCam(atRes(INTRO_CAMERA, res));
        m.tiltX.set(TILT.x);
        m.tiltY.set(TILT.y);
      } else {
        setCam(A.slot < 0 ? recapGrid() ?? atRes(CENTER_CAMERA, res) : coverCamera(A.slot, res));
        m.tiltX.set(0);
        m.tiltY.set(0);
      }
      sceneOpacity.set(0);
      await frame();
      await play(sceneOpacity, 1, T.show);

      let swapped = false;
      if (B.face < 0) {
        // Retour à l'intro : on recule jusqu'à la vue d'ensemble.
        await Promise.all([cam(atRes(INTRO_CAMERA, res), T.out), tilt(TILT.x, TILT.y, T.out)]);
      } else {
        if (A.face >= 0) {
          // Dézoom, puis le cube tourne d'un quart de tour vers l'autre face.
          window.setTimeout(() => vibrate(HAPTICS.turn), T.out * 600);
          const meter = res > 1 ? frameMeter() : null;
          await Promise.all([cam(atRes(CENTER_CAMERA, res), T.out), tilt(TILT.x, TILT.y, T.out), play(m.turn, 1, T.turn, T.out * 0.6)]);
          const fps = meter?.stop();
          if (fps !== undefined && fps !== null && !skipping.current && fps < MIN_FPS) setSlow(true);
        }
        if (B.slot < 0) {
          // Le récap : sa carte se monte sous la scène, et la face se pose sur sa grille.
          setPage([to, { dir, kind: 'none' }]);
          swapped = true;
          await frame();
          await frame();
          await Promise.all([cam(recapGrid() ?? atRes(CENTER_CAMERA, res), T.in), tilt(0, 0, T.in)]);
          vibrate(HAPTICS.recap);
        } else {
          await Promise.all([cam(coverCamera(B.slot, res), T.in), tilt(0, 0, T.in)]);
          vibrate(HAPTICS.land);
        }
      }

      // La carte change sous la case qui couvre tout, puis la scène s'efface.
      if (!swapped) setPage([to, { dir, kind: 'none' }]);
      await frame();
      await play(sceneOpacity, 0, T.hide);
      setScene(null);
      running.current = [];
      busy.current = false;
    },
    // Les motion values sont stables d'un rendu à l'autre.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [layout, res, vibrate],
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
        // Vers la case voisine : la nouvelle carte arrive du côté où elle se trouve sur la face.
        const a = cell(A.slot);
        const b = cell(B.slot);
        setPage([to, b.row === a.row ? { dir: Math.sign(b.col - a.col) || dir, kind: 'x' } : { dir: Math.sign(b.row - a.row), kind: 'y' }]);
        vibrate(HAPTICS.card);
        return;
      }
      // Moins d'animations demandées : un simple fondu entre les faces.
      if (reduce) {
        setPage([to, { dir, kind: 'fade' }]);
        return;
      }
      void runCube(from, to);
    },
    [layout, total, reduce, runCube, skip, vibrate],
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
      if (egg) {
        if (e.key === 'Escape') setEgg(false);
        return;
      }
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
  }, [next, prev, onClose, egg]);

  const onPointerDown = (e: PointerEvent) => {
    if (egg || (e.target as HTMLElement).closest('button, a, select, input')) return;
    if ((e.target as HTMLElement).closest('[data-egg-cube]')) {
      eggTimer.current = window.setTimeout(() => {
        // L'appui devient l'easter egg : ni pause, ni carte suivante au relâchement.
        window.clearTimeout(holdTimer.current);
        pressAt.current = 0;
        setHeld(false);
        setEgg(true);
      }, EGG_MS);
    }
    pressAt.current = Date.now();
    pressPos.current = { x: e.clientX, y: e.clientY };
    holdTimer.current = window.setTimeout(() => setHeld(true), HOLD_MS);
  };
  const onPointerUp = (e: PointerEvent) => {
    window.clearTimeout(holdTimer.current);
    window.clearTimeout(eggTimer.current);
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
    paused: held || hidden || scrolling || scene !== null || egg,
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
          window.clearTimeout(eggTimer.current);
          pressAt.current = 0;
          setHeld(false);
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div
          ref={stageRef}
          className="absolute top-0 left-0 overflow-hidden rounded-[20px] bg-ink max-sm:rounded-none"
          style={{ width: CARD_W, height: CARD_H, transform: `scale(${scale})`, transformOrigin: 'top left' }}
        >
          <CubeResCtx.Provider value={res}>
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
                  <VibrateCtx.Provider value={vibrate}>
                  <CardColorCtx.Provider value={layout.colorOf(index)}>
                  <CardBoundary resetKey={index} onError={() => (index < total - 1 ? advanceFrom(index) : onClose())}>
                    {renderCard(cards[index]!, chrome)}
                  </CardBoundary>
                  </CardColorCtx.Provider>
                  </VibrateCtx.Provider>
                </StoryHoldCtx.Provider>
              </motion.div>
            </AnimatePresence>
          </CubeLayoutCtx.Provider>
          {scene && (
            <motion.div className="absolute inset-0 z-20 bg-ink" style={{ opacity: sceneOpacity }}>
              <CubeScene layout={layout} base={scene.base} turn={scene.turn} m={m} />
            </motion.div>
          )}
          </CubeResCtx.Provider>
          <AnimatePresence>{egg && <SpeedSolve key="egg" onClose={() => setEgg(false)} vibrate={vibrate} />}</AnimatePresence>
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
