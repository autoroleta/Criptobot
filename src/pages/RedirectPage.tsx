import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { SpaFooter } from '@/components/SpaFooter';
import { Loader2 } from 'lucide-react';

export default function RedirectPage() {
  const { shortCode } = useParams<{ shortCode: string }>();
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!shortCode) {
      setError(true);
      return;
    }

    const redirect = async () => {
      try {
        // Fetch the link
        const { data: link, error: linkError } = await supabase
          .from('external_links')
          .select('*')
          .eq('short_code', shortCode)
          .eq('is_active', true)
          .maybeSingle();

        if (linkError || !link) {
          setError(true);
          return;
        }

        // Record click
        const sessionId = sessionStorage.getItem('session_id') || crypto.randomUUID();
        sessionStorage.setItem('session_id', sessionId);

        const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

        await supabase.from('external_link_clicks').insert({
          link_id: link.id,
          session_id: sessionId,
          device_type: isMobile ? 'mobile' : 'desktop',
          referrer: document.referrer || null,
          user_agent: navigator.userAgent,
        });

        // Ensure URL has protocol
        let url = link.destination_url;
        if (!/^https?:\/\//i.test(url)) {
          url = 'https://' + url;
        }
        window.location.href = url;
      } catch {
        setError(true);
      }
    };

    redirect();
  }, [shortCode]);

  if (error) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <div className="flex items-center justify-center py-12">
          <p>Link não encontrado.</p>
        </div>
        <SpaFooter variant="default" compact />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
      <SpaFooter variant="default" compact />
    </div>
  );
}
