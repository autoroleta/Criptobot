import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { image } = await req.json();

    if (!image) {
      return new Response(
        JSON.stringify({ 
          approved: false, 
          reason: "Nenhuma imagem foi enviada",
          is_cashbet: false,
          deposit_value: null
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      console.error("LOVABLE_API_KEY is not configured");
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    console.log("Sending image to AI for verification...");

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `Analise esta imagem da plataforma Cashbet.

Verifique:
1. Se aparece o logo ou nome "Cashbet" ou "cashbet.bet" (apenas Cashbet, NÃO aceite outras plataformas)
2. Se a imagem mostra QUALQUER uma das opções abaixo:
   - Saldo disponível >= R$ 50
   - Histórico de transações com depósito >= R$ 50
   - Comprovante de depósito >= R$ 50

IMPORTANTE: 
- Aceite prints de SALDO, não precisa ser comprovante de depósito
- Aceite prints do HISTÓRICO DE TRANSAÇÕES
- Aceite COMPROVANTES DE DEPÓSITO (PIX, transferência)
- O valor mínimo é R$ 50
- Procure por valores em reais (R$) ou números que indiquem saldo/depósito

Responda APENAS com um JSON válido neste formato exato (sem markdown, sem code blocks):
{"is_cashbet": true ou false, "deposit_value": número ou null, "approved": true ou false, "reason": "motivo da decisão"}

Onde:
- is_cashbet: true se a imagem é da plataforma Cashbet
- deposit_value: o valor em reais identificado (saldo ou depósito) ou null se não identificou
- approved: true SOMENTE se is_cashbet=true E deposit_value >= 50
- reason: explicação breve da decisão em português`
              },
              {
                type: "image_url",
                image_url: {
                  url: image
                }
              }
            ]
          }
        ],
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ 
            approved: false, 
            reason: "Sistema temporariamente sobrecarregado. Tente novamente em alguns minutos.",
            is_cashbet: false,
            deposit_value: null
          }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ 
            approved: false, 
            reason: "Serviço temporariamente indisponível. Tente novamente mais tarde.",
            is_cashbet: false,
            deposit_value: null
          }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const aiResponse = await response.json();
    console.log("AI response received:", JSON.stringify(aiResponse));

    const content = aiResponse.choices?.[0]?.message?.content;
    
    if (!content) {
      console.error("No content in AI response");
      return new Response(
        JSON.stringify({ 
          approved: false, 
          reason: "Não foi possível analisar a imagem. Tente novamente.",
          is_cashbet: false,
          deposit_value: null
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    console.log("AI content:", content);

    // Parse the JSON response from AI
    let result;
    try {
      // Remove potential markdown code blocks
      const cleanContent = content.replace(/```json\n?|\n?```/g, '').trim();
      result = JSON.parse(cleanContent);
    } catch (parseError) {
      console.error("Failed to parse AI response:", parseError, "Content:", content);
      
      // Try to extract info from text response
      const isCashbet = content.toLowerCase().includes("cashbet");
      const valueMatch = content.match(/R?\$?\s*(\d+(?:[.,]\d{2})?)/);
      const depositValue = valueMatch ? parseFloat(valueMatch[1].replace(",", ".")) : null;
      
      result = {
        is_cashbet: isCashbet,
        deposit_value: depositValue,
        approved: isCashbet && depositValue !== null && depositValue >= 50,
        reason: isCashbet && depositValue !== null && depositValue >= 50 
          ? "Depósito verificado com sucesso" 
          : "Não foi possível confirmar todos os requisitos"
      };
    }

    console.log("Verification result:", JSON.stringify(result));

    return new Response(
      JSON.stringify({
        is_cashbet: Boolean(result.is_cashbet),
        deposit_value: result.deposit_value,
        approved: Boolean(result.approved),
        reason: result.reason || (result.approved ? "Depósito aprovado!" : "Requisitos não atendidos")
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("Verification error:", error);
    return new Response(
      JSON.stringify({ 
        approved: false, 
        reason: "Erro ao processar a imagem. Tente novamente.",
        is_cashbet: false,
        deposit_value: null
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
