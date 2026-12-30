import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Brain, Sparkles, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import type { ProductType } from './AdminLayout';

interface Props {
  product: ProductType;
}

export function TrafficAnalyzer({ product }: Props) {
  const [period, setPeriod] = useState('30');
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const collectMetrics = async () => {
    const daysAgo = new Date();
    daysAgo.setDate(daysAgo.getDate() - parseInt(period));
    const since = daysAgo.toISOString();

    const visitsTable = 'page_visits_roleta';
    const usersTable = 'telegram_users_roleta';
    const exitTable = null;

    // Parallel queries
    const [visitsRes, usersRes, exitRes, linksRes] = await Promise.all([
      supabase.from(visitsTable).select('*').gte('created_at', since),
      supabase.from(usersTable).select('step, deposit_value, created_at').gte('created_at', since),
      exitTable
        ? supabase.from(exitTable).select('*').gte('created_at', since)
        : Promise.resolve({ data: [] as any[] }),
      supabase
        .from('external_link_clicks')
        .select('link_id, external_links!inner(label, product)')
        .eq('external_links.product', product)
        .gte('clicked_at', since),
    ]);

    const visits = visitsRes.data || [];
    const users = usersRes.data || [];
    const exitEvents = exitRes.data || [];
    const linkClicks = linksRes.data || [];

    // Aggregate visits
    const totalVisits = visits.length;
    const uniqueSessions = new Set(visits.map(v => v.session_id).filter(Boolean)).size;

    // Top sources
    const srcMap: Record<string, number> = {};
    visits.forEach(v => { if (v.utm_source) srcMap[v.utm_source] = (srcMap[v.utm_source] || 0) + 1; });
    const topSources = Object.entries(srcMap).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([source, count]) => ({ source, count }));

    // Top mediums
    const medMap: Record<string, number> = {};
    visits.forEach(v => { if (v.utm_medium) medMap[v.utm_medium] = (medMap[v.utm_medium] || 0) + 1; });
    const topMediums = Object.entries(medMap).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([medium, count]) => ({ medium, count }));

    // Top campaigns
    const campMap: Record<string, number> = {};
    visits.forEach(v => { if (v.utm_campaign) campMap[v.utm_campaign] = (campMap[v.utm_campaign] || 0) + 1; });
    const topCampaigns = Object.entries(campMap).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([campaign, count]) => ({ campaign, count }));

    // Device breakdown
    const devMap: Record<string, number> = {};
    visits.forEach(v => { const d = v.device_type || 'unknown'; devMap[d] = (devMap[d] || 0) + 1; });
    const deviceBreakdown = Object.entries(devMap).map(([device, count]) => ({ device, count }));

    // Funnel steps
    const stepMap: Record<string, number> = {};
    users.forEach(u => { stepMap[u.step] = (stepMap[u.step] || 0) + 1; });
    const funnelSteps = Object.entries(stepMap).map(([step, count]) => ({ step, count }));
    const welcomeCount = stepMap['welcome'] || 0;
    const approvedCount = stepMap['approved'] || 0;
    const totalUsers = users.length;
    const conversionRate = totalUsers > 0 ? ((approvedCount / totalUsers) * 100).toFixed(1) : '0';

    // Exit intent
    const views = exitEvents.filter(e => e.event_type === 'view').length;
    const accepts = exitEvents.filter(e => e.event_type === 'accept').length;
    const closes = exitEvents.filter(e => e.event_type === 'close').length;
    const exitConversionRate = views > 0 ? ((accepts / views) * 100).toFixed(1) : '0';

    // Exit intent by source
    const exitSrcMap: Record<string, { views: number; accepts: number }> = {};
    exitEvents.forEach(e => {
      const src = e.utm_source || 'direto';
      if (!exitSrcMap[src]) exitSrcMap[src] = { views: 0, accepts: 0 };
      if (e.event_type === 'view') exitSrcMap[src].views++;
      if (e.event_type === 'accept') exitSrcMap[src].accepts++;
    });
    const exitIntentBySrc = Object.entries(exitSrcMap).map(([source, data]) => ({ source, ...data }));

    // External links
    const linkMap: Record<string, number> = {};
    linkClicks.forEach((c: any) => {
      const label = c.external_links?.label || c.link_id;
      linkMap[label] = (linkMap[label] || 0) + 1;
    });
    const externalLinks = Object.entries(linkMap).map(([label, clicks]) => ({ label, clicks }));

    // Total deposits
    const totalDeposits = users.filter(u => u.step === 'approved' && u.deposit_value != null)
      .reduce((sum, u) => sum + (u.deposit_value || 0), 0);

    return {
      totalVisits,
      uniqueSessions,
      topSources,
      topMediums,
      topCampaigns,
      deviceBreakdown,
      funnelSteps,
      conversionRate,
      exitIntent: { views, accepts, closes, conversionRate: exitConversionRate },
      exitIntentBySrc,
      externalLinks,
      totalDeposits,
    };
  };

  const handleAnalyze = async () => {
    setLoading(true);
    setAnalysis(null);
    try {
      const metrics = await collectMetrics();
      const { data, error } = await supabase.functions.invoke('analyze-traffic', {
        body: { metrics, period: parseInt(period), product },
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setAnalysis(data.analysis);
    } catch (err: any) {
      console.error('Analysis error:', err);
      toast.error(err.message || 'Erro ao gerar análise');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="border-primary/20 bg-gradient-to-br from-card to-card/80">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Brain className="h-5 w-5 text-primary" />
          Analisador de Tráfego com I.A.
        </CardTitle>
        <div className="flex items-center gap-2">
          <Select value={period} onValueChange={setPeriod}>
            <SelectTrigger className="w-[130px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7">7 dias</SelectItem>
              <SelectItem value="14">14 dias</SelectItem>
              <SelectItem value="30">30 dias</SelectItem>
              <SelectItem value="90">90 dias</SelectItem>
            </SelectContent>
          </Select>
          <Button onClick={handleAnalyze} disabled={loading} className="gap-2">
            {loading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {loading ? 'Analisando...' : 'Analisar com I.A.'}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {loading && (
          <div className="space-y-3">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-4/5" />
          </div>
        )}
        {!loading && !analysis && (
          <p className="text-muted-foreground text-sm text-center py-8">
            Clique em "Analisar com I.A." para gerar uma análise completa do seu tráfego e funil de conversão.
          </p>
        )}
        {!loading && analysis && (
          <div className="prose prose-sm prose-invert max-w-none whitespace-pre-wrap text-sm leading-relaxed">
            {analysis}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
