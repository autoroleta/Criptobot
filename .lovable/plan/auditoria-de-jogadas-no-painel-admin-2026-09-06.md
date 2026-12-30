# Auditoria de jogadas no painel admin

Objetivo: ver, para cada usuário, as últimas 15 jogadas com todos os dados necessários para responder reclamações e barrar tentativas de golpe.

## O que passa a ser registrado

Hoje só é gravada a jogada quando o acompanhamento termina, e sem detalhes da aposta. Passa a gravar **no momento em que o sinal é gerado** e a atualizar conforme as rodadas saem:

- Mesa (roleta) usada
- Tipo de aposta (Meia mesa / Dúzia-coluna seca / Dúzia-coluna dupla / Números exatos + vizinhos) e o rótulo exato do sinal (ex.: "2ª Dúzia", "Números 5 e 23 + 3 vizinhos")
- Quantidade de fichas e os números indicados
- Chance de acerto exibida na hora
- Se era conta grátis (teste) ou licenciada
- Resultado: Green / Red / Abandonada
- Em qual das 3 rodadas acertou e qual número saiu
- As rodadas reais que saíram depois da entrada (números conferíveis)
- Se o usuário **fechou/saiu antes de completar as 3 rodadas**, e nesse caso a auditoria automática: teria dado Green dentro das 3 rodadas seguintes? em qual rodada? com qual número?
- Data/hora, telefone e nome do usuário

A auditoria de "teria ganhado" é feita comparando com os resultados reais da mesa já gravados no sistema, então não depende do aparelho do usuário — é prova independente.

## Onde aparece no admin

Na aba **Todos Usuários** (Roleta), cada usuário ganha um botão "Jogadas". Abre um painel com:

- Resumo: total de jogadas, Greens, Reds, abandonadas, assertividade real e assertividade contando as abandonadas auditadas
- Tabela das últimas 15 jogadas (com opção de carregar mais), cada linha mostrando data/hora, mesa, tipo de aposta, números, fichas, resultado, rodada do acerto, rodadas que saíram e o selo "Fechou antes — teria dado Green na 2ª rodada" quando for o caso
- Botão para copiar o extrato da jogada em texto, para responder o usuário

## Detalhes técnicos

1. Migração em `roleta_signal_history`: colunas novas `bet_area`, `bet_label`, `chip_count`, `confidence`, `is_trial`, `status` ('pendente' | 'green' | 'red' | 'abandonada'), `baseline_result_id`, `baseline_at`, `observed_numbers` (int[]), `closed_early` (bool), `audit_result`, `audit_attempt`, `audit_number`, `name`. Policy SELECT extra para admin via `public.has_role(auth.uid(),'admin')` (hoje só o dono lê) e policy UPDATE do próprio registro.
2. `useRoletaHistory`: `startEntry()` grava a linha no momento do sinal (status pendente, com todos os metadados) e `finishEntry()` atualiza status/attempt/hit/observed_numbers. Mantém o cache local atual.
3. `src/pages/Roleta.tsx`: chama `startEntry` quando `gameState.currentSignal` nasce; chama `finishEntry` no `tracker.finished`; marca `closed_early` quando o sinal é resetado/abandonado ou a sessão sai antes das 3 rodadas (`beforeunload` + reset manual).
4. Auditoria do abandono: função `roleta-audit-history` (edge function, service role) percorre linhas `pendente`/`abandonada` sem auditoria, busca em `roleta_resultados` as 3 primeiras rodadas da mesa após `baseline_at` e grava `audit_result`/`audit_attempt`/`audit_number`. Disparada sob demanda pelo botão "Atualizar auditoria" no painel admin (sem cron).
5. Novo componente `src/components/admin/RoletaUserPlays.tsx` usado dentro de `RoletaUsersHub.tsx` (dialog), buscando por `user_id`/`phone`. Nenhuma outra página é alterada.
