import { useTranslation } from 'react-i18next';
import { useApp } from '../state/app';

/**
 * Animations simplifiées : cube à taille réelle et sans vibrations. Rarement
 * utile (le mode s'active seul quand le zoom rame), d'où sa place dans le
 * panneau « i » plutôt que sur l'accueil.
 */
export function LiteToggle({ className = '' }: { className?: string }) {
  const { t } = useTranslation();
  const { lite, setLite } = useApp();
  return (
    <label className={`flex cursor-pointer items-center gap-3 rounded-[14px] bg-ink px-4 py-3 ${className}`}>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold text-paper">{t('lite.title')}</span>
        <span className="mt-0.5 block text-[13px] leading-[1.35] text-quiet">{t('lite.hint')}</span>
      </span>
      <input type="checkbox" role="switch" className="peer sr-only" checked={lite} onChange={(e) => setLite(e.target.checked)} />
      <span aria-hidden="true" className={`relative h-6 w-10 shrink-0 rounded-full transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-paper ${lite ? 'bg-habit' : 'bg-line'}`}>
        <span className={`absolute top-0.5 left-0.5 size-5 rounded-full bg-paper transition-transform ${lite ? 'translate-x-4' : ''}`} />
      </span>
    </label>
  );
}
