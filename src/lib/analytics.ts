import { inject } from '@vercel/analytics';

/**
 * Mesure d'audience anonyme (Vercel Web Analytics) : pas de cookie, une
 * empreinte de visite effacée chaque jour. Seules les pages vues sont comptées.
 */

/** Lien partagé : /2023GARA03 (même motif que SHARED_PATH dans state/app). */
const SHARED_STORY = /^\/\d{4}[A-Za-z]{4}\d{2}\/?$/;

/**
 * URL envoyée à la mesure d'audience : sans paramètres ni ancre (le retour de
 * connexion WCA passe par /callback?code=…), et les liens partagés regroupés
 * sous /[wcaId] : on compte les stories partagées sans noter qui est consulté.
 */
export function anonymizeUrl(url: string): string {
  const u = new URL(url);
  u.search = '';
  u.hash = '';
  if (SHARED_STORY.test(u.pathname)) u.pathname = '/[wcaId]';
  return u.toString();
}

export function startAnalytics(): void {
  // En prod seulement : en dev, le script de debug viendrait d'un autre domaine, pour rien.
  if (!import.meta.env.PROD) return;
  inject({ mode: 'production', beforeSend: (event) => ({ ...event, url: anonymizeUrl(event.url) }) });
}
