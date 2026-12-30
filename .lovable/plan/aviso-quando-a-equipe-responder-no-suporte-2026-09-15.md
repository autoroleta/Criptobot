# Aviso quando a equipe responder no suporte

Hoje, quando a equipe responde uma conversa no suporte, o usuário só descobre se abrir o chat por conta própria. A ideia é avisar sempre: assim que ele entra no sistema e também na hora, se já estiver com a tela aberta.

## Como vai funcionar

1. **Bolinha de aviso no botão de suporte**
   O botão flutuante de suporte passa a mostrar um contador vermelho com o número de respostas não lidas, com leve pulso para chamar atenção.

2. **Ao entrar no sistema**
   Se a equipe respondeu enquanto ele estava fora, ao carregar a tela aparece um aviso curto ("A equipe respondeu sua mensagem no suporte") com o botão "Ver resposta", que abre o chat direto na conversa.

3. **Com o sistema já aberto**
   A resposta chega em tempo real: o contador aparece na hora e um aviso discreto surge no canto, sem interromper nada do que ele está fazendo (nenhum pop-up bloqueia a jogada em andamento).

4. **Zerar o aviso**
   Ao abrir o chat de suporte, o contador volta a zero e o aviso some. Ele não reaparece para a mesma resposta.

## Detalhes técnicos

- Fonte da verdade: coluna `unread_user` de `support_tickets` (já existe e já é marcada como `1` pelo painel admin em `SupportInbox.tsx`).
- `src/hooks/useRoletaSupport.ts`:
  - expor `unreadUser` (lido do ticket) e `markRead()` (zera `unread_user` do ticket do usuário);
  - carregar `unread_user` junto da busca do ticket;
  - assinar realtime de `UPDATE` em `support_tickets` filtrado por `id=eq.<ticketId>` para atualizar o contador ao vivo, além do canal de `support_messages` que já existe;
  - contar como não lida apenas mensagem com `sender = 'admin'`.
- Novo componente isolado `src/components/roleta/RoletaSupportNotice.tsx`: toast/faixa discreta com CTA "Ver resposta"; usa o toast existente (`use-toast`) para não criar camada nova de modal.
- `src/pages/Roleta.tsx`: mudanças mínimas — usar o hook para o badge no botão flutuante já existente, disparar o aviso quando `unreadUser > 0`, e chamar `markRead()` ao abrir o chat.
- RLS: o usuário já pode ler e atualizar o próprio ticket; se a política de UPDATE do usuário não permitir zerar `unread_user`, adicionar uma policy restrita a `user_id = auth.uid()`. Verifico isso antes de aplicar.
- Sem alterações no painel admin, nas licenças, no motor de sinais ou em outros jogos.

## Fora do escopo

- Notificação push no celular ou e-mail (o app hoje é web; push exigiria outro trabalho).
- Mudança no visual ou no fluxo interno do chat de suporte.
