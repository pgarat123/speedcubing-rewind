import { motion, useReducedMotion } from 'motion/react';
import { useContext, useEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { stepDelay, VibrateCtx } from '../CardFrame';
import { subLabel, type Funny } from '../eggs';
import { useFmt } from '../fmt';
import { HAPTICS } from '../haptics';

/** Un temps rigolo sous une liste de PR. « Six seven » fait trembler la carte. */
export function FunnyLine({ funny, event, value, kind, step = 3 }: { funny: Funny; event: string; value: string; kind: string; step?: number }) {
  const { t } = useTranslation();
  const f = useFmt();
  const vibrate = useContext(VibrateCtx);
  const reduce = useReducedMotion();
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (funny.kind !== 'sixSeven') return;
    const id = window.setTimeout(() => {
      vibrate(HAPTICS.shake);
      if (reduce) return;
      ref.current?.closest('[data-card]')?.animate(
        [0, -9, 8, -7, 6, -4, 3, 0].map((x, i) => ({ transform: `translate(${x}px, ${i % 2 ? 3 : -3}px) rotate(${x / 5}deg)` })),
        { duration: 650, easing: 'ease-out' },
      );
    }, (stepDelay(step) + 0.6) * 1000);
    return () => window.clearTimeout(id);
  }, [funny.kind, step, vibrate, reduce]);
  return (
    <motion.p
      ref={ref}
      initial={{ opacity: 0, scale: 0.9, rotate: -2 }}
      animate={{ opacity: 1, scale: 1, rotate: -1.5 }}
      transition={{ delay: stepDelay(step) + 0.4, type: 'spring', stiffness: 320, damping: 16 }}
      className="mt-3 mb-0 self-start rounded-xl bg-ink px-3 py-2 text-[14px] leading-[1.3] font-bold"
    >
      {t(`eggs.${funny.kind}`, { time: value, event: f.event(event), kind, sub: funny.sub === undefined ? undefined : subLabel(funny.sub), digits: funny.digits, count: funny.margin })}
    </motion.p>
  );
}

/** Tampon de fête (palier franchi), avec une vibration. */
export function EggStamp({ children, step = 2 }: { children: ReactNode; step?: number }) {
  const vibrate = useContext(VibrateCtx);
  useEffect(() => {
    const id = window.setTimeout(() => vibrate(HAPTICS.party), (stepDelay(step) + 0.5) * 1000);
    return () => window.clearTimeout(id);
  }, [step, vibrate]);
  return (
    <motion.span
      initial={{ opacity: 0, scale: 0.4, rotate: -12 }}
      animate={{ opacity: 1, scale: 1, rotate: -3 }}
      transition={{ delay: stepDelay(step) + 0.4, type: 'spring', stiffness: 380, damping: 14 }}
      className="mt-3 inline-block self-start rounded-full bg-ink px-3.5 py-1.5 text-[13px] font-extrabold tracking-[0.02em] shadow-[0_6px_18px_rgba(0,0,0,.25)]"
    >
      {children}
    </motion.span>
  );
}

/** « 10 000e » / « 10,000th » : ordinal avec séparateur de milliers. */
export function bigOrdinal(f: ReturnType<typeof useFmt>, n: number): string {
  return f.ordinal(n).replace(String(n), f.int(n));
}
