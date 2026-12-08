import { useTranslation } from 'react-i18next';
import { useApp } from '../state/app';

/** Interrupteur du mode léger : cube moins détaillé, sans vibrations. Une seule ligne, l'accueil tient dans l'écran. */
export function LiteToggle({ className = '' }: { className?: string }) {
  const { t } = useTranslation();
  const { lite, setLite } = useApp();
  return (
    <label className={`flex min-h-8 cursor-pointer items-center justify-center gap-2.5 text-[13px] text-quiet ${className}`}>
      <input type="checkbox" role="switch" className="peer sr-only" checked={lite} onChange={(e) => setLite(e.target.checked)} />
      <span aria-hidden="true" className={`relative h-5 w-8 shrink-0 rounded-full transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-paper ${lite ? 'bg-habit' : 'bg-line'}`}>
        <span className={`absolute top-0.5 left-0.5 size-4 rounded-full bg-paper transition-transform ${lite ? 'translate-x-3' : ''}`} />
      </span>
      <span>
        <b className="font-bold text-paper">{t('lite.title')}</b> : {t('lite.hint')}
      </span>
    </label>
  );
}
