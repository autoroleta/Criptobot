# Mostrar o fluxo real completo no modo demo

## Objetivo
O modo demo deve reproduzir visualmente cada fase de uma operação real, usando a mesma sequência de entrada, resultado e gales, mas sem enviar dinheiro à casa.

## Alterações
1. Registrar no histórico as fases: **Estratégia confirmada**, **Realizando entrada**, **Aguardando resultado**, **Green** ou **Loss**.
2. Quando perder e houver gale, registrar: **Indo para Gale X**, **Realizando entrada do Gale X** e **Aguardando resultado do Gale X**.
3. Manter um único card por operação, atualizando sua etapa atual e a linha do tempo até encerrar.
4. Exibir Green como encerrado; no Loss, continuar pelos gales configurados e só encerrar após a última tentativa perdida.
5. Corrigir reservas antigas sem etapa e impedir mensagens de confirmação quando a entrada não foi realmente reservada.

## Validação
- Acompanhar uma operação demo desde a confirmação até o resultado.
- Validar caminhos com Green direto, Loss seguido de gale e Loss final.
- Conferir painel e relatório no desktop e celular.
