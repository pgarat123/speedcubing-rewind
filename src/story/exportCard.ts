import { toBlob } from 'html-to-image';
/** Largeur d'une carte (voir CardFrame) : 1080 / 405 donne un PNG 1080 × 1920, format story. */
const EXPORT_RATIO = 1080 / 405;

/**
 * Exporte une carte en PNG 1080 × 1920. Les éléments marqués
 * data-export-ignore (barre de progression, boutons) sont retirés.
 * `share` ouvre le partage natif quand il accepte les fichiers, sinon télécharge.
 */
export async function exportCard(node: HTMLElement, fileName: string, mode: 'share' | 'download', title: string): Promise<void> {
  const blob = await toBlob(node, {
    pixelRatio: EXPORT_RATIO,
    cacheBust: true,
    filter: (n) => !(n instanceof HTMLElement && n.dataset.exportIgnore === 'true'),
  });
  if (!blob) return;
  const file = new File([blob], fileName, { type: 'image/png' });
  if (mode === 'share' && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title }).catch(() => undefined);
    return;
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
