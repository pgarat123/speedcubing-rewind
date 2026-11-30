import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft } from './icons';

/** Logo : quatre stickers 2×2. */
export function Logo() {
  return (
    <div aria-hidden="true" className="grid w-[26px] grid-cols-2 gap-[3px]">
      <div className="h-[11px] rounded-[3px] bg-record" />
      <div className="h-[11px] rounded-[3px] bg-comp" />
      <div className="h-[11px] rounded-[3px] bg-travel" />
      <div className="h-[11px] rounded-[3px] bg-habit" />
    </div>
  );
}

export function LangToggle() {
  const { t, i18n } = useTranslation();
  return (
    <div role="group" aria-label={t('common.language')} className="flex gap-1">
      {(['fr', 'en'] as const).map((l) => {
        const on = i18n.language === l;
        return (
          <button
            key={l}
            type="button"
            aria-pressed={on}
            onClick={() => void i18n.changeLanguage(l)}
            className={`h-9 min-w-11 cursor-pointer rounded-[10px] px-2.5 text-[13px] font-extrabold uppercase ${
              on ? 'bg-paper text-ink' : 'border-[1.5px] border-line text-quiet hover:text-paper'
            }`}
          >
            {l}
          </button>
        );
      })}
    </div>
  );
}

/** En-tête des écrans d'étapes : retour, "Étape n sur N", barre de progression. */
export function StepHeader({ n, total, onBack }: { n: number; total: number; onBack: () => void }) {
  const { t } = useTranslation();
  return (
    <>
      <div className="flex items-center justify-between">
        <button type="button" onClick={onBack} aria-label={t('common.back')} className="-ml-3 flex size-11 cursor-pointer items-center justify-center">
          <ChevronLeft />
        </button>
        <span className="text-[13px] font-bold text-quiet">{t('common.step', { n, total })}</span>
        <span className="w-8" />
      </div>
      <div className="mt-1 flex gap-1">
        {Array.from({ length: total }, (_, i) => (
          <div key={i} className={`h-1 flex-1 rounded-sm ${i < n ? 'bg-record' : 'bg-graphite'}`} />
        ))}
      </div>
    </>
  );
}

/** Cadre mobile des écrans hors story (390 px de large au maximum). */
export function ScreenFrame({ children }: { children: ReactNode }) {
  return <main className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col px-6 pb-7 pt-3">{children}</main>;
}

export const primaryButton =
  'flex h-14 w-full cursor-pointer items-center justify-center gap-2.5 rounded-[14px] bg-record text-[17px] font-extrabold text-ink transition hover:bg-[#FFE27A] disabled:cursor-not-allowed disabled:opacity-40';
export const secondaryButton =
  'flex h-[52px] w-full cursor-pointer items-center justify-center rounded-[14px] border-[1.5px] border-line text-base font-bold text-paper transition hover:border-quiet';
export const field =
  'h-[50px] w-full rounded-xl border-[1.5px] border-line bg-[#18181D] px-3.5 text-base text-paper placeholder:text-[#6E6E78] focus:border-record focus:outline-none';
