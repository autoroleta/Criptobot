# Corrigir operações presas e seleção do gerador

## Objetivo
Resolver os dois bugs recorrentes do modo demo e impedir a ativação do gerador automático sem mesas, sem alterar pagamentos, gales, ciclos, carteira ou regras de liquidação.

## Implementação

### 1. Encerramento correto no histórico
- Fazer o evento `estrategia_descartada` herdar o `operation_id` do `loss_completo` que provocou o descarte.
- No agrupador do histórico, reconciliar eventos terminais pelo par estratégia + mesa quando o identificador vier ausente ou divergente.
- Tratar `estrategia_descartada` como término com resultado **Perdeu**, preservando o prejuízo já calculado no `loss_completo`.
- Mostrar esse encerramento na linha do tempo com linguagem simples.
- Adicionar testes para identificador igual, ausente e divergente.

### 2. Giros nunca bloqueados e recuperação em 3 minutos
- Manter cada estratégia em um bloco isolado de erro dentro do processamento de cada giro.
- Garantir que qualquer falha gere atividade `erro` e nunca reverta a inserção do giro do catalogador.
- Antes de processar o giro atual, verificar operações demo ativas de outras mesas sem resultado há mais de 3 minutos.
- Para cada operação vencida, gravar `cancelada` com o `operation_id` correto e a mensagem “Mesa sem resposta — operação cancelada automaticamente”, depois limpar somente o estado pendente.
- Isolar também cada cancelamento, para uma falha não afetar os demais nem o giro recebido.
- Validar por consultas e testes transacionais que a Mega Roulette aceita e liquida o próximo giro, e que uma mesa silenciosa é cancelada sem mexer na banca ou no placar.

### 3. Seleção obrigatória de mesas no gerador
- Ao tentar ligar sem mesas, abrir a área de seleção dentro do card do Gerador automático e destacá-la.
- Levar o usuário à aba **Minhas estratégias**, rolar até o card e mostrar “Selecione as mesas para o gerador automático”.
- Manter o botão de confirmação desabilitado até existir pelo menos uma mesa.
- Quando já houver mesas configuradas, ativar diretamente como hoje.
- Organizar a seleção e os botões em uma coluna adequada para celular.

## Validação
- Testes do agrupador para `loss_completo` + `estrategia_descartada`.
- Teste transacional do banco para isolamento de erro, liquidação do próximo giro e cancelamento após 3 minutos.
- Teste da ativação do gerador com e sem mesas.
- Conferência visual e funcional em celular, além dos testes e da compilação existentes.
