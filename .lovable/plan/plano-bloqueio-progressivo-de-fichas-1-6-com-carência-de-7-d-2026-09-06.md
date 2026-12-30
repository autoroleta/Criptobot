# Plano: bloqueio progressivo de fichas (1–6) com carência de 7 dias

## Ideia
Usar as apostas de poucos números (mais agressivas) como incentivo de venda do plano vitalício e, ao mesmo tempo, segurar pedidos de reembolso nos primeiros 7 dias — com a narrativa de que o usuário precisa "aprender a usar o sistema" antes de liberar o modo avançado.

## Regras de liberação
- **1 e 2 fichas**: somente plano **Vitalício**, liberadas **7 dias após a ativação** da licença.
- **4 e 6 fichas**: planos **Mensal, Anual e Vitalício**, liberadas **7 dias após a ativação**.
- **10 a 30 fichas**: liberadas desde o primeiro dia para qualquer plano pago.
- **Teste grátis**: continua travado em 30 fichas (regra atual não muda).
- Nova opção **1 ficha** entra no seletor (hoje começa em 2).

## Avisos ao clicar em opção bloqueada
- Chip 1 ou 2 sem vitalício: aviso "Modo Avançado exclusivo do plano **Vitalício**" + botão para migrar/ver oferta do vitalício (abre o checkout do vitalício).
- Chip 1/2 com vitalício, ou 4/6 com mensal/anual, antes dos 7 dias: aviso "Modo Avançado bloqueado — você precisa dominar o sistema primeiro. Libera em **X dias** (no dia DD/MM)".
- Visual dos chips bloqueados: cadeado + selo "VIP" (vitalício) ou "7 DIAS" (carência), mantendo o padrão atual de bloqueio.

## Narrativa
Copys no estilo: "O Modo Avançado usa poucos números e exige precisão. Ele é liberado após 7 dias de prática para proteger sua banca enquanto você aprende o sistema."

## Detalhes técnicos
- `src/hooks/useRoletaLicense.ts`: expor `licensePlan` ('mensal' | 'anual' | 'vitalicio') e `licenseActivatedAt` (já vêm de `roleta_licenses`, que tem `plan` e `activated_at`).
- `src/hooks/useRoletaGame.ts`: adicionar `1` em `CHIP_OPTIONS`; sinal com 1 ficha = 1 número seco (mesma lógica dos chips 2/4).
- `supabase/functions/roleta-signal/index.ts`: aceitar chipCount 1 (1 número seco).
- `src/components/roleta/RoletaWheel.tsx`:
  - Receber `licensePlan` e `licenseActivatedAt` via props (passadas por `src/pages/Roleta.tsx`).
  - Nova função de bloqueio por chip:
    - grátis: só 30 (atual);
    - 1 e 2: exige plano vitalício **e** 7+ dias desde `activated_at`;
    - 4 e 6: exige plano pago **e** 7+ dias desde `activated_at`.
  - Toasts/modal com os avisos acima; selo no chip indica o motivo (VIP ou contagem de dias restantes).
- Se `activated_at` estiver vazio (licenças antigas), usar `created_at` da licença como referência.
- Escopo isolado: somente Roleta (hook de licença, hook do jogo, RoletaWheel, Roleta.tsx e a edge function do sinal). Nenhuma outra página é alterada.

## Verificação
- Checar build sem erros.
- Simular clique nos chips bloqueados em cada cenário (grátis, mensal <7 dias, mensal 7+ dias, vitalício <7 dias, vitalício 7+ dias).
