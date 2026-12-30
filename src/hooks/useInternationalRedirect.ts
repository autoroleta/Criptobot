import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { detectCountry, getCountryOverride } from './useGeoPricing';

/**
 * Redireciona visitantes de fora do Brasil de /oferta para /oferta-global.
 * Não intrusivo: se a detecção falhar, mantém a página brasileira.
 * Overrides: ?intl=1 força internacional, ?br=1 força Brasil, ?country=XX para QA.
 */
export function useInternationalRedirect(targetPath = '/oferta-global') {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const forceBr = params.get('br') === '1';
    const forceIntl = params.get('intl') === '1';
    if (forceBr) return;

    let active = true;
    const go = () => {
      if (!active) return;
      navigate({ pathname: targetPath, search: location.search }, { replace: true });
    };

    if (forceIntl) {
      go();
      return;
    }

    (async () => {
      const override = getCountryOverride(location.search);
      const info = override || (await detectCountry());
      if (!info?.country) return; // falhou: mantém versão brasileira
      if (info.country !== 'BR') go();
    })();

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.search]);
}
