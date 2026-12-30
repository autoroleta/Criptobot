# Modo Influencer (Roleta)

Permitir que contas marcadas como "influencer" escolham manualmente os números que aparecem no sinal depois da animação, sem que nada disso fique visível para usuários comuns nem nas gravações.

## Como vai funcionar

1. No painel admin surge uma aba "Influencers": busco a conta pelo telefone/e-mail e ligo ou desligo a marcação.
2. Na tela da roleta, quem estiver marcado vê um item discreto dentro do menu (três pontinhos): "Modo Influencer".
3. Ao abrir, aparece um painel com a mesa de números (0–36). O influencer marca os números desejados e ativa o modo.
4. A partir daí, toda análise roda a animação normalmente e, ao terminar, o sinal mostra exatamente os números escolhidos — com a mesma aparência de um sinal normal (chance de acerto, fichas, acompanhamento das rodadas).
5. O modo continua ligado até ele desligar; um indicador mínimo (um ponto verde no menu) mostra que está ativo, sem texto na tela.
6. Para usuários comuns, o item nem existe no menu e nada muda.

## Detalhes técnicos

- Banco: adicionar o valor `influencer` ao enum `app_role` e usar a tabela `user_roles` já existente (nenhuma tabela nova). Política de leitura própria já cobre a checagem via `has_role`.
- `src/hooks/useRoletaInfluencer.ts` (novo): checa `has_role(uid, 'influencer')` e guarda o estado do modo (ligado/desligado + números) em `localStorage`, para sobreviver a recarregamentos.
- `src/components/roleta/RoletaInfluencerPanel.tsx` (novo): grade 0–36 no estilo da mesa, seleção múltipla, botões Ativar/Desativar e Limpar.
- `src/components/roleta/RoletaHeader.tsx`: item extra no `DropdownMenu` existente, renderizado apenas quando `isInfluencer` for verdadeiro.
- `src/hooks/useRoletaGame.ts`: em `completeHackingAnimation`, se houver override ativo, montar o sinal com esses números (`type: 'vizinhos'`, label neutro) antes de qualquer chamada à análise real ou à edge function; sem override, o fluxo atual permanece intacto.
- `src/pages/Roleta.tsx`: liga o hook do influencer, passa `isInfluencer` ao header e renderiza o painel.
- Admin: novo `src/components/admin/InfluencerManager.tsx` + aba em `AdminLayout.tsx`/`Admin.tsx`, listando/atribuindo o papel em `user_roles`.
- Nada é alterado na análise real, no rastreio de rodadas, no trial ou nas licenças.
