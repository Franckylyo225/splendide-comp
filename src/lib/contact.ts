/** Coordonnées d'ENTREPRISE GOULI-CO. Elles ne varient pas d'une édition à l'autre :
 *  elles restent donc en constantes, contrairement à tout ce qui est annuel. */
export const CONTACT = {
  whatsapp: '+225 05 03 61 37 67',
  whatsappE164: '22505036 13767'.replace(/\s/g, ''),
  second: '+225 01 71 79 14 75',
  bureaux: [
    { ville: 'Abidjan Yopougon', adresse: 'Ananeraie Antenne' },
    { ville: 'Gagnoa', adresse: 'Hévéa 3, carrefour Onybabré' },
  ],
  siteGouliCo: 'https://goulico.ci',
  baseline: 'La compétition commerciale féminine de Côte d’Ivoire.',
  endossement: 'Issu du concept Splendide d’ENTREPRISE GOULI-CO',
} as const;

/** Lien WhatsApp avec message prérempli. */
export function lienWhatsApp(message?: string): string {
  const base = `https://wa.me/${CONTACT.whatsappE164}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}
