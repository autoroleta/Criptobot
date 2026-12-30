import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { normalizePhone, phoneVariants } from "../_shared/phone.ts";

const TELEGRAM_TOKEN = Deno.env.get("TELEGRAM_ROLETA_BOT_TOKEN");
const TELEGRAM_API = `https://api.telegram.org/bot${TELEGRAM_TOKEN}`;

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const PLANS: Record<string, { price: number; label: string; desc: string }> = {
  mensal: { price: 97, label: "Mensal", desc: "R$ 97/mês" },
  anual: { price: 147, label: "Anual", desc: "R$ 147/ano" },
  vitalicio: { price: 297, label: "Vitalício", desc: "R$ 297 (pagamento único)" },
};

const OFFER_URL = "https://iaroleta.com/roleta/oferta";

async function getCheckoutUrl(planKey: string): Promise<string> {
  const { data } = await supabase
    .from("cakto_products")
    .select("checkout_url")
    .eq("product", "roleta")
    .eq("plan", planKey)
    .eq("is_active", true)
    .maybeSingle();
  return (data?.checkout_url as string) || OFFER_URL;
}


// ===== Messages =====
const MESSAGES = {
  welcome: `🎡 *Bem-vindo ao IA ROLETA!*

A inteligência artificial que analisa quase *100 mil rodadas* e te mostra exatamente onde entrar na próxima jogada.

🌐 *Acesse o sistema agora:* https://iaroleta.com

Você tem direito a *3 análises grátis* para testar na prática. 👇`,

  benefits: `🚀 *O que você recebe no IA ROLETA:*

🎯 Sinais para meia mesa, dúzia/coluna seca, dúzia/coluna dupla e números exatos + vizinhos
🎰 Funciona nas principais mesas ao vivo
♟️ Você escolhe a quantidade de fichas (2, 4, 6, 10, 14, 18, 22, 26 ou 30)
🧠 Scanner de padrões com leitura do dealer em tempo real
📲 Sistema 100% online, no celular ou computador
🔓 *Acesso liberado na hora após o pagamento*

Sem mensalidade escondida, sem enrolação.

👇 Veja os planos:`,

  choose_plan: `💎 *Escolha seu plano de acesso:*

🔹 *Mensal* — R$ 97
Acesso completo por 30 dias.

🔸 *Anual* — R$ 147
12 meses de acesso completo (o mais econômico por mês).

👑 *Vitalício* — R$ 297 (pagamento único) ⭐ MAIS ESCOLHIDO
Pague uma vez e use para sempre, sem renovação.

✅ Pagamento seguro (PIX ou cartão) e *liberação automática e instantânea*.

👇 Clique no plano desejado:`,

  after_checkout: (plan: string) => `💳 *Plano ${plan}*

Toque no botão abaixo para finalizar em uma tela segura (PIX ou cartão).

⚠️ *Importante:* use o *mesmo telefone com DDD* no pagamento e depois no cadastro do sistema — é assim que sua licença é liberada automaticamente.

Assim que o pagamento cair, seu acesso é liberado na hora. 👇`,

  waiting: `⏳ *Pagamento em processamento*

Assim que a confirmação chegar, seu acesso é liberado automaticamente.

Se já pagou e ainda não liberou, aguarde alguns minutos e entre no sistema com o *mesmo telefone* usado no pagamento.`,

  already_approved: `✅ *Seu acesso está liberado!*

Entre no sistema, escolha a mesa, o tipo de análise e a quantidade de fichas, e clique em JOGAR.

👇`,


  // Reset password messages
  reset_phone: `🔑 *Recuperação de senha*

Digite o número do telefone que você cadastrou (só os números, ex: 11999999999):`,

  reset_no_account: `❌ Nenhuma conta encontrada com esse telefone.

Verifique se digitou corretamente e tente de novo.`,

  reset_code_sent: (code: string) => `🔐 Seu código de verificação é:

*${code}*

Digite esse código aqui para confirmar que é você.

⏰ O código expira em 15 minutos.`,

  reset_wrong_code: `❌ Código errado. Tente digitar novamente.`,

  reset_success: (phone: string, _code: string) => `✅ *Código confirmado!*

Clique no link abaixo para criar sua nova senha:

👇`,
};

