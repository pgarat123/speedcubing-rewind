import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Close, Info } from './icons';
import { LiteToggle } from './LiteToggle';
import { YEAR } from '../config';
import { loadYearStats } from '../lib/wca/yearStats';

export const FEEDBACK_URL = 'https://docs.google.com/forms/d/e/1FAIpQLSfpveKJ9IWcqjlxEt3D9MJJl0k_mdDjq8ciNEIYGAnuLUIq0Q/viewform?usp=dialog';

/** Bouton « i » de l'accueil : ce qu'est l'app, d'où viennent les données, lien vers le formulaire d'avis. */
export function AboutButton() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  // Date de l'export WCA dont viennent les données (mises à jour chaque nuit).
  const [exportDate, setExportDate] = useState<string | null>(null);
  useEffect(() => {
    if (!open || exportDate) return;
    void loadYearStats(YEAR).then((s) => {
      if (s?.export_date) setExportDate(new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(s.export_date)));
    });
  }, [open, exportDate]);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        aria-label={t('about.open')}
        onClick={() => setOpen(true)}
        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-[10px] border-[1.5px] border-line text-quiet hover:text-paper"
      >
        <Info />
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[rgba(0,0,0,.6)] sm:items-center" onClick={() => setOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="about-title"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90dvh] w-full max-w-[430px] overflow-y-auto rounded-t-3xl bg-graphite px-6 pt-6 pb-8 text-paper sm:rounded-3xl"
          >
            <div className="flex items-start justify-between gap-4">
              <h2 id="about-title" className="text-[22px] leading-[1.1] font-black tracking-[-0.02em] [font-stretch:115%]">{t('about.title')}</h2>
              <button ref={closeRef} type="button" aria-label={t('about.close')} onClick={() => setOpen(false)} className="-mt-1 -mr-2 cursor-pointer rounded-lg p-2 text-quiet hover:text-paper">
                <Close />
              </button>
            </div>
            <p className="mt-4 text-[15px] leading-[1.5] text-[#D6D5DC]">{t('about.what')}</p>
            <p className="mt-3 text-[15px] leading-[1.5] text-[#D6D5DC]">{t('about.privacy')}</p>
            <p className="mt-3 text-[15px] leading-[1.5] text-[#D6D5DC]">{t('about.data')}</p>
            <p className="mt-3 text-[13px] leading-[1.5] text-quiet">{t('about.fan')}</p>
            {/* Mention exigée par la WCA pour réutiliser son export de résultats (texte exact, en anglais). */}
            {exportDate && (
              <p lang="en" className="mt-2 text-[12px] leading-[1.45] text-quiet">
                This information is based on competition results owned and maintained by the World Cube Association, published at{' '}
                <a href="https://worldcubeassociation.org/results" target="_blank" rel="noopener noreferrer" className="underline">
                  https://worldcubeassociation.org/results
                </a>{' '}
                as of {exportDate}.
              </p>
            )}
            <LiteToggle className="mt-5" />
            <a
              href={FEEDBACK_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 flex h-12 items-center justify-center rounded-xl bg-record text-[15px] font-bold text-ink"
            >
              {t('about.feedback')}
            </a>
            <p className="mt-2 text-center text-[12px] text-quiet">{t('about.feedbackHint')}</p>
          </div>
        </div>
      )}
    </>
  );
}
