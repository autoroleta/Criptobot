import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const TELEGRAM_TOKEN = Deno.env.get("TELEGRAM_ROLETA_BOT_TOKEN");

    if (!TELEGRAM_TOKEN) {
      return new Response(JSON.stringify({
        success: false,
        error: "TELEGRAM_ROLETA_BOT_TOKEN not configured"
      }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const webhookUrl = `${SUPABASE_URL}/functions/v1/roleta-telegram-bot`;

    console.log("Setting Roleta webhook URL:", webhookUrl);

    const setWebhookResponse = await fetch(
      `https://api.telegram.org/bot${TELEGRAM_TOKEN}/setWebhook`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: webhookUrl,
          allowed_updates: ["message", "callback_query", "my_chat_member"],
        }),
      }
    );

    const setWebhookResult = await setWebhookResponse.json();
    console.log("Set webhook result:", JSON.stringify(setWebhookResult));

    const getWebhookResponse = await fetch(
      `https://api.telegram.org/bot${TELEGRAM_TOKEN}/getWebhookInfo`
    );
    const webhookInfo = await getWebhookResponse.json();

    const getMeResponse = await fetch(
      `https://api.telegram.org/bot${TELEGRAM_TOKEN}/getMe`
    );
    const botInfo = await getMeResponse.json();

    return new Response(JSON.stringify({
      success: setWebhookResult.ok,
      setWebhook: setWebhookResult,
      webhookInfo: webhookInfo.result,
      botInfo: botInfo.result,
      webhookUrl,
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("Error:", errorMessage);
    return new Response(JSON.stringify({
      success: false,
      error: errorMessage
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
