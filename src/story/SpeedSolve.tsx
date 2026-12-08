import { motion } from 'motion/react';
import { useEffect, useMemo, useRef } from 'react';
import { FACE, INTRO_CAMERA, TILT } from './CubeScene';
import { useTranslation } from 'react-i18next';
import { ChevronLeft } from '../ui/icons';
import { applyMove, cubeStickers, faceOf, FACE_TRANSFORM, invertMoves, matrix3d, MOVE_SPEC, parseMoves, SCRAMBLE, STICKER_COLORS, type Move, type Sticker } from './cube';
import { HAPTICS } from './haptics';

/**
 * Easter egg de l'intro (appui long sur le cube) : le cube mélangé avec le
 * mélange du record du monde se résout sous tes yeux, couche par couche, et
 * le chrono s'arrête à 2.51. Pas d'explication : les cubeurs comprendront.
 */

/** Temps du record, en millisecondes. */
const RECORD_MS = 2510;
/** Inspection avant le départ du chrono (le fondu d'entrée compris). */
const INSPECT_MS = 1200;
/** Taille d'une pièce : le cube a la taille de celui de l'intro (une face de FACE px). */
const U = FACE / 3;
/** Un demi-tour prend un peu plus de temps qu'un quart. */
const weight = (m: Move) => (m.turns === 2 ? 1.6 : 1);
const ease = (k: number) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);

function placement(s: Sticker): string {
  return `translate3d(${s.p[0] * U}px, ${s.p[1] * U}px, ${s.p[2] * U}px) ${matrix3d(FACE_TRANSFORM[faceOf(s.n)])} translateZ(${U / 2}px)`;
}

export function SpeedSolve({ onClose, vibrate }: { onClose: () => void; vibrate: (p: number | number[]) => void }) {
  const { t } = useTranslation();
  const stickers = useMemo(() => cubeStickers(), []);
  const moves = useMemo(() => invertMoves(parseMoves(SCRAMBLE)), []);
  const els = useRef<(HTMLDivElement | null)[]>([]);
  const clock = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    // Horaire de chaque mouvement, réparti sur les 2.51 s.
    const total = moves.reduce((a, m) => a + weight(m), 0);
    let at = 0;
    const plan = moves.map((m) => {
      const start = at;
      at += (weight(m) / total) * RECORD_MS;
      return { move: m, start, end: at };
    });
    let i = 0;
    let raf = 0;
    let t0 = 0;
    const draw = (k: number, current: (typeof plan)[number] | undefined) => {
      const spin = current ? turnOf(current.move) : null;
      stickers.forEach((s, j) => {
        const el = els.current[j];
        if (!el) return;
        let tf = placement(s);
        if (spin && s.p[spin.index] === spin.layer) tf = `rotate${spin.axis.toUpperCase()}(${spin.deg * ease(k)}deg) ${tf}`;
        el.style.transform = tf;
      });
    };
    const tick = (now: number) => {
      const t = now - t0;
      while (i < plan.length && plan[i]!.end <= t) {
        applyMove(stickers, plan[i]!.move);
        i++;
      }
      const cur = plan[i];
      draw(cur ? (t - cur.start) / (cur.end - cur.start) : 0, cur);
      if (clock.current) clock.current.textContent = (Math.min(t, RECORD_MS) / 1000).toFixed(2);
      if (i < plan.length) raf = requestAnimationFrame(tick);
      else {
        if (clock.current) clock.current.textContent = (RECORD_MS / 1000).toFixed(2);
        vibrate(HAPTICS.stop);
      }
    };
    draw(0, undefined);
    const start = window.setTimeout(() => {
      raf = requestAnimationFrame((now) => {
        t0 = now;
        tick(now);
      });
    }, INSPECT_MS);
    return () => {
      window.clearTimeout(start);
      cancelAnimationFrame(raf);
    };
  }, [moves, stickers, vibrate]);

  return (
    // Même cube, même place, même inclinaison que l'intro : le fond noir arrive en fondu, le cube ne bouge pas.
    <motion.div
      className="absolute inset-0 z-30 bg-ink"
      data-export-ignore="true"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.45, ease: [0.4, 0, 0.2, 1] }}
    >
      <button
        type="button"
        aria-label={t('eggs.back')}
        title={t('eggs.back')}
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        // Au premier plan : le cube (et sa perspective) couvre toute la carte et prenait les taps sur iPhone.
        className="absolute top-2 left-2 z-10 flex size-14 cursor-pointer items-center justify-center rounded-full text-paper hover:bg-graphite"
      >
        <ChevronLeft />
      </button>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ transform: `translate(${INTRO_CAMERA.x}px, ${INTRO_CAMERA.y}px) scale(${INTRO_CAMERA.s})`, transformOrigin: '50% 50%' }}>
        <div className="absolute inset-0" style={{ perspective: 900, perspectiveOrigin: '50% 50%' }}>
        <div className="absolute top-1/2 left-1/2" style={{ transformStyle: 'preserve-3d', transform: `rotateX(${TILT.x}deg) rotateY(${TILT.y}deg)` }}>
          {stickers.map((s, j) => (
            <div
              key={j}
              ref={(el) => {
                els.current[j] = el;
              }}
              className="absolute backface-hidden"
              style={{ width: U, height: U, left: -U / 2, top: -U / 2, background: '#050507', padding: 3.5, transform: placement(s) }}
            >
              <div className="size-full rounded-[11px]" style={{ background: STICKER_COLORS[s.c], boxShadow: 'inset 0 2px 0 rgba(255,255,255,.3), inset 0 -3px 0 rgba(0,0,0,.16)' }} />
            </div>
          ))}
        </div>
        </div>
      </div>
      <motion.span
        ref={clock}
        role="timer"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.35, duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }}
        className="pointer-events-none absolute inset-x-0 top-[455px] text-center font-mono text-[72px] leading-none font-bold tracking-[-0.04em] text-paper tabular-nums"
      >
        0.00
      </motion.span>
    </motion.div>
  );
}

/** Rotation CSS d'un mouvement : axe, couche, angle (un prime tourne de -90°, pas de 270°). */
function turnOf(m: Move) {
  const s = MOVE_SPEC[m.face];
  return { axis: s.axis, index: s.index, layer: s.layer, deg: m.turns === 3 ? -s.deg : s.deg * m.turns };
}
