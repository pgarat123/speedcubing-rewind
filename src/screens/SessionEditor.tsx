import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { YEAR } from '../config';
import { solveKey } from '../lib/timer/exclude';
import { effectiveMs, type TimerSession } from '../lib/timer/types';
import { useFmt } from '../story/fmt';
import { Check, Close } from '../ui/icons';
import { primaryButton } from '../ui/parts';

type Sort = 'fastest' | 'slowest' | 'recent';
const PAGE = 200;

/**
 * Fenêtre de nettoyage d'une session : les solves de l'année triés, à cocher
 * pour les retirer des stats (chrono oublié, solve de test, mauvais puzzle...).
 */
export default function SessionEditor({
  session,
  excluded,
  onSave,
  onClose,
}: {
  session: TimerSession;
  excluded: readonly string[];
  onSave: (keys: string[]) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const f = useFmt();
  const [sort, setSort] = useState<Sort>('fastest');
  const [removed, setRemoved] = useState(() => new Set(excluded));
  const [limit, setLimit] = useState(PAGE);
  const closeRef = useRef<HTMLButtonElement>(null);
  const dateFmt = useMemo(() => new Intl.DateTimeFormat(f.locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }), [f.locale]);

  const solves = useMemo(() => {
    const list = session.solves.filter((s) => new Date(s.timestamp).getFullYear() === YEAR).map((s) => ({ s, key: solveKey(s), t: effectiveMs(s) }));
    // DNF en dernier dans "plus rapides", en premier dans "plus lents".
    const time = (x: { t: number | null }) => x.t ?? Infinity;
    if (sort === 'fastest') list.sort((a, b) => time(a) - time(b));
    else if (sort === 'slowest') list.sort((a, b) => time(b) - time(a));
    else list.sort((a, b) => b.s.timestamp - a.s.timestamp);
    return list;
  }, [session, sort]);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const toggle = (key: string) =>
    setRemoved((r) => {
      const next = new Set(r);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="editor-title" className="fixed inset-0 z-50 flex justify-center bg-black/60">
      <div className="flex h-full w-full max-w-[430px] flex-col bg-ink px-6 pt-4 pb-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="editor-title" className="truncate text-[22px] font-black [font-stretch:115%]">{session.name}</h2>
            <p className="mt-1 text-[13px] leading-[1.4] text-quiet">{t('editor.lead')}</p>
          </div>
          <button ref={closeRef} type="button" aria-label={t('editor.close')} onClick={onClose} className="-mr-3 flex size-11 shrink-0 cursor-pointer items-center justify-center">
            <Close />
          </button>
        </div>

        <div role="tablist" aria-label={t('editor.sort')} className="mt-4 flex gap-1.5">
          {(['fastest', 'slowest', 'recent'] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={sort === k}
              onClick={() => {
                setSort(k);
                setLimit(PAGE);
              }}
              className={`h-9 cursor-pointer rounded-lg px-3 text-[13px] font-bold ${sort === k ? 'bg-paper text-ink' : 'border-[1.5px] border-line text-quiet hover:text-paper'}`}
            >
              {t(`editor.${k}`)}
            </button>
          ))}
        </div>

        <ul className="mt-3 min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {solves.slice(0, limit).map(({ s, key, t: time }) => {
            const out = removed.has(key);
            return (
              <li key={key} className="border-b border-graphite">
                <label className={`flex cursor-pointer items-center gap-3 py-2.5 ${out ? 'opacity-45' : ''}`}>
                  <input type="checkbox" className="sr-only" checked={out} onChange={() => toggle(key)} />
                  <span aria-hidden="true" className={`flex size-5 shrink-0 items-center justify-center rounded-md border-[1.5px] ${out ? 'border-comp bg-comp text-ink' : 'border-line'}`}>
                    {out && <Close size={12} strokeWidth={3} />}
                  </span>
                  <span className={`w-20 font-mono text-[15px] font-bold ${out ? 'line-through' : ''}`}>
                    {time === null ? 'DNF' : f.time(time)}
                    {s.penalty === 'plus2' && <span className="ml-1 text-xs text-quiet">+2</span>}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[13px] text-quiet">{dateFmt.format(s.timestamp)}</span>
                  <span className="sr-only">{out ? t('editor.removed') : t('editor.kept')}</span>
                </label>
              </li>
            );
          })}
          {solves.length > limit && (
            <li>
              <button type="button" onClick={() => setLimit((l) => l + PAGE)} className="w-full cursor-pointer py-3 text-sm font-bold text-quiet underline hover:text-paper">
                {t('editor.more', { count: solves.length - limit })}
              </button>
            </li>
          )}
        </ul>

        <div className="mt-3 flex items-center justify-between text-[13px] text-quiet">
          <span>{t('editor.count', { count: removed.size })}</span>
          {removed.size > 0 && (
            <button type="button" onClick={() => setRemoved(new Set())} className="cursor-pointer font-bold underline hover:text-paper">
              {t('editor.reset')}
            </button>
          )}
        </div>
        <button
          type="button"
          className={`${primaryButton} mt-3`}
          onClick={() => {
            onSave([...removed]);
            onClose();
          }}
        >
          <Check />
          {t('editor.save')}
        </button>
      </div>
    </div>
  );
}
