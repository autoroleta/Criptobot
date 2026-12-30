# Suporte dentro da plataforma (chat com botões + atendimento humano)

Hoje o botão de suporte no sistema só manda o usuário para o Telegram. A ideia é abrir um chat de suporte dentro da própria plataforma, com triagem por botões, respostas automáticas baseadas nas regras reais do sistema, e a possibilidade de a sua equipe responder pelo painel admin.

## Como vai funcionar para o usuário

1. O botão flutuante de suporte passa a abrir uma janela de chat dentro do sistema (o Telegram continua como opção dentro do chat, não some).
2. O chat começa com uma saudação e botões de triagem:
   - Calibragem do sistema
   - Análises com poucas fichas (1 a 6)
   - Como jogar / entender o sinal
   - Licença, pagamento e acesso
   - Falar com um atendente
3. Cada botão abre respostas prontas (e sub-botões quando faz sentido), já com o conteúdo correto:
   - **Poucas fichas (1 a 6):** disponíveis apenas para clientes vitalícios e liberadas depois da calibragem do sistema. Explicação: é uma operação de precisão, então a equipe técnica calibra o sistema na conta do cliente para eliminar atraso/delay na leitura e reduzir risco de falha na entrada.
   - **Calibragem:** por que precisa ser agendada, que a equipe atende por agenda em dias úteis, que as vagas abrem a partir do 8º dia após a ativação da licença, e um botão que leva direto para a tela de agendamento.
   - As demais trilhas explicam mesas, tipos de análise, tentativas, planos e ativação de acesso.
4. Depois da triagem, se o usuário digitar uma pergunta livre, a IA responde seguindo essas mesmas regras (sem inventar promessas de lucro, sem falar de outras funções que não existem).
5. Se o usuário escolher "Falar com um atendente" (ou se a IA não resolver), a conversa vira um atendimento aberto que aparece no painel admin. As respostas da equipe chegam no chat do usuário em tempo real, e as respostas do usuário voltam para o painel.

## Como vai funcionar para você (painel admin)

Nova aba **Suporte** no admin (produto Roleta), com:
- Lista de conversas com status (Aberta / Respondida / Resolvida), nome, telefone/e-mail, plano e data da última mensagem, com contador de não lidas.
- Ao abrir a conversa: histórico completo (usuário, respostas automáticas e equipe), campo para responder e botão para marcar como resolvida.
- Filtro por status e busca por nome/telefone.

## Detalhes técnicos

**Banco (migration aditiva, nada existente é alterado)**
- `support_tickets`: `id`, `user_id`, `phone`, `email`, `name`, `plan`, `topic`, `status` (`open|answered|resolved`), `last_message_at`, `unread_admin`, `unread_user`, timestamps.
- `support_messages`: `id`, `ticket_id`, `sender` (`user|bot|admin`), `content`, `created_at`.
- GRANTs para `authenticated` e `service_role`; RLS: o usuário só lê/escreve os próprios tickets/mensagens (`auth.uid()`), admin lê e escreve tudo via `has_role(auth.uid(),'admin')`. Trigger de `updated_at`/`last_message_at`.
- Realtime habilitado nas duas tabelas para a entrega instantânea.

**Frontend (isolado, sem mexer em outras páginas)**
- Novo `src/components/roleta/RoletaSupportChat.tsx` (janela, triagem por botões, mensagens, envio, escuta realtime) e `src/lib/roletaSupportFlow.ts` com a árvore de triagem e os textos das regras.
- Novo hook `src/hooks/useRoletaSupport.ts` (carrega/cria ticket do usuário logado, envia mensagem, assina realtime).
- Alteração mínima em `src/pages/Roleta.tsx`: o link fixo do Telegram vira o botão que abre o novo chat; sem tocar no motor de sinais, licença, promoções ou layout.
- Usuário sem sessão: o chat mostra o conteúdo de triagem normalmente, mas o "falar com atendente" pede login ou oferece o Telegram.
- Textos em pt-BR com chaves de tradução nos arquivos de i18n já existentes da Roleta.

**Backend**
- Nova edge function `roleta-support-chat` (separada da `roleta-chat` de vendas) com system prompt de suporte: regras de fichas 1–6 só para vitalício, liberação após calibragem, motivo técnico da calibragem, necessidade de agendamento, tipos de análise, planos e ativação. Responde em streaming, curto e objetivo, e nunca promete lucro.
- A function valida o JWT, identifica o usuário, grava as mensagens no ticket e, quando detecta pedido de humano, marca o ticket como aberto para a equipe.

**Admin**
- Novo `src/components/admin/SupportInbox.tsx` e uma aba `suporte` em `AdminLayout` + `Admin.tsx` (somente adição da aba, o resto do painel fica intacto).

## Fora do escopo
Pagamentos, Cakto, Stripe, preços, idiomas comerciais, motor de sinais, calibragem em si e páginas de oferta não são alterados. Nada é publicado sem sua autorização.
