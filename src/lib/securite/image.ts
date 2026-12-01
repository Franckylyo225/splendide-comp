/** Validation des images téléversées.
 *
 *  Une seule règle, mais elle compte : le format est reconnu aux **premiers
 *  octets** du fichier, jamais à son extension ni au type annoncé par le
 *  navigateur. Les deux se falsifient en une seconde, et le fichier sera
 *  ensuite servi par notre propre route : un script renommé `.png` deviendrait
 *  une ressource de notre domaine.
 *
 *  Pas de SVG : c'est un document, pas une image, et il peut porter du script.
 *  Les logos vectoriels des partenaires passent donc par `public/`, déposés par
 *  un développeur, tant que rien ne les assainit.
 */

export type FormatImage = { type: string; extension: string };

const FORMATS: (FormatImage & { reconnait: (o: Buffer) => boolean })[] = [
  {
    type: 'image/jpeg',
    extension: 'jpg',
    reconnait: (o) => o[0] === 0xff && o[1] === 0xd8 && o[2] === 0xff,
  },
  {
    type: 'image/png',
    extension: 'png',
    reconnait: (o) =>
      o.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  {
    type: 'image/webp',
    extension: 'webp',
    reconnait: (o) =>
      o.subarray(0, 4).toString('ascii') === 'RIFF' &&
      o.subarray(8, 12).toString('ascii') === 'WEBP',
  },
];

/** Ce que l'attribut `accept` d'un champ de fichier doit proposer. */
export const TYPES_IMAGE_ACCEPTES = FORMATS.map((f) => f.type);

export type VerdictImage =
  | { ok: true; octets: Buffer; format: FormatImage }
  | { ok: false; message: string };

export async function verifierImage(
  fichier: unknown,
  maxOctets: number,
): Promise<VerdictImage> {
  if (!(fichier instanceof File) || fichier.size === 0) {
    return { ok: false, message: 'Aucun fichier reçu. Choisissez une image, puis envoyez.' };
  }
  if (fichier.size > maxOctets) {
    const mo = (octets: number) => Math.round((octets / 1024 / 1024) * 10) / 10;
    return {
      ok: false,
      message: `Image trop lourde : ${mo(fichier.size)} Mo pour ${mo(maxOctets)} Mo autorisés.`,
    };
  }

  const octets = Buffer.from(await fichier.arrayBuffer());
  const format = FORMATS.find((f) => f.reconnait(octets));
  if (!format) {
    return { ok: false, message: 'Format non reconnu. Envoyez une image JPEG, PNG ou WebP.' };
  }

  return { ok: true, octets, format: { type: format.type, extension: format.extension } };
}
