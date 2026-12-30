# AutoRoleta — ativação por fundo confirmado

## Objetivo
Adicionar uma automação global, separada por modo Demo e Real, que continue analisando as estratégias prontas sem apostar, abra uma janela operacional quando confirmar um fundo ascendente e volte à escuta após atingir um ganho configurável.

A função será opcional e não substituirá o liga/desliga principal do Bot. Com ela ativa, “Bot ligado” significa que o sistema pode estar **Analisando oportunidade** ou **Operando**; trocar Demo/Real continuará sem ativar nada automaticamente.

## Regra objetiva do fundo
Usar o saldo virtual contínuo da análise, calculado com as mesmas entradas, progressões, proteção no zero e resolução do motor atual, mas sem movimentar a banca Demo, enviar sinal Real ou alterar o histórico financeiro.

Uma mínima local fica confirmada apenas depois de uma operação simulada posterior fechar acima dela. A janela operacional será aberta quando:

1. existir uma mínima local anterior confirmada;
2. a nova mínima local confirmada for maior que a anterior;
3. não houver operação financeira em andamento;
4. o modo cumprir seus requisitos normais de prontidão.

```text
mínima anterior  <  nova mínima confirmada  ->  abrir próxima oportunidade
```

A operação usada para confirmar a subida permanece somente na análise. A execução financeira começa no próximo sinal elegível, evitando usar informação futura.

## Ciclo de funcionamento
1. Ao habilitar a função, capturar o saldo de análise inicial do modo e iniciar/retomar a curva virtual.
2. Em **Analisando oportunidade**, manter as estratégias prontas sendo avaliadas e liquidar somente na contabilidade virtual.
3. Ao confirmar uma mínima maior que a anterior, mudar para **Oportunidade confirmada** e liberar a próxima operação elegível.
4. Em **Operando**, preservar fila única, locks, ACK, tentativas, ciclos, zero, payouts e liquidação existentes.
5. Capturar o saldo operacional na abertura da janela.
6. Após cada liquidação aceita, fechar a janela quando o saldo operacional atingir `saldo de abertura + ganho configurado`.
7. Não interromper uma operação aceita; a parada ocorre somente depois da liquidação completa.
8. Ao fechar, registrar saldo e horário, bloquear novas entradas e voltar automaticamente à análise contínua.
9. Stop Win/Stop Loss globais da sessão permanecem como trava superior de segurança e podem desligar o Bot inteiro.

## Dados e segurança
- Criar configuração por usuário e modo com: função ativa e ganho da janela operacional.
- Criar estado persistente por usuário e modo com: fase, saldo virtual, mínimas confirmadas, janela atual, saldos/horários de abertura e fechamento.
- Registrar operações virtuais da análise separadamente das operações financeiras, com vínculo à estratégia/mesa e idempotência por resultado.
- Demo e Real terão estados completamente isolados.
- No Real, manter exigência de acesso, chave, robô conectado e saldo recebido antes de abrir uma janela; conexão perdida impede novas entradas e não inventa saldo.
- O saldo virtual Real será apenas uma simulação matemática identificada como tal; nunca será apresentado como saldo da casa.
- Aplicar RLS e permissões apenas ao próprio usuário; nenhuma credencial ou padrão secreto de estratégia será exposto.
- Não reprocessar histórico nem alterar configurações existentes. A análise começa a partir da ativação da função.

## Motor
- Extrair/reutilizar a resolução canônica para que a trilha virtual e a financeira usem exatamente a mesma regra de aposta e payout.
- Manter estados de leitura/análise separados dos estados operacionais atuais, evitando que a escuta reserve `pending_stage`, `operation_id` ou slots financeiros.
- Adicionar um gate atômico antes da reserva Demo e antes da criação de payload/fila Real.
- Processar um único evento virtual por resultado/estratégia, com locks por usuário/modo e proteção contra retries.
- Ao desativar a função, não ligar nem desligar o Bot automaticamente e não cancelar operação aceita; apenas encerrar a automação após a liquidação pendente.

## Interface compartilhada
### Gestão
Adicionar a seção recolhível **Ativação por oportunidade** na gestão global:
- chave Ativar/Desativar;
- ganho desejado para encerrar cada janela;
- explicação curta da mínima maior que a anterior;
- revisão antes de salvar;
- bloqueio de edição enquanto houver operação aceita, seguindo a segurança já usada pelo painel.

### Visão geral
Quando ativa, exibir dois blocos inequívocos:
- **Saldo de análise (simulado):** saldo virtual contínuo, mínima anterior, mínima atual/candidata e estado da detecção;
- **Saldo operacional:** saldo na abertura, saldo atual durante a janela e saldo no fechamento da última janela. Fora da janela, fica congelado no último fechamento.

Estados visíveis: **Analisando oportunidade**, **Fundo em confirmação**, **Oportunidade confirmada**, **Operando**, **Meta da janela atingida**, **Pausado por limite** e **Erro**.

### Operações e gráfico
- Gráfico da análise contínua separado da banca/operações financeiras.
- Destacar apenas os trechos em que a janela operacional esteve aberta.
- Histórico resumido das janelas com abertura, fechamento, variação e motivo.
- Não misturar o saldo simulado com “hoje”, “desde reinício”, carteira Demo ou saldo Real.
- Aplicar a mesma nomenclatura e estados em `/autoroleta` e `/autoroleta-ia`.

## Validação
- Testes unitários da detecção: fundos iguais, menor, maior, empates, sequência curta e confirmação sem antecipação.
- Testes de estado: escuta → confirmação → operação → meta → escuta.
- Testes de paridade da liquidação virtual e financeira em 0–36, incluindo zero, tentativas e ciclos.
- Testes de concorrência/idempotência e garantia de que a análise não movimenta carteira nem cria fila Real.
- Testes de Stop Win/Stop Loss sobrepostos à janela.
- Typecheck, suíte completa, build e inspeção desktop/mobile autenticada nas duas rotas.

## Limite explícito
A “mínima maior” só pode ser reconhecida após uma subida posterior; portanto, a ativação ocorrerá no próximo sinal elegível após a confirmação, nunca retroativamente no ponto mínimo.
