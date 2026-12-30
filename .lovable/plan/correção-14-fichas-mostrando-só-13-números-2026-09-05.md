# Correção: 14 fichas mostrando só 13 números

## Causa confirmada

Na geração de "Números exatos + vizinhos", os vizinhos são pegos na ordem física da roda europeia (`WHEEL_ORDER`), que **inclui o 0**. Quando o zero cai dentro da janela de vizinhos de um dos números principais, ele é removido na linha `.filter(n => n !== 0)` — e ninguém repõe esse número.

Exemplo real do print: "Números 34 e 3 + 3 Vizinhos" (14 fichas).
Os vizinhos do 3 na roda física incluem o 0 (que fica a 2 posições do 3). O zero foi descartado, sobrando 13 números destacados na mesa.

A mesma lógica duplicada existe em dois lugares:
- `supabase/functions/roleta-signal/index.ts` (geração principal, edge function)
- `src/hooks/useRoletaGame.ts` (fallback local caso a função falhe)

## O que será corrigido

1. Em `getWheelNeighbors` (nos dois arquivos): ao caminhar para cada lado na roda, **pular o zero e continuar até a próxima casa**, garantindo sempre `count` vizinhos válidos de cada lado.
2. Remover a necessidade do `.filter(n => n !== 0)` para vizinhos (mantido apenas como segurança para os números principais, que já são sorteados entre 1–36).
3. Resultado: 14 fichas sempre mostram exatamente 14 números; 30 fichas, 30 números; e assim por diante — sem sobreposição e sem zero sumido.

## Escopo

- Somente a lógica de geração de números/vizinhos.
- Nenhuma mudança de layout, rotas, planos, checkout ou outras páginas.

## Detalhes técnicos

- Arquivos: `supabase/functions/roleta-signal/index.ts`, `src/hooks/useRoletaGame.ts`.
- Nova `getWheelNeighbors(n, count)`: loop por lado, avançando posições na `WHEEL_ORDER` e ignorando índice do 0 até completar `count` números por lado.
- Republicar a edge function `roleta-signal` e validar com typecheck/build.

## Validação

- Teste unitário rápido via script: gerar sinais para todas as quantidades de fichas (2, 4, 6, 10, 14, 18, 22, 26, 30) centenas de vezes e confirmar que `numbers.length === chips` em 100% dos casos, sem duplicatas e sem zero.
