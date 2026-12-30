import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { AUTOROLETA_CANONICAL_PATH, LEGACY_COMMERCIAL_ROUTES, buildCanonicalAutoRoletaLocation } from '@/lib/autoRoletaRoutes';
import { LEGACY_IA_ROLETA_ROUTES } from '@/legacy/legacyRoutes';

describe('AutoRoleta canonical routes', () => {
  it('preserva parâmetros úteis de compra, login, idioma e atribuição', () => {
    const target = buildCanonicalAutoRoletaLocation(
      '?plan=mensal&session_id=checkout_123&utm_source=campanha&lang=pt-BR&unused=drop',
      '#access_token=private-browser-fragment',
    );

    expect(target.pathname).toBe(AUTOROLETA_CANONICAL_PATH);
    expect(target.search).toBe('?plan=mensal&session_id=checkout_123&utm_source=campanha&lang=pt-BR');
    expect(target.hash).toBe('#access_token=private-browser-fragment');
  });

  it('descarta parâmetros desconhecidos sem criar query vazia', () => {
    expect(buildCanonicalAutoRoletaLocation('?debug=1&source=old', '')).toEqual({
      pathname: '/autoroleta',
      search: '',
      hash: '',
    });
  });

  it('mantém as rotas comerciais antigas fora dos aliases do painel', () => {
    const paths = LEGACY_COMMERCIAL_ROUTES.map((route) => route.path);
    expect(paths).toContain('/oferta');
    expect(paths).toContain('/global');
    expect(paths).toContain('/comprar/vitalicio');
    expect(paths).not.toContain('/roleta');
  });

  it('mantém manifesto lazy do IA Roleta sincronizado com a compatibilidade comercial', () => {
    const documented = LEGACY_COMMERCIAL_ROUTES.map((route) => route.path).sort();
    const executable = LEGACY_IA_ROLETA_ROUTES.map((route) => route.path).sort();
    expect(executable).toEqual(documented);
    expect(LEGACY_IA_ROLETA_ROUTES.every((route) => route.owner === 'IA Roleta')).toBe(true);
    expect(LEGACY_IA_ROLETA_ROUTES.every((route) => route.status === 'compatibilidade-comercial')).toBe(true);
  });

  it('não importa páginas comerciais de forma estática no roteador principal', () => {
    const appSource = readFileSync(`${process.cwd()}/src/App.tsx`, 'utf8');
    expect(appSource).not.toMatch(/import\s+RoletaLanding\s+from/);
    expect(appSource).not.toMatch(/import\s+RoletaLandingGlobal\s+from/);
    expect(appSource).not.toMatch(/import\s+Comunidade\s+from/);
    expect(appSource).not.toMatch(/import\s+ComprarRedirect\s+from/);
    expect(appSource).not.toMatch(/import\s+RoletaUpgrade\s+from/);
  });

  it('mantém páginas comerciais isoladas da pasta de páginas AutoRoleta', () => {
    const manifestSource = readFileSync(`${process.cwd()}/src/legacy/legacyRoutes.tsx`, 'utf8');
    expect(manifestSource).toContain("import('@/legacy/pages/RoletaLanding')");
    expect(manifestSource).toContain("import('@/legacy/pages/RoletaLandingGlobal')");
    expect(manifestSource).toContain("import('@/legacy/pages/Comunidade')");
    expect(manifestSource).toContain("import('@/legacy/pages/ComprarRedirect')");
    expect(manifestSource).toContain("import('@/legacy/pages/RoletaUpgrade')");
    expect(manifestSource).not.toContain("import('@/pages/");
  });
});