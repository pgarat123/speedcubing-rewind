import { motion } from 'motion/react';
import { useEffect, useMemo, useRef } from 'react';
import { FACE, INTRO_CAMERA, TILT } from './CubeScene';
import { useTranslation } from 'react-i18next';
import { ChevronLeft } from '../ui/icons';
import { applyMove, cubeStickers, faceOf, FACE_TRANSFORM, matrix3d, parseMoves, RECORD_SOLUTION, STICKER_COLORS, turnOf, type Move, type Sticker } from './cube';
import { HAPTICS } from './haptics';

/**
 * Easter egg de l'intro (appui long sur le cube) : le cube mélangé avec le
 * mélange du record du monde se résout sous tes yeux avec la vraie solution
 * de Xuanyi Geng (inspection, xxcross, paires, ZBLL, à leurs vrais temps), et
 * le chrono s'arrête à 2.51. Pas d'explication : les cubeurs comprendront.
 */

/** Début de l'inspection (le fondu d'entrée d'abord), et durée de chaque rotation d'inspection. */
const INSPECT_AT = 500;
const ROTATION_MS = 380;
/** Taille d'une pièce : le cube a la taille de celui de l'intro (une face de FACE px). */
const U = FACE / 3;
/** Dans une étape, un demi-tour prend un peu plus de temps qu'un quart. */
const weight = (m: Move) => (m.turns === 2 ? 1.6 : 1);
const ease = (k: number) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);

function placement(s: Sticker): string {
  return `translate3d(${s.p[0] * U}px, ${s.p[1] * U}px, ${s.p[2] * U}px) ${matrix3d(FACE_TRANSFORM[faceOf(s.n)])} translateZ(${U / 2}px)`;
}

type Step = { move: Move; start: number; end: number };

/** Horaire de chaque mouvement, depuis l'ouverture : l'inspection, puis les étapes à leurs vrais temps. */
function schedule(): { plan: Step[]; chronoAt: number; recordMs: number } {
  const plan: Step[] = [];
  let at = INSPECT_AT;
  for (const move of parseMoves(RECORD_SOLUTION.inspection)) {
    plan.push({ move, start: at, end: at + ROTATION_MS });
    at += ROTATION_MS + 60;
  }
  const chronoAt = at + 250;
  at = chronoAt;
  for (const step of RECORD_SOLUTION.steps) {
    const moves = parseMoves(step.moves);
    const total = moves.reduce((a, m) => a + weight(m), 0);
    for (const move of moves) {
      const ms = (weight(move) / total) * step.ms;
      plan.push({ move, start: at, end: at + ms });
      at += ms;
    }
  }
  return { plan, chronoAt, recordMs: at - chronoAt };
}

export function SpeedSolve({ onClose, vibrate }: { onClose: () => void; vibrate: (p: number | number[]) => void }) {
  const { t } = useTranslation();
  const stickers = useMemo(() => cubeStickers(), []);
  const els = useRef<(HTMLDivElement | null)[]>([]);
  const clock = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const { plan, chronoAt, recordMs } = schedule();
    let i = 0;
    let raf = 0;
    let t0 = 0;
    const draw = (k: number, current: Step | undefined) => {
      const spin = current ? turnOf(current.move) : null;
      stickers.forEach((s, j) => {
        const el = els.current[j];
        if (!el) return;
        let tf = placement(s);
        if (spin && spin.layers.includes(s.p[spin.index])) tf = `rotate${spin.axis.toUpperCase()}(${spin.deg * ease(k)}deg) ${tf}`;
        el.style.transform = tf;
      });
    };
    const tick = (now: number) => {
      if (!t0) t0 = now;
      const t = now - t0;
      while (i < plan.length && plan[i]!.end <= t) {
        applyMove(stickers, plan[i]!.move);
        i++;
      }
      const cur = plan[i];
      draw(cur && t >= cur.start ? (t - cur.start) / (cur.end - cur.start) : 0, cur && t >= cur.start ? cur : undefined);
      if (clock.current) clock.current.textContent = (Math.min(Math.max(t - chronoAt, 0), recordMs) / 1000).toFixed(2);
      if (i < plan.length) raf = requestAnimationFrame(tick);
      else {
        if (clock.current) clock.current.textContent = (recordMs / 1000).toFixed(2);
        vibrate(HAPTICS.stop);
      }
    };
    draw(0, undefined);
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [stickers, vibrate]);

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
