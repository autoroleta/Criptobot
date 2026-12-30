import { useEffect, type ReactNode } from 'react';

const LEGACY_ROBOTS_CONTENT = 'noindex, nofollow, noarchive';

function ensureRobotsMeta() {
  const existing = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
  if (existing) return { element: existing, created: false };

  const element = document.createElement('meta');
  element.name = 'robots';
  document.head.appendChild(element);
  return { element, created: true };
}

/**
 * Delimita visualmente e para mecanismos de busca as páginas comerciais do
 * produto anterior. A URL e o fluxo continuam intactos por compatibilidade.
 */
export function LegacyIaRoletaRoute({ children }: { children: ReactNode }) {
  useEffect(() => {
    const { element, created } = ensureRobotsMeta();
    const previous = element.content;
    const previousTitle = document.title;
    const description = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const previousDescription = description?.content;
    element.content = LEGACY_ROBOTS_CONTENT;
    document.title = 'IA Roleta — produto separado';
    if (description) description.content = 'Página preservada do IA Roleta, produto separado do AutoRoleta.';

    return () => {
      if (created) element.remove();
      else element.content = previous;
      document.title = previousTitle;
      if (description && previousDescription) description.content = previousDescription;
    };
  }, []);

  return (
    <div data-product="ia-roleta-legacy">
      <div className="relative z-[70] border-b border-warning/35 bg-warning/10 px-3 py-2 text-center text-xs font-semibold text-foreground">
        IA Roleta — produto separado do AutoRoleta
      </div>
      {children}
    </div>
  );
}
