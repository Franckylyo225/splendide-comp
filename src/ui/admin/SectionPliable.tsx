import { ChevronRight } from 'lucide-react';

type Props = {
  titre: string;
  resume?: string;
  badge?: React.ReactNode;
  ouverte?: boolean;
  children: React.ReactNode;
};

export function SectionPliable({ titre, resume, badge, ouverte, children }: Props) {
  return (
    <details
      open={ouverte}
      className="group rounded-bloc border border-gris-200 bg-white"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-s-4 p-s-5 [&::-webkit-details-marker]:hidden">
        <div className="flex items-center gap-s-3">
          <ChevronRight
            size={20}
            strokeWidth={2}
            className="shrink-0 text-gris-600 transition-transform group-open:rotate-90"
            aria-hidden="true"
          />
          <div>
            <span className="font-bold">{titre}</span>
            {resume && <span className="ml-s-3 text-petit text-gris-600">{resume}</span>}
          </div>
        </div>
        {badge}
      </summary>
      <div className="border-t border-gris-100 p-s-5">{children}</div>
    </details>
  );
}
