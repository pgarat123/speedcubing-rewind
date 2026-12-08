import { useEffect, useMemo, useRef } from 'react';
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
/** Inspection avant le départ du chrono. */
const INSPECT_MS = 900;
/** Taille d'une pièce, en px de carte. */
const U = 62;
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
    <div className="absolute inset-0 z-30 flex flex-col items-center bg-ink" data-export-ignore="true">
      <button
        type="button"
        aria-label={t('eggs.back')}
        title={t('eggs.back')}
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
        className="absolute top-3 left-3 flex size-11 cursor-pointer items-center justify-center rounded-full text-paper hover:bg-graphite"
      >
        <ChevronLeft />
      </button>
      <div aria-hidden="true" className="relative mt-[150px] h-[300px] w-full" style={{ perspective: 1100 }}>
        <div className="absolute top-1/2 left-1/2" style={{ transformStyle: 'preserve-3d', transform: 'rotateX(-26deg) rotateY(-36deg)' }}>
          {stickers.map((s, j) => (
            <div
              key={j}
              ref={(el) => {
                els.current[j] = el;
              }}
              className="absolute backface-hidden"
              style={{ width: U, height: U, left: -U / 2, top: -U / 2, background: '#050507', padding: 3, transform: placement(s) }}
            >
              <div className="size-full rounded-[9px]" style={{ background: STICKER_COLORS[s.c], boxShadow: 'inset 0 2px 0 rgba(255,255,255,.3), inset 0 -3px 0 rgba(0,0,0,.16)' }} />
            </div>
          ))}
        </div>
      </div>
      <span ref={clock} role="timer" className="mt-16 font-mono text-[72px] leading-none font-bold tracking-[-0.04em] text-paper tabular-nums">
        0.00
      </span>
    </div>
  );
}

/** Rotation CSS d'un mouvement : axe, couche, angle (un prime tourne de -90°, pas de 270°). */
function turnOf(m: Move) {
  const s = MOVE_SPEC[m.face];
  return { axis: s.axis, index: s.index, layer: s.layer, deg: m.turns === 3 ? -s.deg : s.deg * m.turns };
}
