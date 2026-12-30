import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { sendResendEmail, passwordCodeEmail } from "../_shared/resendEmail.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Rate limit simples por instância (protege contra brute force do código)
const hits = new Map<string, { n: number; reset: number }>();
function rateLimited(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const cur = hits.get(key);
  if (!cur || cur.reset < now) {
    hits.set(key, { n: 1, reset: now + windowMs });
    return false;
  }
  cur.n += 1;
  return cur.n > max;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const { phone, code, new_password } = body;

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const phoneKey = String(phone || "").replace(/\D/g, "").slice(0, 20);
    if (rateLimited(`reset:${ip}`, 20, 10 * 60_000) || rateLimited(`reset:p:${phoneKey}`, 10, 10 * 60_000)) {
      return new Response(
        JSON.stringify({ error: "Muitas tentativas. Aguarde alguns minutos e tente de novo." }),
        { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Modo 1: PEDIDO de código por e-mail (o código chega por e-mail e vale no fluxo atual)
    if (body.request === true && typeof body.email === "string") {
      const generic = new Response(
        JSON.stringify({ success: true, message: "Se este e-mail estiver cadastrado, você receberá um código em instantes." }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
      const emailKey = body.email.trim().toLowerCase().slice(0, 200);
      if (rateLimited(`reset:e:${emailKey}`, 3, 10 * 60_000)) return generic;
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(emailKey) || emailKey.endsWith("@roleta.app")) return generic;

      const sb = createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
      );
      const { data: lic } = await sb
        .from("roleta_licenses")
        .select("phone")
        .eq("email", emailKey)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (!lic?.phone) return generic;

      const newCode = String(Math.floor(100000 + Math.random() * 900000));
      const expires = new Date(Date.now() + 30 * 60_000).toISOString();
      const { error: insErr } = await sb.from("password_reset_codes").insert({
        phone: lic.phone,
        code: newCode,
        expires_at: expires,
      });
      if (insErr) return generic;

      const mail = passwordCodeEmail(newCode);
      await sendResendEmail({
        db: sb,
        idemKey: `reset:${emailKey}:${newCode}`,
        template: "password_reset_code",
        to: emailKey,
        subject: mail.subject,
        html: mail.html,
      });
      return generic;
    }

    // Modo 2: troca de senha com código (fluxo atual, inalterado)
    if (!phone || !code || !new_password) {
      return new Response(
        JSON.stringify({ error: "Dados incompletos" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }


    if (new_password.length < 6) {
      return new Response(
        JSON.stringify({ error: "A senha deve ter no mínimo 6 caracteres" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Find valid reset code
    const { data: resetCode, error: codeError } = await supabase
      .from("password_reset_codes")
      .select("*")
      .eq("phone", phone)
      .eq("code", code)
      .eq("used", false)
      .gte("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (codeError || !resetCode) {
      return new Response(
        JSON.stringify({ error: "Código inválido ou expirado. Peça um novo código no Telegram." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Mark code as used
    await supabase
      .from("password_reset_codes")
      .update({ used: true })
      .eq("id", resetCode.id);

    // Find auth user by email pattern
    const email = `${phone}@roleta.app`;
    const { data: { users }, error: listError } = await supabase.auth.admin.listUsers();

    if (listError) {
      console.error("Error listing users:", listError);
      return new Response(
        JSON.stringify({ error: "Erro interno. Tente novamente." }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const authUser = users.find((u) => u.email === email);
    if (!authUser) {
      return new Response(
        JSON.stringify({ error: "Conta não encontrada." }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Update password
    const { error: updateError } = await supabase.auth.admin.updateUserById(authUser.id, {
      password: new_password,
    });

    if (updateError) {
      console.error("Error updating password:", updateError);
      return new Response(
        JSON.stringify({ error: "Erro ao atualizar senha. Tente novamente." }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ success: true }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error:", error);
    return new Response(
      JSON.stringify({ error: "Erro interno." }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
