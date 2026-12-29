import type { ReactNode } from 'react';
import { fieldControlClass } from '../ui/field';

export const adminFieldClass = fieldControlClass;

export function AdminSection({ icon, title, help, compactMobile = false, children }: {
  icon?: ReactNode; title: string; help?: string; compactMobile?: boolean; children: ReactNode;
}) {
  return (
    <section className={`rounded-[2rem] border border-white/10 bg-ozora-navy/55 p-5 shadow-[0_24px_70px_rgba(0,0,0,0.18)] md:p-7 ${compactMobile ? 'max-md:rounded-2xl max-md:p-3' : ''}`}>
      <div className="flex items-center gap-3">
        {icon ? <span className={`flex h-10 w-10 items-center justify-center rounded-2xl bg-ozora-turquoise/10 text-ozora-turquoise ${compactMobile ? 'max-md:size-9 max-md:shrink-0 max-md:rounded-xl' : ''}`}>{icon}</span> : null}
        <div>
          <h2 className="font-display text-xl font-bold text-ozora-cream">{title}</h2>
          {help ? <p className="text-xs text-ozora-cream/45">{help}</p> : null}
        </div>
      </div>
      <div className={`mt-6 space-y-5 ${compactMobile ? 'max-md:mt-4 max-md:space-y-4' : ''}`}>{children}</div>
    </section>
  );
}
