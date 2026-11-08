import { ImageResponse } from 'next/og';
import { ficheParSlug } from '@/modules/candidates/requetes';

export const runtime = 'nodejs';
export const alt = 'Vote pour cette finaliste de Splendide Compétition';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/** Aperçu affiché quand le lien est partagé sur WhatsApp ou Facebook.
 *  C'est la première image que voit la votante : s'il n'y en a pas, le lien ne
 *  se distingue pas d'un spam et n'est pas cliqué (brief §13.1).
 *  Contrainte WhatsApp : moins de 300 Ko et une réponse rapide.
 *
 *  `[À FAIRE]` La police Anton ne peut pas être chargée ici tant qu'on n'a que
 *  des WOFF2 : le générateur d'images demande du TTF ou de l'OTF. L'aperçu
 *  utilise donc une sans-serif grasse par défaut. Déposer `anton.ttf` dans
 *  `public/fonts/` suffira à le rendre conforme à la charte. */
export default async function Image({ params }: { params: { slug: string } }) {
  const fiche = await ficheParSlug(params.slug);
  const prenom = fiche?.prenom ?? '';
  const nom = fiche?.nom ?? '';
  const categorie = fiche?.categorie.nom ?? '';
  const zone = fiche?.zone?.nom;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          background: '#0B1A22',
          color: '#FFFFFF',
          fontFamily: 'sans-serif',
        }}
      >
        <div
          style={{
            width: 420,
            background: 'linear-gradient(160deg, #E6007E 0%, #9E0055 100%)',
            display: 'flex',
            alignItems: 'flex-end',
            padding: 48,
            fontSize: 150,
            fontWeight: 800,
            color: 'rgba(255,255,255,0.35)',
          }}
        >
          {String(fiche?.numero ?? 0).padStart(2, '0')}
        </div>

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: 64 }}>
          <div style={{ fontSize: 28, letterSpacing: 2, color: '#FF4DA6', fontWeight: 700 }}>
            VOTE GRATUIT · SPLENDIDE COMPÉTITION
          </div>
          <div style={{ fontSize: 86, fontWeight: 800, lineHeight: 1.05, marginTop: 18 }}>
            Vote pour {prenom}
          </div>
          <div style={{ fontSize: 40, marginTop: 14, color: '#D5DDE1' }}>
            {prenom} {nom}
          </div>
          <div style={{ display: 'flex', gap: 16, marginTop: 28, fontSize: 26 }}>
            <div style={{ background: '#E6007E', borderRadius: 999, padding: '10px 26px', fontWeight: 700 }}>
              {categorie}
            </div>
            {zone && (
              <div style={{ border: '2px solid rgba(255,255,255,0.5)', borderRadius: 999, padding: '10px 26px' }}>
                {zone}
              </div>
            )}
          </div>
        </div>
      </div>
    ),
    size,
  );
}
