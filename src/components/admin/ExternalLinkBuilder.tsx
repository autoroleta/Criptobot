import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Copy, Link, Check, Trash2, ExternalLink, Loader2, BarChart3, AlertCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { ProductType } from './AdminLayout';

const getDomain = (_product: ProductType) => 'https://iaroleta.com';

const COMMON_SOURCES = [
  { value: 'telegram', label: 'Telegram' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'facebook', label: 'Facebook' },
  { value: 'tiktok', label: 'TikTok' },
  { value: 'youtube', label: 'YouTube' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'google', label: 'Google' },
  { value: 'email', label: 'Email' },
];

const COMMON_MEDIUMS = [
  { value: 'social', label: 'Social Orgânico' },
  { value: 'social_paid', label: 'Social Pago' },
  { value: 'bot', label: 'Bot/Automação' },
  { value: 'cpc', label: 'CPC' },
  { value: 'referral', label: 'Referência' },
  { value: 'affiliate', label: 'Afiliado' },
];

interface ExternalLink {
  id: string;
  short_code: string;
  destination_url: string;
  label: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_term: string | null;
  utm_content: string | null;
  product: string;
  is_active: boolean;
  created_at: string;
  click_count?: number;
}

interface ExternalLinkBuilderProps {
  product: ProductType;
}

