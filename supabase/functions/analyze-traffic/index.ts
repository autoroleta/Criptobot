import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { metrics, period, product } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const prompt = `Você é um analista de marketing digital especialista em tráfego pago e funis de conversão.
Analise os dados abaixo do produto "${product}" nos últimos ${period} dias e retorne uma análise completa em português (BR).

## DADOS DO TRÁFEGO

### Visitas Gerais
- Total de visitas: ${metrics.totalVisits}
- Sessões únicas: ${metrics.uniqueSessions}

### Top Fontes de Tráfego (utm_source)
${metrics.topSources?.map((s: any) => `- ${s.source}: ${s.count} visitas`).join("\n") || "Sem dados"}

### Top Mídias (utm_medium)
${metrics.topMediums?.map((m: any) => `- ${m.medium}: ${m.count} visitas`).join("\n") || "Sem dados"}

### Top Campanhas (utm_campaign)
${metrics.topCampaigns?.map((c: any) => `- ${c.campaign}: ${c.count} visitas`).join("\n") || "Sem dados"}

### Visitas por Dispositivo
${metrics.deviceBreakdown?.map((d: any) => `- ${d.device}: ${d.count} visitas`).join("\n") || "Sem dados"}

### Funil do Telegram
${metrics.funnelSteps?.map((f: any) => `- ${f.step}: ${f.count} usuários`).join("\n") || "Sem dados"}
- Taxa de conversão geral (welcome → approved): ${metrics.conversionRate || "N/A"}%

### Exit Intent
- Views: ${metrics.exitIntent?.views || 0}
- Aceites: ${metrics.exitIntent?.accepts || 0}
- Fechamentos: ${metrics.exitIntent?.closes || 0}
- Taxa de conversão: ${metrics.exitIntent?.conversionRate || "N/A"}%

### Exit Intent por Origem
${metrics.exitIntentBySrc?.map((e: any) => `- ${e.source}: ${e.views} views, ${e.accepts} aceites`).join("\n") || "Sem dados"}

### Links Externos (cliques)
${metrics.externalLinks?.map((l: any) => `- ${l.label}: ${l.clicks} cliques`).join("\n") || "Sem dados"}

### Depósitos Aprovados
- Total: R$ ${metrics.totalDeposits?.toLocaleString("pt-BR", { minimumFractionDigits: 2 }) || "0,00"}

---

## FORMATO DA RESPOSTA

Retorne a análise usando exatamente estas seções com emojis:

### 📊 Score de Saúde do Tráfego: [X]/100

### 📋 Resumo Geral
[2-3 frases sobre a performance geral]

### 🏆 Melhor Campanha/Fonte
[Qual está performando melhor e por quê]

### 🚧 Gargalos no Funil
[Onde os usuários estão travando, com números]

### 💡 O que Mudar/Melhorar
[3-5 ações específicas e acionáveis]

### 🎯 Onde Concentrar Energia
[Onde investir mais tráfego e por quê]

### ⚠️ Alertas
[Qualquer problema urgente ou anomalia detectada]

Seja direto, use números e porcentagens. Não enrole.`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: "Você é um analista de marketing digital sênior. Responda sempre em português do Brasil." },
          { role: "user", content: prompt },
        ],
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit excedido. Tente novamente em alguns segundos." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "Créditos insuficientes. Adicione créditos ao workspace." }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await response.text();
      console.error("AI gateway error:", response.status, t);
      return new Response(JSON.stringify({ error: "Erro ao processar análise" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await response.json();
    const analysis = data.choices?.[0]?.message?.content || "Não foi possível gerar a análise.";

    return new Response(JSON.stringify({ analysis }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("analyze-traffic error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Erro desconhecido" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
