'use client';

import { useState } from 'react';
import { Play } from 'lucide-react';

type Props = {
  videoRef: string | null;
  titre: string;
  vignetteUrl?: string | null;
  duree?: string;
};

/** Façade de lecteur vidéo.
 *  L'iframe YouTube n'est injectée qu'au clic : elle pèse plusieurs centaines
 *  de kilo-octets et poserait des cookies tiers sur une page que la plupart
 *  des visiteurs quittent après avoir voté (brief §12.1).
 *  Sans JavaScript, le bloc devient un lien vers YouTube. */
export function VideoFacade({ videoRef, titre, vignetteUrl, duree }: Props) {
  const [lance, setLance] = useState(false);

  if (!videoRef) return null;

  if (lance) {
    return (
      <div className="aspect-video w-full overflow-hidden rounded-bloc bg-nuit-900">
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${videoRef}?autoplay=1&rel=0`}
          title={titre}
          allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="h-full w-full border-0"
        />
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setLance(true)}
      className="group relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-bloc bg-nuit-900"
      aria-label={`Lire la vidéo : ${titre}`}
    >
      {vignetteUrl && (
        // La vignette est une image locale, légère : jamais celle de YouTube,
        // qui ferait une requête vers un domaine tiers.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={vignetteUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
      )}
      <span className="relative flex h-20 w-20 items-center justify-center rounded-pilule bg-rose-500 text-white transition-transform duration-normale group-hover:scale-105">
        <Play size={32} strokeWidth={2} fill="currentColor" aria-hidden="true" />
      </span>
      {duree && (
        <span className="absolute bottom-s-3 right-s-3 rounded-champ bg-white/90 px-s-2 py-s-1 text-micro font-bold">
          {duree}
        </span>
      )}
    </button>
  );
}

/** Carte compacte « Regarde sa vente », au-dessus de la ligne de flottaison
 *  sur mobile : elle annonce la vidéo sans la charger. */
export function VideoAnnonce({ duree }: { duree?: string }) {
  return (
    <div className="flex items-center gap-s-4 rounded-bloc border-2 border-gris-200 p-s-3">
      <span className="flex h-14 w-20 shrink-0 items-center justify-center rounded-champ bg-nuit-900">
        <Play size={22} strokeWidth={2} fill="currentColor" className="text-rose-500" aria-hidden="true" />
      </span>
      <span>
        <span className="block font-bold">Regarde sa vente</span>
        <span className="block text-petit text-gris-600">Vidéo{duree ? ` · ${duree}` : ''}</span>
      </span>
    </div>
  );
}
