import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Close, Info } from './icons';
import { LiteToggle } from './LiteToggle';

export const FEEDBACK_URL = 'https://docs.google.com/forms/d/e/1FAIpQLSfpveKJ9IWcqjlxEt3D9MJJl0k_mdDjq8ciNEIYGAnuLUIq0Q/viewform?usp=dialog';

/** Bouton « i » de l'accueil : ce qu'est l'app, d'où viennent les données, lien vers le formulaire d'avis. */
export function AboutButton() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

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
