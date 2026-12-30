# Automato: corrigir a entrada de dúzia/coluna seca

## O que aconteceu no seu teste

O sinal das 23:49 (2ª Coluna, mesa Roleta Automática) foi sim enviado para a casa: o robô registrou o envio e o saldo da conta caiu exatamente o valor da entrada. Ou seja, a aposta entrou — mas com três defeitos:

1. **Apostou de um jeito errado.** Em vez de colocar uma ficha no campo "2ª Coluna" do pano, o robô espalhou 12 fichinhas, uma em cada número da coluna. O retorno é parecido, mas isso gasta 12 posições, esbarra em limites de mesa e não é o que está escrito no sinal.
2. **Não confirmou.** A aposta ficou marcada como "enviada sem confirmação", porque o robô não reconheceu a resposta da mesa para esse tipo de aposta. Você fica sem saber se entrou.
3. **Saldo mostrado errado.** A tela mostrou 3001 quando o saldo real é R$ 30,01 — a casa devolve o valor em centavos e estamos exibindo direto.

Além disso, o resultado da rodada (ganhou/perdeu) não volta para o histórico do Automato: a linha fica sem resultado e sem lucro.

## O que será feito

1. **Apostar dúzia e coluna como aposta única**, no campo certo do pano, usando o tipo de aposta que já vem no sinal (dúzia seca, coluna seca). Números secos + vizinhos continuam como estão hoje.
2. **Confirmar a entrada**: reconhecer a resposta da mesa também para apostas externas e, em caso de dúvida, conferir o saldo antes e depois para dizer com segurança "entrou" ou "não entrou".
3. **Corrigir o saldo** para reais na tela e na trava de saldo insuficiente.
4. **Fechar a jogada**: quando o número sair, gravar ganhou/perdeu e o lucro na linha do histórico do Automato.
5. **Retestar** com ficha mínima: um sinal de coluna/dúzia e um de números secos, conferindo o saldo antes e depois.

## Detalhes técnicos

- VPS `/root/robos/iaroleta_automato/server.py`: usar `bet_area` do payload. Mapear `duzia_coluna_seca` (e variantes de dúzia) para os códigos de aposta externa do protocolo Pragmatic em vez de expandir `numbers` em plenos; manter o caminho atual de plenos para `numeros_exatos_vizinhos`. Uma ficha = `stake` da configuração, não `stake × nº de números`.
- Ack: aceitar as confirmações da mesa para aposta externa; se não vier ack em ~3 s, consultar saldo (`/api/auth/me`) e comparar com o valor pré-aposta para decidir entre `enviada` e `nao_entrou`, eliminando o estado ambíguo `enviada_sem_confirmacao`.
- Saldo: dividir por 100 na resposta de `/connect` e `/balance` (a API devolve centavos). Ajusta `iautobet-connect`, a trava de pior caso em `iautobet-place` e o topo de `RoletaAutomato.tsx`.
- `iautobet-place`: para apostas externas, `chip = stake × stageFactor` e `total = chip` (uma posição), em vez de multiplicar por `numbers.length`; o teto `max_per_round` passa a bater com o valor real.
- Fechamento: ao auditar o sinal em `roleta_signal_history`, atualizar `iautobet_executions.result` e `profit` da execução ligada àquele `signal_id`.
- Escopo isolado: apenas o módulo Automato (VPS, funções `iautobet-*`, página `RoletaAutomato`). Nada de Roleta, BacBo, Aviator, Mines, checkout ou licenças. Nada publicado.