// ===== Keyboards =====
const KEYBOARDS = {
  welcome: (telegramId?: number) => ({
    inline_keyboard: [
      [{ text: "🌐 ACESSAR O SISTEMA", url: telegramId ? `https://iaroleta.com?tid=${telegramId}` : "https://iaroleta.com" }],
      [{ text: "💬 SEGUIR COM ATENDIMENTO", callback_data: "start" }],
    ],
  }),
  benefits: {
    inline_keyboard: [
      [{ text: "💎 VER PLANOS", callback_data: "choose_plan" }],
      [{ text: "🏠 VOLTAR AO INÍCIO", callback_data: "welcome" }],
    ],
  },
  choose_plan: {
    inline_keyboard: [
      [{ text: "📅 MENSAL — R$ 97", callback_data: "plan_mensal" }],
      [{ text: "📆 ANUAL — R$ 147", callback_data: "plan_anual" }],
      [{ text: "👑 VITALÍCIO — R$ 297 ⭐", callback_data: "plan_vitalicio" }],
      [{ text: "🏠 VOLTAR", callback_data: "welcome" }],
    ],
  },
  checkout: (url: string) => ({
    inline_keyboard: [
      [{ text: "💳 PAGAR E LIBERAR ACESSO", url }],
      [{ text: "💎 VER OUTROS PLANOS", callback_data: "choose_plan" }],
      [{ text: "🏠 VOLTAR", callback_data: "welcome" }],
    ],
  }),

  proof: {
    inline_keyboard: [
      [{ text: "🏠 VOLTAR AO INÍCIO", callback_data: "welcome" }],
    ],
  },
  waiting: {
    inline_keyboard: [
      [{ text: "🏠 VOLTAR AO INÍCIO", callback_data: "welcome" }],
    ],
  },
  approved: (telegramId: number) => ({
    inline_keyboard: [
      [{ text: "🎡 ACESSAR IA ROLETA", url: `https://iaroleta.com?tid=${telegramId}` }],
      [{ text: "🏠 VOLTAR AO INÍCIO", callback_data: "welcome" }],
    ],
  }),
  reset_success: (phone: string, code: string) => ({
    inline_keyboard: [
      [{ text: "🔑 CRIAR NOVA SENHA", url: `https://iaroleta.com?reset=${code}&phone=${phone}` }],
      [{ text: "🏠 VOLTAR AO INÍCIO", callback_data: "welcome" }],
    ],
  }),
};

