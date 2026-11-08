export const metadata = { robots: { index: false, follow: false } };

/** Gabarit du back-office : menu latéral et contenu fluide.
 *  La navigation est posée par chaque page, qui connaît son entrée active. */
export default function LayoutAdmin({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-gris-50 md:flex">{children}</div>;
}
