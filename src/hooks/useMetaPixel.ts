import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { trackMetaEvent } from '@/lib/metaPixel';

/** Fires a Meta Pixel PageView on first load and on every SPA route change. */
export function useMetaPixel() {
  const location = useLocation();
  const lastPath = useRef<string | null>(null);

  useEffect(() => {
    if (lastPath.current === location.pathname) return;
    lastPath.current = location.pathname;
    void trackMetaEvent('PageView');
  }, [location.pathname]);
}
