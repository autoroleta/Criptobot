# Ciclo por estratégia ou Global

## Objetivo
Adicionar em **Gestão > Recomeços** uma escolha explícita:

- **Por estratégia**: mantém o comportamento atual. Cada estratégia e mesa conserva seu próprio nível de recomeço.
- **Global**: o recomeço pertence ao usuário e ao modo ativo. Depois de uma perda completa, a próxima operação usa o nível seguinte mesmo que venha de outra estratégia ou mesa.

Demo e Real permanecem isolados. A opção valerá também na visão compacta `/autoroleta-ia`, usando os mesmos dados e controles.

## Regras confirmadas
- O padrão para usuários existentes será **Por estratégia**, preservando o funcionamento atual.
- No escopo Global, ficha, tentativas, multiplicadores e proteção no zero virão da **gestão global do modo**.
- Uma perda completa avança um único nível global.
- A próxima operação elegível, independentemente da estratégia, consome esse nível global.
- Um ganho de qualquer estratégia zera o ciclo Global e a próxima operação volta à ficha inicial.
- Empate encerra a operação sem avançar o ciclo; o comportamento de reinício será mantido igual ao encerramento não negativo atual.
- Ao esgotar a quantidade configurada, o ciclo volta ao início conforme a regra já existente.
- Trocar o tipo do ciclo, alterar a ficha relevante, reiniciar a banca ou usar a parada de emergência limpa progressões incompatíveis, evitando reaproveitar valores antigos.
- O Bot não será ligado, pausado ou alterado automaticamente.

## Implementação

### 1. Persistência e compatibilidade
- Adicionar `cycle_scope` às gestões globais Demo e Real, aceitando `strategy` ou `global` e usando `strategy` como padrão.
- Criar estado de ciclo Global separado por usuário e modo, com nível, ficha principal, ficha do zero e data de atualização.
- Proteger o novo estado por usuário, com permissões, políticas e acesso de serviço adequados.
- Manter os campos atuais de `iautobet_strategy_states` para o modo **Por estratégia**.

### 2. Motor Demo e Real
- Centralizar a resolução do ciclo efetivo: estado da estratégia quando `cycle_scope = strategy`; estado compartilhado do usuário/modo quando `cycle_scope = global`.
- Atualizar reserva, criação do payload, entrada e liquidação para usarem a mesma resolução, evitando diferença entre o valor mostrado, enfileirado e liquidado.
- No Global, bloquear concorrência com trava por usuário/modo para que duas perdas simultâneas não avancem o mesmo nível duas vezes.
- No encerramento com ganho, zerar somente o estado correspondente: a estratégia atual ou o estado Global do modo.
- No encerramento com perda completa, avançar somente o estado correspondente e registrar nível/base usados na auditoria.
- Preservar payouts, arredondamento de ficha, gales, proteção no zero, carteira e cálculo de lucro atuais.
- Ajustar substituição de modelos automáticos para consultar o nível efetivo, sem descartar uma estratégia antes de o ciclo Global terminar.

### 3. Gestão e apresentação
- Dentro da seção recolhível **Recomeços**, incluir um seletor acessível:
  - **Por estratégia** — “Cada estratégia continua sua própria sequência.”
  - **Global** — “A próxima operação continua a sequência, mesmo em outra estratégia.”
- Exibir a escolha no resumo da gestão e na revisão antes de salvar.
- Quando Global estiver selecionado, deixar claro que os valores usados vêm da gestão global Demo ou Real.
- Estratégias com gestão individual continuarão configuráveis, mas a progressão de recomeço usará a gestão global enquanto o ciclo Global estiver ativo.
- Reutilizar o mesmo componente em `/autoroleta` e `/autoroleta-ia`, sem controles duplicados.

### 4. Auditoria e estados visíveis
- Registrar nos detalhes da operação `cycle_scope`, nível aplicado e origem da ficha, sem expor dados sensíveis da estratégia.
- Mostrar no relatório se o recomeço foi **da estratégia** ou **Global**.
- Exibir o próximo nível Global na gestão quando houver progressão pendente.

## Validação
- Testes de migração e funções para padrão retrocompatível `strategy`.
- Testes Demo e Real cobrindo: perda na estratégia A, próxima entrada na estratégia B, novo valor global, ganho em B e reset global.
- Testes para ciclos separados entre Demo/Real e entre usuários.
- Testes de concorrência/idempotência para impedir avanço ou reset duplicado.
- Regressão de gales, proteção zero, arredondamento, payouts, stop win/loss e substituição automática.
- Testes da prévia e do resumo da gestão para ambos os escopos.
- Typecheck, suíte de testes, build e inspeção desktop/mobile nas duas rotas.

## Fora do escopo
- Não reescrever operações ou histórico existentes.
- Não alterar pagamentos, autenticação, checkout, licenças, integrações da casa ou configurações ativas do usuário durante a implementação.
- Não publicar o domínio público.
