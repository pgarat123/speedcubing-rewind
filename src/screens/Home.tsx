import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { WCA_CLIENT_ID, YEAR } from '../config';
import { startWcaLogin } from '../lib/wca/oauth';
import { useApp } from '../state/app';
import { ArrowRight, Lock } from '../ui/icons';
import { field, LangToggle, Logo, primaryButton, ScreenFrame, secondaryButton } from '../ui/parts';

const mini = 'absolute flex h-[266px] w-[150px] flex-col justify-end gap-1.5 rounded-2xl p-4 shadow-[0_18px_40px_rgba(0,0,0,.45)]';

export default function Home() {
  const { t } = useTranslation();
  const { go, wca, loadWcaId, disconnectWca } = useApp();
  const [devId, setDevId] = useState('');

  return (
    <ScreenFrame>
      <div className="flex items-center justify-between pt-2">
        <div className="flex items-center gap-2.5">
          <Logo />
          <span className="text-xs font-extrabold tracking-[0.14em] [font-stretch:115%]">{t('common.app')}</span>
        </div>
        <LangToggle />
      </div>

      <h1 className="mt-9 text-[38px] leading-[.98] font-black tracking-[-0.03em] [font-stretch:125%]">{t('home.title', { year: YEAR })}</h1>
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
          <button type="button" className={secondaryButton} onClick={() => go('depot')}>
            {t('home.noWca')}
          </button>
        ) : (
          <button type="button" className={secondaryButton} onClick={disconnectWca}>
            {t('depot.disconnect')}
          </button>
        )}
      </div>
      {!WCA_CLIENT_ID && wca.status === 'off' && <p className="mt-3 text-center text-xs text-[#FFB066]">{t('home.noClientId')}</p>}

      {import.meta.env.DEV && (
        <form
          className="mt-4 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!devId.trim()) return;
            loadWcaId(devId);
            go('depot');
          }}
        >
          <label className="sr-only" htmlFor="dev-wca-id">{t('home.devTitle')}</label>
          <input id="dev-wca-id" className={`${field} h-11 font-mono text-sm`} placeholder={t('home.devPlaceholder')} title={t('home.devTitle')} value={devId} onChange={(e) => setDevId(e.target.value)} />
          <button type="submit" className="h-11 shrink-0 cursor-pointer rounded-xl border-[1.5px] border-line px-3 text-sm font-bold" disabled={wca.status === 'loading'}>
            {t('home.devLoad')}
          </button>
        </form>
      )}

      <p className="mt-[18px] flex items-center justify-center gap-2 text-[13px] text-quiet">
        <Lock />
        {t('home.privacy')}
      </p>
    </ScreenFrame>
  );
}
