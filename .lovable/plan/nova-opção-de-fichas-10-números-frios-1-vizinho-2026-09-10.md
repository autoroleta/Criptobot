# Nova opção de fichas: 10 números frios + 1 vizinho

## O que muda para o usuário

Na lista "Com quantas fichas quer jogar?" entra uma opção nova, ao lado das atuais (a de 30 fichas continua exatamente como está):

- Círculo: 30
- Título: "10 nºs + 1 vizinho"
- Descrição: "Os 10 números que menos saíram nas últimas 100 rodadas"

Ao jogar com ela, o sinal traz sempre 30 casas na mesa, sem repetir casa.

## Regra de escolha

1. Olha as últimas 100 rodadas reais da mesa selecionada e ordena os números de 1 a 36 do que menos saiu para o que mais saiu (empate: quem está há mais tempo sem sair vem primeiro; quem nunca saiu vem no topo).
2. Percorre essa lista escolhendo números frios, mas só aceita um número se ele e seus 2 vizinhos (um de cada lado, na ordem física da roda) ainda não estiverem ocupados — assim nenhuma casa se sobrepõe.
3. Para ao completar 10 números escolhidos, resultando em 30 casas exatas.
4. Se, por falta de espaço na roda, não fechar 10 grupos, completa com os próximos números frios ainda livres até chegar a 30 casas.

O rótulo do sinal fica no padrão atual, por exemplo: "10 números frios + 1 vizinho".

## Escopo

- Só a lista de fichas e a geração desse sinal específico.
- Não altera as outras quantidades de fichas, os outros tipos de análise, IA Neural/IA de Ausência, BacBo, licenças, planos, checkout, idiomas ou qualquer outra página.
- Regras de bloqueio por plano: a opção nova segue o mesmo tratamento das opções de 30 (liberada em qualquer plano pago; no modo grátis continua valendo só a ficha liberada atual).

## Detalhes técnicos

- `src/hooks/useRoletaGame.ts`: `CHIP_OPTIONS` ganha o identificador `'frios30'`; `ChipCount` passa a ser `number | 'frios30'`. Onde hoje se usa `chipCount` como número (gravação no histórico, chamada da edge function), o valor `'frios30'` é convertido para `30`, e a variante é passada à análise como parâmetro extra.
- `src/lib/roletaAnalysis.ts`: nova função `buildColdNeighborsSignal(history)` implementando a regra acima (ranking frio + seleção sem sobreposição usando `WHEEL_ORDER`), chamada por `buildSignalFromHistory` quando a variante for `frios30`. Confiança segue a fórmula atual por cobertura.
- `src/components/roleta/RoletaWheel.tsx`: entrada em `CHIP_DESC` para a nova opção, exibição do "30" no círculo, `chipLockReason` tratando `'frios30'` como 30.
- Fallback: se o histórico da mesa tiver menos de 5 resultados, cai no comportamento atual de vizinhos (nenhuma mudança na edge function `roleta-signal`).
- Validação: typecheck, build e teste rápido gerando o sinal várias vezes conferindo 30 casas distintas.
