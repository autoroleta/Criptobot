# Suporte que olha o cadastro e resolve o problema de login

Hoje o atendente do chat só conversa: ele não enxerga o cadastro da pessoa. Quando alguém diz "paguei e não entro" ou "meu telefone não funciona", ele só dá instruções genéricas. A mudança faz o atendente consultar o cadastro na hora e corrigir sozinho os três casos mais comuns.

## O que o atendente passa a fazer

Ao detectar reclamação de acesso/login/pagamento, ele roda uma conferência silenciosa do cadastro da pessoa e responde já com o diagnóstico e a solução:

1. **Compra existe mas não está ligada ao login** — o atendente liga a licença à conta e avisa: "Encontrei sua compra do plano vitalício e já liberei no seu acesso. Atualize a página."
2. **Telefone cadastrado fora do padrão** (com DDI 55 sobrando, sem o nono dígito, com zero na frente, ou o mesmo número em dois cadastros) — ele padroniza o número, aponta o cadastro para a conta certa e confirma qual número usar para entrar.
3. **Senha** — quando o cadastro está correto e o problema é senha, ele dispara a redefinição pelo caminho já existente e explica o que a pessoa vai receber.

Se nada disso resolver (pagamento não identificado, estorno, conta bloqueada), ele diz o que encontrou e abre o atendimento com a equipe, como já faz hoje.

## Regras de segurança

- Só age sobre o cadastro da **própria pessoa logada**; nunca sobre outra conta.
- Só faz as três correções acima. Nunca cria licença, nunca muda plano, nunca altera valor, nunca mexe em pagamento ou estorno.
- Toda correção aplicada fica registrada na conversa (mensagem automática) para a equipe conferir depois no painel.
- Se a pessoa não estiver logada, ele pede telefone e orienta o login/redefinição — sem alterar nada.

## Detalhes técnicos

**Nova edge function isolada `roleta-support-diagnose`** (service role, valida o JWT do usuário em código):

- Entrada: `{ action: 'diagnose' | 'fix', fix?: 'link_license' | 'normalize_phone' | 'reset_password' }`.
- Diagnóstico: resolve o telefone do usuário via `normalizePhone`/`phoneVariants` (porta da lógica de `src/lib/phone.ts` para `supabase/functions/_shared/`), consulta `roleta_licenses` (por `auth_user_id` e por variações de telefone), `cakto_orders` e `stripe_orders` pagos do mesmo telefone/e-mail, e `roleta_signal_usage`. Retorna uma lista tipada de achados: `license_unlinked`, `phone_format`, `duplicate_phone`, `license_expired_with_paid_order`, `no_license`, `ok`.
- Correções: `link_license` reaproveita a `roleta-link-license-v2` já existente; `normalize_phone` atualiza `roleta_licenses.phone` para o formato normalizado e vincula `auth_user_id`; `reset_password` chama o fluxo de `roleta-reset-password`. `license_expired_with_paid_order` **não** é corrigido automaticamente — vira escalonamento para a equipe.
- Nunca retorna dados de outra conta; nenhum valor de secret aparece na resposta.

**`supabase/functions/roleta-support-chat/index.ts`**: acrescenta ao prompt uma seção "# DIAGNÓSTICO DO CADASTRO" com o resultado enviado pelo cliente e a instrução de responder com o achado + a correção aplicada, mantendo o tom atual e as regras já existentes (sem promessa, sem reembolso).

**`src/components/roleta/RoletaSupportChat.tsx`** (único ponto de UI alterado): quando a mensagem do usuário casar com o padrão de acesso (login, entrar, senha, acesso, paguei, não libera, telefone errado), chama `roleta-support-diagnose` antes de enviar a conversa ao modelo, aplica automaticamente as correções seguras, envia o resultado como contexto e grava uma mensagem `bot` no ticket descrevendo o que foi corrigido.

**Sem migração de banco.** Nenhuma tabela nova; apenas leitura e atualização de registros já existentes.

## Fora do escopo

Painel admin, motor de sinais, licenças fora dos três casos, webhooks Cakto/Stripe, outros jogos e as demais páginas ficam intocados.
