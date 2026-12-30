import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { TrendingUp, Users, Target } from 'lucide-react';

const STEP_ORDER = ['welcome', 'benefits', 'instructions', 'upload', 'approved'];

const STEP_LABELS: Record<string, string> = {
  welcome: 'Bem-vindo',
  benefits: 'Benefícios',
  instructions: 'Instruções',
  upload: 'Upload',
  approved: 'Aprovado',
  rejected: 'Rejeitado',
};

interface FollowUpLog {
  telegram_user_id: string;
  sequence_id: string;
  status: string;
}

interface FollowUpSequence {
  id: string;
  name: string;
  target_step: string;
}

interface UserData {
  id: string;
  first_name: string | null;
  step: string;
}

interface Props {
  users: UserData[];
  logs: FollowUpLog[];
  sequences: FollowUpSequence[];
}

export function FollowUpConversionReport({ users, logs, sequences }: Props) {
  const sentLogs = logs.filter(l => l.status === 'sent');

  // Users who received at least 1 follow-up
  const impactedUserIds = new Set(sentLogs.map(l => l.telegram_user_id));
  const totalImpacted = impactedUserIds.size;

  // Build sequence map
  const seqMap = new Map(sequences.map(s => [s.id, s]));

  // For each impacted user, check if they converted
  const convertedUserIds = new Set<string>();
  const conversionsBySequence = new Map<string, { impacted: Set<string>; converted: Set<string> }>();

  // Initialize sequence stats
  sequences.forEach(seq => {
    conversionsBySequence.set(seq.id, { impacted: new Set(), converted: new Set() });
  });

  const userMap = new Map(users.map(u => [u.id, u]));

  sentLogs.forEach(log => {
    const seq = seqMap.get(log.sequence_id);
    if (!seq) return;

    const stats = conversionsBySequence.get(log.sequence_id);
    if (stats) stats.impacted.add(log.telegram_user_id);

    const user = userMap.get(log.telegram_user_id);
    if (!user) return;

    const targetIdx = STEP_ORDER.indexOf(seq.target_step);
    const currentIdx = STEP_ORDER.indexOf(user.step);

    if (currentIdx > targetIdx) {
      convertedUserIds.add(user.id);
      if (stats) stats.converted.add(user.id);
    }
  });

  const totalConverted = convertedUserIds.size;
  const conversionRate = totalImpacted > 0 ? ((totalConverted / totalImpacted) * 100).toFixed(1) : '0';

  if (totalImpacted === 0) return null;

  return (
    <div className="space-y-4">
      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="glass-card border-primary/30">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <Users className="h-8 w-8 text-cyan-400" />
              <div>
                <p className="text-sm text-muted-foreground">Impactados</p>
                <p className="text-2xl font-bold text-cyan-400">{totalImpacted}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="glass-card border-primary/30">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <Target className="h-8 w-8 text-emerald-400" />
              <div>
                <p className="text-sm text-muted-foreground">Convertidos</p>
                <p className="text-2xl font-bold text-emerald-400">{totalConverted}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="glass-card border-primary/30">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <TrendingUp className="h-8 w-8 text-orange-400" />
              <div>
                <p className="text-sm text-muted-foreground">Taxa de Conversão</p>
                <p className="text-2xl font-bold text-orange-400">{conversionRate}%</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Sequence Breakdown */}
      <Card className="glass-card border-primary/30">
        <CardContent className="pt-6">
          <h3 className="text-sm font-semibold text-muted-foreground mb-4">📊 Conversão por Sequência</h3>
          <Table>
            <TableHeader>
              <TableRow className="border-border">
                <TableHead className="text-muted-foreground">Sequência</TableHead>
                <TableHead className="text-muted-foreground">Etapa Alvo</TableHead>
                <TableHead className="text-muted-foreground">Impactados</TableHead>
                <TableHead className="text-muted-foreground">Convertidos</TableHead>
                <TableHead className="text-muted-foreground">Taxa</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sequences.map(seq => {
                const stats = conversionsBySequence.get(seq.id);
                const imp = stats?.impacted.size || 0;
                const conv = stats?.converted.size || 0;
                const rate = imp > 0 ? ((conv / imp) * 100).toFixed(1) : '0';
                if (imp === 0) return null;
                return (
                  <TableRow key={seq.id} className="border-border">
                    <TableCell className="font-medium">{seq.name}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="bg-muted/30">
                        {STEP_LABELS[seq.target_step] || seq.target_step}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-cyan-400 font-mono">{imp}</TableCell>
                    <TableCell className="text-emerald-400 font-mono">{conv}</TableCell>
                    <TableCell className="font-mono font-bold text-orange-400">{rate}%</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
