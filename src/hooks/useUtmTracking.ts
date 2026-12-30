import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';

const getDeviceType = (): string => {
  const ua = navigator.userAgent;
  if (/tablet|ipad|playbook|silk/i.test(ua)) return 'tablet';
  if (/mobile|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(ua)) return 'mobile';
  return 'desktop';
};

const getSessionId = (): string => {
  let sessionId = sessionStorage.getItem('utm_session_id');
  if (!sessionId) {
    sessionId = crypto.randomUUID();
    sessionStorage.setItem('utm_session_id', sessionId);
  }
  return sessionId;
};

export function useUtmTracking() {
  const location = useLocation();

  useEffect(() => {
    const trackVisit = async () => {
      const searchParams = new URLSearchParams(location.search);
      
      const utmSource = searchParams.get('utm_source');
      const utmMedium = searchParams.get('utm_medium');
      const utmCampaign = searchParams.get('utm_campaign');
      const utmTerm = searchParams.get('utm_term');
      const utmContent = searchParams.get('utm_content');

      // Store UTM params in sessionStorage for persistence across navigation
      if (utmSource) {
        sessionStorage.setItem('utm_source', utmSource);
        sessionStorage.setItem('utm_medium', utmMedium || '');
        sessionStorage.setItem('utm_campaign', utmCampaign || '');
        sessionStorage.setItem('utm_term', utmTerm || '');
        sessionStorage.setItem('utm_content', utmContent || '');
      }

      // Get stored UTM params or current ones
      const storedSource = sessionStorage.getItem('utm_source') || utmSource;
      
      try {
        await supabase.from('page_visits_roleta').insert({
          page_path: location.pathname,
          utm_source: storedSource || null,
          utm_medium: sessionStorage.getItem('utm_medium') || utmMedium || null,
          utm_campaign: sessionStorage.getItem('utm_campaign') || utmCampaign || null,
          utm_term: sessionStorage.getItem('utm_term') || utmTerm || null,
          utm_content: sessionStorage.getItem('utm_content') || utmContent || null,
          referrer: document.referrer || null,
          user_agent: navigator.userAgent,
          session_id: getSessionId(),
          device_type: getDeviceType(),
        });
      } catch (error) {
        console.error('Error tracking visit:', error);
      }
    };

    trackVisit();
  }, [location.pathname]);
}
