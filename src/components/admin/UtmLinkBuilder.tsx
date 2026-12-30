import { useState, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Copy, Link, Check } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { ProductType } from './AdminLayout';

const COMMON_SOURCES = [
  { value: 'google', label: 'Google' },
  { value: 'facebook', label: 'Facebook' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'tiktok', label: 'TikTok' },
  { value: 'twitter', label: 'Twitter/X' },
  { value: 'youtube', label: 'YouTube' },
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'telegram', label: 'Telegram' },
  { value: 'email', label: 'Email' },
];

const COMMON_MEDIUMS = [
  { value: 'cpc', label: 'CPC (Custo por Clique)' },
  { value: 'cpm', label: 'CPM (Custo por Mil)' },
  { value: 'social', label: 'Social Orgânico' },
  { value: 'social_paid', label: 'Social Pago' },
  { value: 'email', label: 'Email' },
  { value: 'affiliate', label: 'Afiliado' },
  { value: 'referral', label: 'Referência' },
  { value: 'organic', label: 'Orgânico' },
  { value: 'display', label: 'Display' },
  { value: 'video', label: 'Vídeo' },
];

interface UtmLinkBuilderProps {
  product: ProductType;
}

export function UtmLinkBuilder({ product }: UtmLinkBuilderProps) {
  const defaultUrl = 'https://iaroleta.com/oferta';
    
  const [baseUrl, setBaseUrl] = useState(defaultUrl);
  const [utmSource, setUtmSource] = useState('');
  const [utmMedium, setUtmMedium] = useState('');
  const [utmCampaign, setUtmCampaign] = useState('');
  const [utmTerm, setUtmTerm] = useState('');
  const [utmContent, setUtmContent] = useState('');
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const generatedUrl = useMemo(() => {
    if (!baseUrl) return '';

    try {
      const url = new URL(baseUrl.startsWith('http') ? baseUrl : `https://${baseUrl}`);
      
      if (utmSource) url.searchParams.set('utm_source', utmSource);
      if (utmMedium) url.searchParams.set('utm_medium', utmMedium);
      if (utmCampaign) url.searchParams.set('utm_campaign', utmCampaign);
      if (utmTerm) url.searchParams.set('utm_term', utmTerm);
      if (utmContent) url.searchParams.set('utm_content', utmContent);

      return url.toString();
    } catch {
      return '';
    }
  }, [baseUrl, utmSource, utmMedium, utmCampaign, utmTerm, utmContent]);

  const copyToClipboard = async () => {
    if (!generatedUrl) return;
    
    try {
      await navigator.clipboard.writeText(generatedUrl);
      setCopied(true);
      toast({
        title: 'Link copiado!',
        description: 'O link UTM foi copiado para a área de transferência.',
      });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({
        title: 'Erro ao copiar',
        description: 'Não foi possível copiar o link.',
        variant: 'destructive',
      });
    }
  };

  const clearForm = () => {
    setBaseUrl('');
    setUtmSource('');
    setUtmMedium('');
    setUtmCampaign('');
    setUtmTerm('');
    setUtmContent('');
  };

  return (
    <Card className="glass-card border-primary/30">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-primary">
          <Link className="h-5 w-5" />
          Gerador de Links UTM
        </CardTitle>
        <CardDescription>
          Crie links rastreáveis para campanhas. A URL inicial pertence à oferta legada e permanece disponível por compatibilidade.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="baseUrl">URL Base *</Label>
          <Input
            id="baseUrl"
            placeholder="https://seusite.com/oferta"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            className="bg-input border-border"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="utmSource">Origem (utm_source) *</Label>
            <Select value={utmSource} onValueChange={setUtmSource}>
              <SelectTrigger className="bg-input border-border">
                <SelectValue placeholder="Selecione ou digite" />
              </SelectTrigger>
              <SelectContent>
                {COMMON_SOURCES.map((source) => (
                  <SelectItem key={source.value} value={source.value}>
                    {source.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              placeholder="Ou digite personalizado..."
              value={utmSource}
              onChange={(e) => setUtmSource(e.target.value)}
              className="bg-input border-border mt-1"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="utmMedium">Mídia (utm_medium) *</Label>
            <Select value={utmMedium} onValueChange={setUtmMedium}>
              <SelectTrigger className="bg-input border-border">
                <SelectValue placeholder="Selecione ou digite" />
              </SelectTrigger>
              <SelectContent>
                {COMMON_MEDIUMS.map((medium) => (
                  <SelectItem key={medium.value} value={medium.value}>
                    {medium.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Input
              placeholder="Ou digite personalizado..."
              value={utmMedium}
              onChange={(e) => setUtmMedium(e.target.value)}
              className="bg-input border-border mt-1"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="utmCampaign">Campanha (utm_campaign) *</Label>
          <Input
            id="utmCampaign"
            placeholder="Ex: black_friday_2024, lancamento_produto"
            value={utmCampaign}
            onChange={(e) => setUtmCampaign(e.target.value)}
            className="bg-input border-border"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="utmTerm">Termo (utm_term)</Label>
            <Input
              id="utmTerm"
              placeholder="Palavras-chave (opcional)"
              value={utmTerm}
              onChange={(e) => setUtmTerm(e.target.value)}
              className="bg-input border-border"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="utmContent">Conteúdo (utm_content)</Label>
            <Input
              id="utmContent"
              placeholder="Identificar variações (opcional)"
              value={utmContent}
              onChange={(e) => setUtmContent(e.target.value)}
              className="bg-input border-border"
            />
          </div>
        </div>

        {generatedUrl && (
          <div className="mt-6 p-4 bg-primary/10 rounded-lg border border-primary/30">
            <Label className="text-sm text-muted-foreground mb-2 block">Link Gerado:</Label>
            <div className="flex items-center gap-2">
              <code className="flex-1 text-sm text-primary break-all bg-background/50 p-2 rounded">
                {generatedUrl}
              </code>
              <Button
                onClick={copyToClipboard}
                variant="outline"
                size="icon"
                className="shrink-0 border-primary/30 hover:bg-primary/20"
              >
                {copied ? (
                  <Check className="h-4 w-4 text-green-500" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>
        )}

        <div className="flex gap-2 pt-4">
          <Button
            onClick={copyToClipboard}
            disabled={!generatedUrl}
            className="flex-1 bg-primary text-primary-foreground hover:bg-primary/90"
          >
            <Copy className="h-4 w-4 mr-2" />
            Copiar Link
          </Button>
          <Button
            onClick={clearForm}
            variant="outline"
            className="border-border hover:bg-muted"
          >
            Limpar
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
