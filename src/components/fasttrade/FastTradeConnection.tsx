// ============================================================================
// FastTradeConnection — área de conexão da carteira FastFlight (cashbet).
// Mesmo fluxo da conexão 1win: o usuário informa e-mail + senha da conta
// FastFlight e conecta a carteira. Tokens vão server-side; aqui só status.
// ============================================================================

import { useState } from "react";
import { Wallet, LogOut, Loader2, ShieldCheck, Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useFastTradeConnection } from "@/hooks/useFastTradeConnection";
import { CashbetConnectError } from "@/lib/fasttrade-cashbet";
import { fmtBRL } from "@/lib/fasttrade-config";
import { FT } from "@/lib/fasttrade-theme";

export function FastTradeConnection() {
  const { toast } = useToast();
  const { conn, loading, busy, connect, disconnect } = useFastTradeConnection();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const onConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      toast({ title: "Informe e-mail e senha", variant: "destructive" });
      return;
    }
    try {
      const r = await connect(email, password);
      setPassword("");
      toast({
        title: "Carteira conectada",
        description: r.balanceCents != null ? `Saldo: ${fmtBRL(r.balanceCents)}` : "Pronto para operar.",
      });
    } catch (err) {
      const msg = err instanceof CashbetConnectError ? err.message : "Não foi possível conectar.";
      toast({ title: "Falha ao conectar", description: msg, variant: "destructive" });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-sm" style={{ color: FT.muted }}>
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> carregando conexão…
      </div>
    );
  }

  // ---- já conectado ----
  if (conn.connected) {
    return (
      <div className="mx-auto max-w-lg">
        <div className="rounded-2xl p-5" style={{ background: FT.panel, border: `1px solid ${FT.border}` }}>
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl"
              style={{ background: "rgba(25,224,142,0.12)", color: FT.up }}>
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold" style={{ color: FT.text }}>Carteira conectada</p>
              <p className="truncate text-xs" style={{ color: FT.muted }}>{conn.ffEmail}</p>
            </div>
          </div>

          <div className="mt-5 rounded-xl p-4" style={{ background: FT.ink, border: `1px solid ${FT.border}` }}>
            <p className="text-[11px] uppercase tracking-wide" style={{ color: FT.muted }}>Saldo da carteira</p>
            <p className="mt-1 font-mono text-2xl font-bold" style={{ color: FT.up }}>
              {conn.balanceCents != null ? fmtBRL(conn.balanceCents) : "—"}
            </p>
          </div>

          <Button variant="outline" className="mt-5 w-full gap-2" disabled={busy}
            onClick={() => disconnect().then(() => toast({ title: "Carteira desconectada" }))}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />}
            Desconectar carteira
          </Button>
        </div>
      </div>
    );
  }

  // ---- formulário de conexão ----
  return (
    <div className="mx-auto max-w-lg">
      <div className="rounded-2xl p-5 sm:p-6" style={{ background: FT.panel, border: `1px solid ${FT.border}` }}>
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl"
            style={{ background: "rgba(124,140,255,0.12)", color: "#7c8cff" }}>
            <Wallet className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-lg font-semibold" style={{ color: FT.text }}>Conectar carteira FastFlight</h2>
            <p className="text-xs" style={{ color: FT.muted }}>Use o e-mail e a senha da sua conta FastFlight.</p>
          </div>
        </div>

        <form onSubmit={onConnect} className="mt-5 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="ft-email" className="text-[11px] font-semibold" style={{ color: FT.muted }}>E-mail</Label>
            <Input id="ft-email" type="email" autoComplete="email" value={email}
              onChange={(e) => setEmail(e.target.value)} placeholder="voce@email.com"
              className="h-11 font-mono" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ft-pass" className="text-[11px] font-semibold" style={{ color: FT.muted }}>Senha</Label>
            <Input id="ft-pass" type="password" autoComplete="current-password" value={password}
              onChange={(e) => setPassword(e.target.value)} placeholder="••••••••"
              className="h-11 font-mono" />
          </div>

          <Button type="submit" disabled={busy} className="h-11 w-full gap-2 font-semibold"
            style={{ background: FT.up, color: "#04140c" }}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
            Conectar carteira
          </Button>
        </form>

        <p className="mt-4 text-center text-[11px]" style={{ color: FT.muted }}>
          Suas credenciais vão direto para a carteira do FastFlight. O CripToBot guarda só a sessão, nunca a senha.
        </p>
      </div>
    </div>
  );
}
