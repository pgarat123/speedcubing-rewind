import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { WCA_CLIENT_ID, YEAR } from '../config';
import { startWcaLogin } from '../lib/wca/oauth';
import { useApp } from '../state/app';
import { ArrowRight, Lock } from '../ui/icons';
import { field, LangToggle, Logo, primaryButton, ScreenFrame, secondaryButton } from '../ui/parts';
import { AboutButton } from '../ui/About';
import { LiteToggle } from '../ui/LiteToggle';

/** Format d'un WCA ID : année, 4 lettres, 2 chiffres (2023GARA03). */
const WCA_ID = /^\d{4}[A-Z]{4}\d{2}$/;

const mini = 'absolute flex h-[266px] w-[150px] flex-col justify-end gap-1.5 rounded-2xl p-4 shadow-[0_18px_40px_rgba(0,0,0,.45)]';

export default function Home() {
  const { t } = useTranslation();
  const { go, wca, loadWcaId, disconnectWca } = useApp();
  const [wcaId, setWcaId] = useState('');
  const [idError, setIdError] = useState(false);

  return (
    <ScreenFrame>
      <div className="flex items-center justify-between pt-2">
        <div className="flex min-w-0 items-center gap-2.5 max-[400px]:gap-2">
          <Logo />
          <span className="text-xs font-extrabold tracking-[0.14em] whitespace-nowrap [font-stretch:115%] max-[400px]:tracking-[0.06em] max-[400px]:[font-stretch:100%]">{t('common.app')}</span>
        </div>
        <div className="flex gap-1">
          <AboutButton />
          <LangToggle />
        </div>
      </div>

      {/* Sur deux lignes (« Ton année 2026 / en speedcubing. ») sur un écran de téléphone. */}
      <h1 className="mt-9 text-[min(32px,8.2vw)] leading-[1.02] font-black tracking-[-0.03em] text-balance [font-stretch:125%]">{t('home.title', { year: YEAR })}</h1>
      <p className="mt-4 text-[17px] leading-[1.45] text-[#D6D5DC]">{t('home.lead')}</p>

      {/* Aperçu décoratif de trois cartes */}
      <div aria-hidden="true" className="relative mt-6 h-[300px] w-[342px] shrink-0 self-center origin-top max-[389px]:scale-[.94]">
        <div className={`${mini} left-1.5 top-[34px] -rotate-9 bg-travel text-paper`}>
          <b className="hero text-[44px]">1 840</b>
          <span className="text-[13px] font-bold">{t('home.miniKm')}</span>
        </div>
        <div className={`${mini} left-[196px] top-[30px] rotate-8 bg-ink text-time shadow-[0_0_0_1.5px_#3A3A42,0_18px_40px_rgba(0,0,0,.45)]`}>
          <b className="hero text-[44px]">{t('common.hours', { h: 29 })}</b>
          <span className="text-[13px] font-bold text-paper">{t('home.miniPractice')}</span>
        </div>
        <div className={`${mini} left-[110px] top-3 bg-record text-ink`}>
          <b className="hero text-[44px]">9</b>
          <span className="text-[13px] font-bold">{t('home.miniPrs')}</span>
        </div>
      </div>

      <div className="grow" />

      <div className="flex flex-col gap-2.5">
        {wca.status !== 'off' ? (
          <button type="button" className={primaryButton} onClick={() => go('depot')}>
            {wca.status === 'ready' ? t('home.continueAs', { name: wca.data.person.person.name.split(' ')[0] }) : t('home.continueConnected')}
            <ArrowRight />
          </button>
        ) : (
        <button
          type="button"
          className={primaryButton}
          disabled={!WCA_CLIENT_ID}
          title={WCA_CLIENT_ID ? undefined : t('home.noClientId')}
          onClick={() => WCA_CLIENT_ID && void startWcaLogin(WCA_CLIENT_ID)}
        >
          {t('home.login')}
          <ArrowRight />
        </button>
        )}
        {wca.status === 'off' ? (
          <>
            {/* Sans connexion : un WCA ID suffit, l'API publique donne les mêmes résultats. */}
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const id = wcaId.trim().toUpperCase();
                if (!WCA_ID.test(id)) {
                  setIdError(true);
                  return;
                }
                loadWcaId(id);
                go('depot');
              }}
            >
              <label className="sr-only" htmlFor="wca-id">{t('home.idLabel')}</label>
              <input
                id="wca-id"
                className={`${field} h-[52px] font-mono uppercase placeholder:font-sans placeholder:text-[14px] placeholder:normal-case`}
                placeholder={t('home.idPlaceholder')}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={10}
                value={wcaId}
                aria-invalid={idError}
                aria-describedby={idError ? 'wca-id-error' : undefined}
                onChange={(e) => {
                  setWcaId(e.target.value);
                  setIdError(false);
                }}
              />
              <button type="submit" className="h-[52px] shrink-0 cursor-pointer rounded-[14px] border-[1.5px] border-line px-4 text-base font-bold hover:border-quiet">
                {t('home.idSubmit')}
              </button>
            </form>
            {idError && <p id="wca-id-error" role="alert" className="-mt-1 text-xs text-[#FFB4A8]">{t('home.idInvalid')}</p>}
            <button type="button" onClick={() => go('depot')} className="flex h-10 cursor-pointer items-center justify-center text-[15px] font-semibold text-quiet hover:text-paper">
              {t('home.noWca')}
            </button>
          </>
        ) : (
          <button type="button" className={secondaryButton} onClick={disconnectWca}>
            {/* Profil chargé par son ID, sans connexion : on parle de changer d'ID. */}
            {wca.status === 'ready' && !wca.me ? t('home.changeId') : t('depot.disconnect')}
          </button>
        )}
      </div>
      {!WCA_CLIENT_ID && wca.status === 'off' && <p className="mt-3 text-center text-xs text-[#FFB066]">{t('home.noClientId')}</p>}
      <LiteToggle className="mt-2" />

      <p className="mt-2 flex items-center justify-center gap-2 text-[13px] text-quiet">
        <Lock />
        {t('home.privacy')}
      </p>
    </ScreenFrame>
  );
}
