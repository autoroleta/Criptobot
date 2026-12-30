# Feed comercial de operações do AutoRoleta

## Objetivo
Transformar o feed atual em um histórico de operações completas, fácil de entender em poucos segundos, sem alterar motor, regras, mensagens gravadas, hooks ou banco.

## O que será feito

### 1. Agrupamento puro e testado
- Criar um utilitário que normalize os eventos demo e real e monte operações por estratégia e mesa, em ordem cronológica.
- Uma operação começa na primeira entrada e reúne tentativas, recomeços e eventos técnicos relacionados.
- Resultado positivo encerra como **Ganhou**.
- Uma perda seguida de nova tentativa ou recomeço permanece na mesma operação; somente a perda final encerra como **Perdeu**.
- Operações sem encerramento ficam como **Em andamento** e aparecem primeiro.
- Eventos externos a uma operação alimentam apenas a situação atual do robô.
- Somar lucro/prejuízo de todas as tentativas da operação, usando o saldo final disponível.
- Cobrir com testes: vitória após tentativas, perda após recomeço, operação aberta, eventos soltos, cálculo do placar e ordenação.

### 2. Componente visual compartilhado
- Criar uma apresentação reutilizável para demo e real com:
  - situação atual do robô em uma linha fixa;
  - placar do dia: operações, acertos, taxa e resultado;
  - filtros **Todas**, **Ganhou**, **Perdeu**, **Em andamento**;
  - seleção de estratégia;
  - um card por operação, com status, frase humana, mesa, horário, valor total, saldo e linha do tempo das tentativas/recomeços;
  - **Ver detalhes** recolhível contendo as mensagens técnicas originais.
- Manter a operação aberta no topo e aplicar transição suave respeitando redução de movimento.
- Usar o mesmo componente dentro da aba Operar e do relatório do modo real.

### 3. Integração sem mudar comportamento
- No demo, associar nomes pelo `strategy_id` já disponível.
- No real, combinar a atividade e as execuções já entregues pelos hooks. Como o relatório real atual não expõe `strategy_id`, agrupar por mesa e identificar a estratégia como **Estratégia ativa** quando o nome não puder ser determinado com segurança.
- Substituir somente a lista visual atual; nenhum acionamento, liquidação, gale, ciclo, persistência ou mensagem de origem será modificado.

## Regras de apresentação
- O nível principal usará apenas **Ganhou**, **Perdeu**, **Em andamento**, **Tentativa** e **Recomeço**.
- Termos técnicos permanecerão exclusivamente dentro de **Ver detalhes**.
- Cards leves, sem bordas pesadas, com valor abaixo da frase no celular e ao lado no computador.
- Textos com pelo menos 12px e cores semânticas do tema neon existente.

## Validação
- Executar os novos testes do agrupador e toda a suíte existente.
- Validar demo e real no navegador, incluindo placar, filtros, detalhes, atualização visual e estado vazio.
- Conferir desktop e celular sem sobreposição ou rolagem horizontal.