function sanitizeSlug(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // remove accents
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function ExternalLinkBuilder({ product }: ExternalLinkBuilderProps) {
  const [destinationUrl, setDestinationUrl] = useState('');
  const [label, setLabel] = useState('');
  const [slug, setSlug] = useState('');
  const [slugError, setSlugError] = useState('');
  const [checkingSlug, setCheckingSlug] = useState(false);
  const [utmSource, setUtmSource] = useState('');
  const [utmMedium, setUtmMedium] = useState('');
  const [utmCampaign, setUtmCampaign] = useState('');
  const [utmTerm, setUtmTerm] = useState('');
  const [utmContent, setUtmContent] = useState('');
  const [links, setLinks] = useState<ExternalLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const { toast } = useToast();

  // Debounced slug validation
  useEffect(() => {
    if (!slug) { setSlugError(''); return; }
    const timer = setTimeout(async () => {
      setCheckingSlug(true);
      const { data } = await supabase
        .from('external_links')
        .select('id')
        .eq('short_code', slug)
        .limit(1);
      if (data && data.length > 0) {
        setSlugError('Esse slug já está em uso');
      } else {
        setSlugError('');
      }
      setCheckingSlug(false);
    }, 400);
    return () => clearTimeout(timer);
  }, [slug]);

  useEffect(() => {
    fetchLinks();
  }, [product]);

  const fetchLinks = async () => {
    setLoading(true);
    const { data: linksData, error } = await supabase
      .from('external_links')
      .select('*')
      .eq('product', product)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching links:', error);
      setLoading(false);
      return;
    }

    const linkIds = (linksData || []).map(l => l.id);
    if (linkIds.length > 0) {
      const { data: clicks } = await supabase
        .from('external_link_clicks')
        .select('link_id')
        .in('link_id', linkIds);

      const clickCounts: Record<string, number> = {};
      (clicks || []).forEach(c => {
        clickCounts[c.link_id] = (clickCounts[c.link_id] || 0) + 1;
      });

      setLinks((linksData || []).map(l => ({ ...l, click_count: clickCounts[l.id] || 0 })));
    } else {
      setLinks([]);
    }
    setLoading(false);
  };

  const handleSlugChange = (value: string) => {
    setSlug(sanitizeSlug(value));
  };

  const handleCreate = async () => {
    if (!destinationUrl) {
      toast({ title: 'URL de destino é obrigatória', variant: 'destructive' });
      return;
    }
    if (!slug) {
      toast({ title: 'Slug do link é obrigatório', variant: 'destructive' });
      return;
    }
    if (slugError) {
      toast({ title: 'Slug já está em uso, escolha outro', variant: 'destructive' });
      return;
    }

    setCreating(true);

    // Auto-prefix https:// if missing
    let finalUrl = destinationUrl.trim();
    if (!/^https?:\/\//i.test(finalUrl)) {
      finalUrl = 'https://' + finalUrl;
    }

    const { error } = await supabase.from('external_links').insert({
      short_code: slug,
      destination_url: finalUrl,
      label: label || null,
      utm_source: utmSource || null,
      utm_medium: utmMedium || null,
      utm_campaign: utmCampaign || null,
      utm_term: utmTerm || null,
      utm_content: utmContent || null,
      product,
    });

    if (error) {
      toast({ title: 'Erro ao criar link', description: error.message, variant: 'destructive' });
    } else {
      toast({ title: 'Link criado com sucesso!' });
      setDestinationUrl('');
      setLabel('');
      setSlug('');
      setUtmSource('');
      setUtmMedium('');
      setUtmCampaign('');
      setUtmTerm('');
      setUtmContent('');
      fetchLinks();
    }
    setCreating(false);
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from('external_links').delete().eq('id', id);
    if (error) {
      toast({ title: 'Erro ao deletar', variant: 'destructive' });
    } else {
      setLinks(prev => prev.filter(l => l.id !== id));
    }
  };

  const copyLink = async (shortCode: string, id: string) => {
    const url = `${getDomain(product)}/r/${shortCode}`;
    await navigator.clipboard.writeText(url);
    setCopiedId(id);
    toast({ title: 'Link copiado!' });
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Creator Card */}
      <Card className="glass-card border-primary/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-primary">
            <ExternalLink className="h-5 w-5" />
            Gerador de Links Externos
          </CardTitle>
          <CardDescription>
            Crie links rastreados para Telegram, bots, sites e qualquer destino externo
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>URL de Destino *</Label>
              <Input
                placeholder="https://t.me/seubot, https://site.com..."
                value={destinationUrl}
                onChange={(e) => setDestinationUrl(e.target.value)}
                className="bg-input border-border"
              />
            </div>
            <div className="space-y-2">
              <Label>Slug do Link *</Label>
              <Input
                placeholder="campanha-tiktok"
                value={slug}
                onChange={(e) => handleSlugChange(e.target.value)}
                className={`bg-input border-border ${slugError ? 'border-destructive' : ''}`}
              />
              {slug && (
                <p className="text-xs font-mono text-primary/70">
                  {getDomain(product)}/r/{slug}
                </p>
              )}
              {checkingSlug && <p className="text-xs text-muted-foreground">Verificando...</p>}
              {slugError && (
                <p className="text-xs text-destructive flex items-center gap-1">
                  <AlertCircle className="h-3 w-3" /> {slugError}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Label (descrição interna)</Label>
              <Input
                placeholder="Ex: Bot Telegram, Link Bio..."
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className="bg-input border-border"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Origem (utm_source)</Label>
              <Select value={utmSource} onValueChange={setUtmSource}>
                <SelectTrigger className="bg-input border-border">
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  {COMMON_SOURCES.map(s => (
                    <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Mídia (utm_medium)</Label>
              <Select value={utmMedium} onValueChange={setUtmMedium}>
                <SelectTrigger className="bg-input border-border">
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  {COMMON_MEDIUMS.map(m => (
                    <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Campanha</Label>
              <Input
                placeholder="Ex: lancamento_mines"
                value={utmCampaign}
                onChange={(e) => setUtmCampaign(e.target.value)}
                className="bg-input border-border"
              />
            </div>
            <div className="space-y-2">
              <Label>Termo</Label>
              <Input
                placeholder="Opcional"
                value={utmTerm}
                onChange={(e) => setUtmTerm(e.target.value)}
                className="bg-input border-border"
              />
            </div>
            <div className="space-y-2">
              <Label>Conteúdo</Label>
              <Input
                placeholder="Opcional"
                value={utmContent}
                onChange={(e) => setUtmContent(e.target.value)}
                className="bg-input border-border"
              />
            </div>
          </div>

          <Button onClick={handleCreate} disabled={creating} className="w-full">
            {creating ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Link className="h-4 w-4 mr-2" />}
            Criar Link Rastreado
          </Button>
        </CardContent>
      </Card>

      {/* Links List */}
      <Card className="glass-card border-primary/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-primary">
            <BarChart3 className="h-5 w-5" />
            Links Criados ({links.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : links.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">Nenhum link criado ainda</p>
          ) : (
            <div className="space-y-3">
              {links.map(link => (
                <div key={link.id} className="flex flex-col sm:flex-row sm:items-center justify-between bg-background/50 rounded-lg p-4 border border-border gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-medium text-foreground truncate">{link.label || link.short_code}</span>
                      <span className="text-xs bg-primary/20 text-primary px-2 py-0.5 rounded">{link.click_count || 0} cliques</span>
                    </div>
                    <p className="text-xs text-muted-foreground truncate">{link.destination_url}</p>
                    <p className="text-xs text-primary/70 font-mono">{getDomain(product)}/r/{link.short_code}</p>
                    {(link.utm_source || link.utm_campaign) && (
                      <div className="flex gap-1 mt-1 flex-wrap">
                        {link.utm_source && <span className="text-[10px] bg-muted px-1.5 py-0.5 rounded">{link.utm_source}</span>}
                        {link.utm_medium && <span className="text-[10px] bg-muted px-1.5 py-0.5 rounded">{link.utm_medium}</span>}
                        {link.utm_campaign && <span className="text-[10px] bg-muted px-1.5 py-0.5 rounded">{link.utm_campaign}</span>}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2 ml-2">
                    <Button size="icon" variant="ghost" onClick={() => copyLink(link.short_code, link.id)}>
                      {copiedId === link.id ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
                    </Button>
                    <Button size="icon" variant="ghost" className="text-destructive" onClick={() => handleDelete(link.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
