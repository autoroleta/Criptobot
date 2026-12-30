import { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line, Legend } from 'recharts';
import { TrendingUp, Users, MousePointerClick, Globe, Smartphone, Monitor, Tablet, Loader2 } from 'lucide-react';
import { format, subDays, startOfDay } from 'date-fns';
import { ProductType } from './AdminLayout';

interface PageVisit {
  id: string;
  created_at: string;
  page_path: string;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_term: string | null;
  utm_content: string | null;
  referrer: string | null;
  device_type: string | null;
  session_id: string | null;
}

const COLORS = ['#00f5ff', '#8b5cf6', '#10b981', '#f59e0b', '#ec4899', '#6366f1', '#14b8a6'];

const DATE_RANGES = [
  { value: '7', label: 'Últimos 7 dias' },
  { value: '14', label: 'Últimos 14 dias' },
  { value: '30', label: 'Últimos 30 dias' },
  { value: '90', label: 'Últimos 90 dias' },
];

interface UtmAnalyticsProps {
  product: ProductType;
}

export function UtmAnalytics({ product }: UtmAnalyticsProps) {
  const [visits, setVisits] = useState<PageVisit[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState('7');
  
  const tableName = 'page_visits_roleta';

  useEffect(() => {
    fetchVisits();
  }, [dateRange, product]);

  const fetchVisits = async () => {
    setLoading(true);
    const startDate = startOfDay(subDays(new Date(), parseInt(dateRange)));
    
    const { data, error } = await supabase
      .from(tableName)
      .select('*')
      .gte('created_at', startDate.toISOString())
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching visits:', error);
    } else {
      setVisits(data || []);
    }
    setLoading(false);
  };

  const stats = useMemo(() => {
    const uniqueSessions = new Set(visits.map(v => v.session_id)).size;
    const withUtm = visits.filter(v => v.utm_source).length;
    const sources = [...new Set(visits.map(v => v.utm_source).filter(Boolean))].length;
    
    return {
      totalVisits: visits.length,
      uniqueSessions,
      withUtm,
      sources,
    };
  }, [visits]);

  const sourceData = useMemo(() => {
    const counts: Record<string, number> = {};
    visits.forEach(v => {
      const source = v.utm_source || 'Direto/Orgânico';
      counts[source] = (counts[source] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8);
  }, [visits]);

  const mediumData = useMemo(() => {
    const counts: Record<string, number> = {};
    visits.forEach(v => {
      const medium = v.utm_medium || 'Não definido';
      counts[medium] = (counts[medium] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8);
  }, [visits]);

  const campaignData = useMemo(() => {
    const counts: Record<string, number> = {};
    visits.filter(v => v.utm_campaign).forEach(v => {
      counts[v.utm_campaign!] = (counts[v.utm_campaign!] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10);
  }, [visits]);

  const deviceData = useMemo(() => {
    const counts: Record<string, number> = {};
    visits.forEach(v => {
      const device = v.device_type || 'Desconhecido';
      counts[device] = (counts[device] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [visits]);

  const dailyData = useMemo(() => {
    const days: Record<string, { total: number; withUtm: number }> = {};
    
    for (let i = parseInt(dateRange) - 1; i >= 0; i--) {
      const date = format(subDays(new Date(), i), 'dd/MM');
      days[date] = { total: 0, withUtm: 0 };
    }

    visits.forEach(v => {
      const date = format(new Date(v.created_at), 'dd/MM');
      if (days[date]) {
        days[date].total += 1;
        if (v.utm_source) days[date].withUtm += 1;
      }
    });

    return Object.entries(days).map(([date, data]) => ({
      date,
      total: data.total,
      withUtm: data.withUtm,
    }));
  }, [visits, dateRange]);

  const pageData = useMemo(() => {
    const counts: Record<string, number> = {};
    visits.forEach(v => {
      counts[v.page_path] = (counts[v.page_path] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10);
  }, [visits]);

  const DeviceIcon = ({ type }: { type: string }) => {
    switch (type) {
      case 'mobile': return <Smartphone className="h-4 w-4" />;
      case 'tablet': return <Tablet className="h-4 w-4" />;
      default: return <Monitor className="h-4 w-4" />;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Date Range Selector */}
      <div className="flex justify-between items-center">
        <h2 className="text-xl font-semibold text-primary">Analytics de Tráfego</h2>
        <Select value={dateRange} onValueChange={setDateRange}>
          <SelectTrigger className="w-48 bg-input border-border">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DATE_RANGES.map((range) => (
              <SelectItem key={range.value} value={range.value}>
                {range.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="glass-card border-primary/30">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total de Visitas</p>
                <p className="text-2xl font-bold text-primary">{stats.totalVisits}</p>
              </div>
              <MousePointerClick className="h-8 w-8 text-primary/50" />
            </div>
          </CardContent>
        </Card>

        <Card className="glass-card border-primary/30">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Sessões Únicas</p>
                <p className="text-2xl font-bold text-primary">{stats.uniqueSessions}</p>
              </div>
              <Users className="h-8 w-8 text-primary/50" />
            </div>
          </CardContent>
        </Card>

        <Card className="glass-card border-primary/30">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Com UTM</p>
                <p className="text-2xl font-bold text-primary">{stats.withUtm}</p>
              </div>
              <TrendingUp className="h-8 w-8 text-primary/50" />
            </div>
          </CardContent>
        </Card>

        <Card className="glass-card border-primary/30">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Fontes Ativas</p>
                <p className="text-2xl font-bold text-primary">{stats.sources}</p>
              </div>
              <Globe className="h-8 w-8 text-primary/50" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Daily Traffic Chart */}
      <Card className="glass-card border-primary/30">
        <CardHeader>
          <CardTitle className="text-primary">Tráfego Diário</CardTitle>
          <CardDescription>Visitas totais vs visitas com UTM</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={dailyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#333" />
              <XAxis dataKey="date" stroke="#888" fontSize={12} />
              <YAxis stroke="#888" fontSize={12} />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: '#1a1a2e', 
                  border: '1px solid #00f5ff',
                  borderRadius: '8px' 
                }} 
              />
              <Legend />
              <Line 
                type="monotone" 
                dataKey="total" 
                stroke="#00f5ff" 
                strokeWidth={2}
                name="Total"
                dot={{ fill: '#00f5ff' }}
              />
              <Line 
                type="monotone" 
                dataKey="withUtm" 
                stroke="#8b5cf6" 
                strokeWidth={2}
                name="Com UTM"
                dot={{ fill: '#8b5cf6' }}
              />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Tabs defaultValue="sources" className="space-y-4">
        <TabsList className="bg-muted/50">
          <TabsTrigger value="sources">Origens</TabsTrigger>
          <TabsTrigger value="mediums">Mídias</TabsTrigger>
          <TabsTrigger value="campaigns">Campanhas</TabsTrigger>
          <TabsTrigger value="pages">Páginas</TabsTrigger>
          <TabsTrigger value="devices">Dispositivos</TabsTrigger>
        </TabsList>

        <TabsContent value="sources">
          <Card className="glass-card border-primary/30">
            <CardHeader>
              <CardTitle className="text-primary">Origens de Tráfego (utm_source)</CardTitle>
              <CardDescription>De onde vêm seus visitantes</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={sourceData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                  <XAxis type="number" stroke="#888" />
                  <YAxis dataKey="name" type="category" stroke="#888" width={120} fontSize={12} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: '#1a1a2e', 
                      border: '1px solid #00f5ff',
                      borderRadius: '8px' 
                    }} 
                  />
                  <Bar dataKey="value" fill="#00f5ff" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="mediums">
          <Card className="glass-card border-primary/30">
            <CardHeader>
              <CardTitle className="text-primary">Mídias (utm_medium)</CardTitle>
              <CardDescription>Tipos de mídia que trazem tráfego</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={mediumData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                    outerRadius={100}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {mediumData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: '#1a1a2e', 
                      border: '1px solid #00f5ff',
                      borderRadius: '8px' 
                    }} 
                  />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="campaigns">
          <Card className="glass-card border-primary/30">
            <CardHeader>
              <CardTitle className="text-primary">Campanhas (utm_campaign)</CardTitle>
              <CardDescription>Performance das suas campanhas</CardDescription>
            </CardHeader>
            <CardContent>
              {campaignData.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={campaignData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                    <XAxis dataKey="name" stroke="#888" fontSize={10} angle={-45} textAnchor="end" height={80} />
                    <YAxis stroke="#888" />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: '#1a1a2e', 
                        border: '1px solid #00f5ff',
                        borderRadius: '8px' 
                      }} 
                    />
                    <Bar dataKey="value" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-[300px] text-muted-foreground">
                  Nenhuma campanha encontrada no período
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="pages">
          <Card className="glass-card border-primary/30">
            <CardHeader>
              <CardTitle className="text-primary">Páginas Mais Visitadas</CardTitle>
              <CardDescription>Quais páginas recebem mais tráfego</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={pageData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                  <XAxis type="number" stroke="#888" />
                  <YAxis dataKey="name" type="category" stroke="#888" width={150} fontSize={12} />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: '#1a1a2e', 
                      border: '1px solid #00f5ff',
                      borderRadius: '8px' 
                    }} 
                  />
                  <Bar dataKey="value" fill="#10b981" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="devices">
          <Card className="glass-card border-primary/30">
            <CardHeader>
              <CardTitle className="text-primary">Dispositivos</CardTitle>
              <CardDescription>Tipos de dispositivos dos visitantes</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {deviceData.map((device) => (
                  <Card key={device.name} className="bg-background/50 border-border">
                    <CardContent className="pt-6">
                      <div className="flex items-center gap-3">
                        <div className="p-3 rounded-full bg-primary/10">
                          <DeviceIcon type={device.name} />
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground capitalize">{device.name}</p>
                          <p className="text-xl font-bold text-foreground">{device.value}</p>
                          <p className="text-xs text-muted-foreground">
                            {((device.value / stats.totalVisits) * 100).toFixed(1)}%
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
