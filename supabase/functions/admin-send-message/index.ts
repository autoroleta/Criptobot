import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

type ProductType = 'roleta';

interface SendMessageRequest {
  telegram_ids: number[];
  message: string;
  is_broadcast: boolean;
  telegram_user_id?: string; // For individual messages
  product?: ProductType;
}

const BOT_TOKEN_ENV = 'TELEGRAM_ROLETA_BOT_TOKEN';
const MESSAGES_TABLE = 'bot_messages_roleta';

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Validate authorization
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Initialize Supabase client with user's auth
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    // Verify user is authenticated and is admin
    const token = authHeader.replace('Bearer ', '');
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(token);
    
    if (claimsError || !claimsData?.claims) {
      console.error('Claims error:', claimsError);
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const userId = claimsData.claims.sub;

    // Check if user is admin using the has_role function
    const { data: isAdmin, error: roleError } = await supabase.rpc('has_role', {
      _user_id: userId,
      _role: 'admin'
    });

    if (roleError || !isAdmin) {
      console.error('Role check error:', roleError);
      return new Response(
        JSON.stringify({ error: 'Forbidden: Admin access required' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Parse request body
    const { telegram_ids, message, is_broadcast, telegram_user_id, product } = await req.json() as SendMessageRequest;

    if (product && product !== 'roleta') {
      return new Response(JSON.stringify({ error: 'Unsupported product' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (!telegram_ids || !Array.isArray(telegram_ids) || telegram_ids.length === 0) {
      return new Response(
        JSON.stringify({ error: 'telegram_ids is required and must be a non-empty array' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!message || typeof message !== 'string') {
      return new Response(
        JSON.stringify({ error: 'message is required and must be a string' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get Telegram bot token for the correct product bot
    const botToken = Deno.env.get(BOT_TOKEN_ENV);
    if (!botToken) {
      console.error(`${BOT_TOKEN_ENV} not configured`);
      return new Response(
        JSON.stringify({ error: 'Telegram bot not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Send messages to all telegram IDs
    const results: { success: number; failed: number; errors: string[] } = {
      success: 0,
      failed: 0,
      errors: [],
    };

    for (const telegramId of telegram_ids) {
      try {
        const response = await fetch(
          `https://api.telegram.org/bot${botToken}/sendMessage`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chat_id: telegramId,
              text: message,
              parse_mode: 'HTML',
            }),
          }
        );

        const result = await response.json();

        if (result.ok) {
          results.success++;
          console.log(`Message sent to ${telegramId}`);
        } else {
          results.failed++;
          results.errors.push(`${telegramId}: ${result.description}`);
          console.error(`Failed to send to ${telegramId}:`, result.description);
        }
      } catch (err) {
        results.failed++;
        const errorMessage = err instanceof Error ? err.message : 'Unknown error';
        results.errors.push(`${telegramId}: ${errorMessage}`);
        console.error(`Error sending to ${telegramId}:`, err);
      }
    }

    // Registra a mensagem na tabela exclusiva da Roleta usando a service role.
    const supabaseServiceRole = createClient(
      supabaseUrl,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    // Insert message log in the product's table
    const { error: logError } = await supabaseServiceRole
      .from(MESSAGES_TABLE)
      .insert({
        telegram_user_id: is_broadcast ? null : telegram_user_id,
        message_text: message,
        is_broadcast,
        sent_by: userId,
      });

    if (logError) {
      console.error('Error logging message:', logError);
    }

    return new Response(
      JSON.stringify({
        success: true,
        results,
        message: `Sent ${results.success}/${telegram_ids.length} messages`,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error('Error in admin-send-message:', err);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