// ===== Telegram helpers =====
async function sendMessage(chatId: number, text: string, keyboard?: object) {
  const body: Record<string, unknown> = {
    chat_id: chatId,
    text,
    parse_mode: "Markdown",
  };
  if (keyboard) body.reply_markup = keyboard;

  const response = await fetch(`${TELEGRAM_API}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    console.error("Error sending message:", await response.text());
  }
  return response;
}

async function sendPhoto(chatId: number, photoUrl: string, caption?: string, keyboard?: object) {
  const body: Record<string, unknown> = {
    chat_id: chatId,
    photo: photoUrl,
    parse_mode: "Markdown",
  };
  if (caption) body.caption = caption;
  if (keyboard) body.reply_markup = keyboard;

  const response = await fetch(`${TELEGRAM_API}/sendPhoto`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    console.error("Error sending photo:", await response.text());
  }
  return response;
}

async function answerCallbackQuery(callbackQueryId: string) {
  await fetch(`${TELEGRAM_API}/answerCallbackQuery`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ callback_query_id: callbackQueryId }),
  });
}

// ===== DB helpers =====
async function getOrCreateUser(telegramId: number, username?: string, firstName?: string, chatId?: number) {
  const { data: existingUser } = await supabase
    .from("telegram_users_roleta")
    .select("*")
    .eq("telegram_id", telegramId)
    .maybeSingle();

  if (existingUser) {
    // Update chat_id if we have it and it's missing
    if (chatId && !existingUser.chat_id) {
      await supabase.from("telegram_users_roleta").update({ chat_id: chatId }).eq("telegram_id", telegramId);
    }
    return existingUser;
  }

  const { data: newUser, error } = await supabase
    .from("telegram_users_roleta")
    .insert({ telegram_id: telegramId, username, first_name: firstName, step: "welcome", chat_id: chatId })
    .select()
    .single();

  if (error) {
    console.error("Error creating user:", error);
    return null;
  }
  return newUser;
}

async function updateUserStep(telegramId: number, step: string) {
  await supabase
    .from("telegram_users_roleta")
    .update({ step })
    .eq("telegram_id", telegramId);
}

// ===== Step processor =====
async function processStep(chatId: number, step: string, telegramId?: number) {
  switch (step) {
    case "welcome":
      await sendMessage(chatId, MESSAGES.welcome, KEYBOARDS.welcome(telegramId));
      break;
    case "benefits":
      await sendMessage(chatId, MESSAGES.benefits, KEYBOARDS.benefits);
      break;
    case "choose_plan":
      await sendMessage(chatId, MESSAGES.choose_plan, KEYBOARDS.choose_plan);
      break;
    case "ask_phone":
    case "ask_phone_after_proof":
    case "proof":
      await sendMessage(chatId, MESSAGES.choose_plan, KEYBOARDS.choose_plan);
      break;

    case "waiting":
      await sendMessage(chatId, MESSAGES.waiting, KEYBOARDS.waiting);
      break;
    case "approved":
      await sendMessage(chatId, MESSAGES.already_approved, telegramId ? KEYBOARDS.approved(telegramId) : undefined);
      break;
    case "reset_phone":
      await sendMessage(chatId, MESSAGES.reset_phone);
      break;
    default:
      // For payment steps (payment_mensal, payment_vitalicio) just show welcome
      if (step.startsWith("payment_")) {
        await sendPaymentStep(chatId, step);
      } else {
        await sendMessage(chatId, MESSAGES.welcome, KEYBOARDS.welcome(telegramId));
      }
  }
}

async function sendPaymentStep(chatId: number, step: string) {
  const planKey = step.replace("payment_", "") as keyof typeof PLANS;
  const plan = PLANS[planKey];
  if (!plan) {
    await sendMessage(chatId, MESSAGES.welcome, KEYBOARDS.welcome());
    return;
  }

  const checkoutUrl = await getCheckoutUrl(planKey as string);
  await sendMessage(
    chatId,
    `${MESSAGES.after_checkout(plan.label)}\n\n💰 Valor: *${plan.desc}*`,
    KEYBOARDS.checkout(checkoutUrl),
  );
}


// ===== Reset password handlers =====
function generateResetCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

// Procura a conta em TODAS as páginas (a lista padrão traz só as 50 primeiras)
// e aceita as variações brasileiras do número (55, sem nono dígito, zero no DDD).
async function findAuthUserByPhone(rawPhone: string) {
  const emails = new Set(phoneVariants(rawPhone).map((v) => `${v}@roleta.app`));
  if (emails.size === 0) return null;

  for (let page = 1; page <= 30; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const users = data?.users || [];
    const hit = users.find((u: any) => emails.has(String(u.email || "").toLowerCase()));
    if (hit) return hit;
    if (users.length < 200) break;
  }
  return null;
}

async function handleResetPhone(chatId: number, telegramId: number, phoneInput: string) {
  const digits = phoneInput.replace(/\D/g, "");

  if (digits.length < 10 || digits.length > 13) {
    await sendMessage(chatId, "❌ Número inválido. Digite só os números (ex: 11999999999).");
    return;
  }

  const phone = normalizePhone(digits) || digits;

  let authUser: any = null;
  try {
    authUser = await findAuthUserByPhone(digits);
  } catch (err) {
    console.error("Error listing users:", err);
    await sendMessage(chatId, "❌ Erro interno. Tente novamente mais tarde.");
    return;
  }

  if (!authUser) {
    await sendMessage(chatId, MESSAGES.reset_no_account);
    return;
  }

  const code = generateResetCode();
  const { error: insertError } = await supabase
    .from("password_reset_codes")
    .insert({ phone, code });

  if (insertError) {
    console.error("Error inserting reset code:", insertError);
    await sendMessage(chatId, "❌ Erro ao gerar código. Tente novamente.");
    return;
  }

  await updateUserStep(telegramId, "reset_confirm");
  await sendMessage(chatId, MESSAGES.reset_code_sent(code));
}

async function handleResetConfirm(chatId: number, telegramId: number, codeInput: string) {
  const code = codeInput.trim();

  const { data: resetCode } = await supabase
    .from("password_reset_codes")
    .select("*")
    .eq("code", code)
    .eq("used", false)
    .gte("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!resetCode) {
    await sendMessage(chatId, MESSAGES.reset_wrong_code);
    return;
  }

  await updateUserStep(telegramId, "welcome");
  await sendMessage(
    chatId,
    MESSAGES.reset_success(resetCode.phone, resetCode.code),
    KEYBOARDS.reset_success(resetCode.phone, resetCode.code),
  );
}

// ===== Main handler =====
serve(async (req) => {
  if (!TELEGRAM_TOKEN) {
    console.error("TELEGRAM_ROLETA_BOT_TOKEN not configured");
    return new Response("Bot token not configured", { status: 500 });
  }

  try {
    const bodyText = await req.text();
    if (!bodyText || bodyText.trim() === "") {
      return new Response("OK", { status: 200 });
    }

    let update: Record<string, unknown>;
    try {
      update = JSON.parse(bodyText);
    } catch {
      console.error("Roleta Bot - Invalid JSON body:", bodyText.slice(0, 200));
      return new Response("OK", { status: 200 });
    }

    console.log("Roleta Bot - Received update:", JSON.stringify(update));

    // my_chat_member event (user starts chat)
    if (update.my_chat_member) {
      const chatMember = update.my_chat_member as any;
      const newStatus = chatMember.new_chat_member?.status;
      const oldStatus = chatMember.old_chat_member?.status;

      if (newStatus === "member" && (oldStatus === "left" || !oldStatus)) {
        const chatId = chatMember.chat?.id;
        const telegramId = chatMember.from?.id;
        const username = chatMember.from?.username;
        const firstName = chatMember.from?.first_name;

        if (chatId && telegramId) {
          const user = await getOrCreateUser(telegramId, username, firstName, chatId);
          if (user) {
            if (user.step !== "approved") {
              await updateUserStep(telegramId, "welcome");
              await processStep(chatId, "welcome");
            } else {
              await processStep(chatId, "approved", telegramId);
            }
          }
        }
      }
      return new Response("OK", { status: 200 });
    }

    // Callback query (button click)
    if (update.callback_query) {
      const callbackQuery = update.callback_query as any;
      const chatId = callbackQuery.message?.chat?.id;
      const telegramId = callbackQuery.from?.id;
      const data = callbackQuery.data as string;

      if (chatId && telegramId && data) {
        await answerCallbackQuery(callbackQuery.id);

        // Check if user is approved - protect against regression
        const user = await getOrCreateUser(telegramId);
        if (user?.step === "approved" && data !== "welcome") {
          await processStep(chatId, "approved", telegramId);
          return new Response("OK", { status: 200 });
        }

        // Handle plan selection callbacks
        if (data.startsWith("plan_") && PLANS[data.replace("plan_", "")]) {
          const planKey = data.replace("plan_", "");
          const plan = PLANS[planKey];
          // Store price in deposit_value to remember the plan
          await supabase.from("telegram_users_roleta")
            .update({ step: `payment_${planKey}`, deposit_value: plan.price })
            .eq("telegram_id", telegramId);
          await sendPaymentStep(chatId, `payment_${planKey}`);
          return new Response("OK", { status: 200 });
        }

        if (data === "paid") {
          await updateUserStep(telegramId, "waiting");
          await processStep(chatId, "waiting");
          return new Response("OK", { status: 200 });
        }


        const stepMap: Record<string, string> = {
          start: "benefits",
          welcome: "welcome",
          choose_plan: "choose_plan",
        };

        const newStep = stepMap[data] || "welcome";
        if (newStep !== "approved") {
          await updateUserStep(telegramId, newStep);
        }
        await processStep(chatId, newStep, telegramId);
      }
      return new Response("OK", { status: 200 });
    }

    // Message
    if (update.message) {
      const message = update.message as any;
      const chatId = message.chat?.id;
      const telegramId = message.from?.id;
      const username = message.from?.username;
      const firstName = message.from?.first_name;

      if (!chatId || !telegramId) return new Response("OK", { status: 200 });

      const user = await getOrCreateUser(telegramId, username, firstName, chatId);
      if (!user) return new Response("OK", { status: 200 });

      // Photo - payments are now confirmed automatically, no proof needed
      if (message.photo && message.photo.length > 0) {
        await sendMessage(
          chatId,
          "✅ Não precisa enviar comprovante! O pagamento é confirmado automaticamente e seu acesso é liberado na hora.\n\nSe já pagou, entre no sistema usando o *mesmo telefone com DDD* do pagamento.",
          KEYBOARDS.waiting,
        );
        return new Response("OK", { status: 200 });
      }


      // Text
      if (message.text) {
        const text = message.text.trim();
        const textLower = text.toLowerCase();

        // Handle /start with deep link
        if (textLower.startsWith("/start")) {
          const parts = text.split(" ");
          const param = parts[1]?.toLowerCase();

          if (user.step === "approved") {
            await processStep(chatId, "approved", telegramId);
            return new Response("OK", { status: 200 });
          }

          if (param === "senha") {
            await updateUserStep(telegramId, "reset_phone");
            await processStep(chatId, "reset_phone");
          } else if (param === "auto" || param === "welcome" || param === "agora" || param === "exitintent" || param) {
            await updateUserStep(telegramId, "benefits");
            await processStep(chatId, "benefits");
          } else {
            await updateUserStep(telegramId, "welcome");
            await processStep(chatId, "welcome");
          }
          return new Response("OK", { status: 200 });
        }

        if (textLower === "/inicio") {
          if (user.step !== "approved") {
            await updateUserStep(telegramId, "welcome");
          }
          await processStep(chatId, user.step === "approved" ? "approved" : "welcome", telegramId);
          return new Response("OK", { status: 200 });
        }

        // Handle reset flow
        if (user.step === "reset_phone") {
          await handleResetPhone(chatId, telegramId, text);
          return new Response("OK", { status: 200 });
        }

        if (user.step === "reset_confirm") {
          await handleResetConfirm(chatId, telegramId, text);
          return new Response("OK", { status: 200 });
        }

        // Legacy steps from the old proof flow -> send back to plans
        if (user.step === "ask_phone" || user.step === "ask_phone_after_proof" || user.step === "proof") {
          await updateUserStep(telegramId, "choose_plan");
          await processStep(chatId, "choose_plan");
          return new Response("OK", { status: 200 });
        }


        // Default: show current step
        await processStep(chatId, user.step, telegramId);
      }
    }

    return new Response("OK", { status: 200 });
  } catch (error) {
    console.error("Roleta Bot - Error processing update:", error);
    return new Response("Error", { status: 500 });
  }
});
