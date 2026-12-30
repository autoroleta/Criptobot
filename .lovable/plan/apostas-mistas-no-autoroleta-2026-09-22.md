# Apostas mistas no AutoRoleta

## Objetivo
Permitir selecionar, salvar, gerar, executar e relatar apostas externas e números exatos dentro da mesma estratégia.

## Implementação
- Adicionar o tipo **Mista** sem alterar estratégias existentes.
- Liberar números e áreas externas simultaneamente na mesa, mantendo cada seleção como uma aposta independente.
- Atualizar resumos, exposição, biblioteca e relatório para mostrar exatamente as apostas escolhidas.
- Adaptar o gerador automático e a execução no banco para reconhecer e liquidar combinações mistas com os pagamentos atuais de cada aposta.
- Preservar integralmente as regras atuais de tentativas, recomeços, proteção no zero e liquidação.

## Validação
- Cobrir compatibilidade, rótulos e seleção mista com testes.
- Validar criação, salvamento e apresentação no computador e celular.
