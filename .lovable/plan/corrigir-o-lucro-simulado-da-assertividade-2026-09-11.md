# Corrigir o lucro simulado da assertividade

## O que está acontecendo

Verifiquei no banco: o cálculo por jogada da dúzia/coluna seca já está certo — com ficha de R$25 o Green rende R$50 líquidos em qualquer tentativa (1ª, 2ª ou 3ª), e o Red custa R$118,75.

O erro está em **quais jogadas entram na simulação**:

- O card mostra 176 Greens (118 confirmados + 4 auditados + 54 que foram abandonadas mas teriam ganhado).
- A simulação de lucro usa só 122 Greens, porque ignora todas as jogadas abandonadas.
- E ainda conta 7 jogadas pendentes (sem resultado) como perda.

Por isso o valor exibido não bate com a conta simples: 176 x 50 - 27 x 118,75.

## Correção

Alinhar a simulação ao que o card mostra:

- Contar como Green: jogadas com resultado green e jogadas abandonadas cuja auditoria deu green.
- Contar como Red: apenas as jogadas realmente perdidas (as pendentes deixam de entrar como perda).
- Aplicar a mesma regra no card resumo, no modal de detalhe e no gráfico, para que contagem e dinheiro sempre venham do mesmo conjunto.

Resultado esperado na dúzia/coluna seca com ficha de R$25: 176 Greens = R$8.800 de lucro, 27 Reds = R$3.206,25 de prejuízo, saldo positivo de R$5.593,75.

## Detalhes técnicos

- `src/components/admin/RoletaAssertividade.tsx`: o `toSim` passa a derivar o resultado de `result` ou, quando `status = 'abandonada'`, de `audit_result`; jogadas sem resultado decidido (`pendente` sem auditoria) são excluídas da simulação em vez de viram red.
- Mesma regra aplicada em `RoletaHistoryPanel.tsx` (visão do usuário) para manter consistência.
- `src/lib/roletaProfitSim.ts`: sem mudança de fórmula — os perfis de dúzia/coluna seca (1x/1,5x/2,25x, retorno 3x) já produzem +2 fichas líquidas por Green.
- Testes em `src/test/roletaProfitSim.test.ts`: adicionar caso que valida 176 Greens / 27 Reds com ficha R$25 = +R$5.593,75.
- Nada de publicação, migrations ou alteração em pagamentos/licenças.
