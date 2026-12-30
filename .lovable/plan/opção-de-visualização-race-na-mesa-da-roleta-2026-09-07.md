# Opção de visualização "Race" na mesa da roleta

## O que muda para o usuário

Logo acima da mesa (na página /roleta) aparece um seletor pequeno com duas opções: **Mesa** e **Race**.

- **Mesa**: exatamente a tabela de números que já existe hoje (padrão, nada muda).
- **Race**: mostra a pista oval no estilo da imagem enviada — números na ordem física da roleta europeia, em duas fileiras curvas, com as faixas centrais **Serie 5/8**, **Orphelins**, **Serie 0/2/3** e **Zero Spiel**, e o zero verde no canto direito.

Os números indicados pelo sinal ficam destacados igual hoje (borda dourada e brilho), tanto na Mesa quanto na Race. A escolha do usuário fica salva no navegador, então ele volta na visualização que preferiu.

O visual segue o padrão do app: cartão escuro, vermelho/preto nos números, verde para o zero, dourado para os destaques, com bordas arredondadas formando o oval. Em telas pequenas a pista encolhe proporcionalmente sem quebrar o layout de uma tela só.

## Detalhes técnicos

Arquivo alterado: `src/components/roleta/RoletaWheel.tsx` (mais um componente novo `src/components/roleta/RoletaRaceTrack.tsx`).

- Novo componente `RoletaRaceTrack` recebe `highlighted: Set<number>` e renderiza:
  - fileira superior: 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3
  - laterais esquerda (10 / 23) e direita (26 / 0)
  - fileira inferior: 8, 30, 11, 36, 13, 27, 6, 34, 17, 25, 2, 21, 4, 19, 15, 32
  - faixas centrais: Serie 5/8, Orphelins, Serie 0/2/3, Zero Spiel (largura proporcional aos números que cobrem).
- Construído com flex/grid + `rounded-full` nas pontas para o formato de pista; sem SVG, para herdar as classes de destaque já usadas (`numCellClass`).
- `RoletaWheel` ganha estado local `tableView: 'mesa' | 'race'` persistido em `localStorage` (`roleta_table_view`), com dois botões no mesmo estilo dos seletores colapsáveis existentes.
- Nenhuma mudança em lógica de sinal, hooks, edge functions ou outras páginas.
