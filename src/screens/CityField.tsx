import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cityDetail, searchCities, type GeoResult } from '../lib/geo';
import { useApp } from '../state/app';
import { Check } from '../ui/icons';
import { field } from '../ui/parts';

/**
 * Ville facultative, pour compter les km de la carte Sur la route.
 * On tape un nom ou un code postal, puis on choisit dans la liste : deux
 * Massy ne se confondent plus. Les villes du pays du profil WCA passent devant.
 */
export default function CityField() {
  const { t, i18n } = useTranslation();
  const { home, setHome, wca } = useApp();
  const [query, setQuery] = useState(home?.label ?? '');
  const [results, setResults] = useState<GeoResult[]>([]);
  const [status, setStatus] = useState<'idle' | 'searching' | 'done' | 'error'>('idle');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const listId = useId();
  const abort = useRef<AbortController | null>(null);

  // Pays préféré : celui du profil WCA, sinon la région du navigateur (fr-FR → FR).
  const preferred = wca.status === 'ready' ? wca.data.person.person.country_iso2 : (navigator.language.split('-')[1]?.toUpperCase() ?? null);

  useEffect(() => {
    const q = query.trim();
    if (home && q === home.label) return;
    if (q.length < 2) {
      setResults([]);
      setStatus('idle');
      return;
    }
    const timer = window.setTimeout(() => {
      abort.current?.abort();
      const ctrl = new AbortController();
      abort.current = ctrl;
      setStatus('searching');
      searchCities(q, i18n.language, preferred, ctrl.signal)
        .then((r) => {
          setResults(r);
          setStatus('done');
          setActive(r.length ? 0 : -1);
          setOpen(true);
        })
        .catch((e: unknown) => {
          if (!(e instanceof DOMException && e.name === 'AbortError')) setStatus('error');
        });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [query, i18n.language, preferred, home]);

  function choose(r: GeoResult) {
    const label = `${r.name}, ${cityDetail(r)}`;
    setHome({ label, lat: r.latitude, lon: r.longitude });
    setQuery(label);
    setOpen(false);
    setResults([]);
  }

  const showList = open && results.length > 0;
  const hint = home
    ? null
    : status === 'searching'
      ? t('depot.citySearching')
      : status === 'done' && !results.length
        ? t('depot.cityNotFound')
        : status === 'error'
          ? t('depot.cityError')
          : t('depot.cityHint');

  return (
    <div className="relative mt-3.5 flex flex-col gap-2">
      <label htmlFor="ville" className="text-sm font-bold">
        {t('depot.city')} <span className="font-medium text-quiet">{t('depot.optional')}</span>
      </label>
      <input
        id="ville"
        className={field}
        type="text"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        placeholder={t('depot.cityPlaceholder')}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          if (home) setHome(null);
        }}
        onFocus={() => results.length && setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (!showList) return;
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActive((a) => Math.min(a + 1, results.length - 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === 'Enter' && active >= 0) {
            e.preventDefault();
            choose(results[active]!);
          } else if (e.key === 'Escape') setOpen(false);
        }}
        aria-describedby="ville-hint"
      />
      {showList && (
        <ul id={listId} role="listbox" className="absolute inset-x-0 top-[78px] z-20 overflow-hidden rounded-xl border-[1.5px] border-line bg-[#18181D] shadow-[0_18px_40px_rgba(0,0,0,.5)]">
          {results.map((r, i) => (
            <li
              key={`${r.latitude},${r.longitude}`}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(r);
              }}
              onMouseEnter={() => setActive(i)}
              className={`cursor-pointer border-b border-graphite px-3.5 py-2.5 last:border-b-0 ${i === active ? 'bg-graphite' : ''}`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate text-[15px] font-bold">{r.name}</span>
                {r.postcodes?.[0] && <span className="shrink-0 font-mono text-xs text-quiet">{r.postcodes[0].split(' ')[0]}</span>}
              </div>
              <div className="truncate text-xs text-quiet">{cityDetail(r)}</div>
            </li>
          ))}
        </ul>
      )}
      <span id="ville-hint" aria-live="polite" className={`flex items-center gap-1.5 text-xs ${home ? 'text-[#7BE3A8]' : status === 'done' && !results.length ? 'text-[#FFB066]' : 'text-quiet'}`}>
        {home ? (
          <>
            <Check size={14} />
            {t('depot.cityChosen')}
          </>
        ) : (
          hint
        )}
      </span>
    </div>
  );
}
