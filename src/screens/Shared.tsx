import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useApp } from '../state/app';
import { Logo, primaryButton, ScreenFrame } from '../ui/parts';
import { LiteToggle } from '../ui/LiteToggle';

/**
 * Ouverture d'un lien partagé (/2015DEGL01) : chargement du profil WCA
 * public, puis la story s'ouvre d'elle-même.
 */
export default function Shared() {
  const { t } = useTranslation();
  const { wca, go, shared, exitShared } = useApp();

  useEffect(() => {
    if (wca.status === 'ready') go('story');
  }, [wca.status, go]);

  const failed = wca.status === 'error' || wca.status === 'no_wca_id';
  const p = wca.status === 'loading' ? wca.progress : undefined;
  return (
    <ScreenFrame>
      <div className="flex items-center gap-2.5 pt-2">
        <Logo />
        <span className="text-xs font-extrabold tracking-[0.14em] whitespace-nowrap [font-stretch:115%]">{t('common.app')}</span>
      </div>
      <div className="flex grow flex-col justify-center">
        <p className="font-mono text-[15px] font-bold text-quiet">{shared}</p>
        <h1 className="mt-2 text-[32px] leading-[1.02] font-black tracking-[-0.03em] text-balance [font-stretch:125%]">
          {failed ? t(wca.status === 'error' && wca.notFound ? 'shared.notFound' : 'shared.error') : t('shared.loading')}
        </h1>
        {!failed && (
          <p role="status" className="mt-4 text-[15px] text-[#D6D5DC]">
            {p && p[1] > 0 ? t('shared.progress', { done: p[0], total: p[1] }) : t('shared.wait')}
          </p>
        )}
      </div>
      <LiteToggle className="mb-3" />
      <button type="button" className={primaryButton} onClick={exitShared}>
        {t(failed ? 'shared.home' : 'shared.makeYours')}
      </button>
    </ScreenFrame>
  );
}
