# Ajuste do tamanho da visualização Race no mobile

## O que muda para o usuário

Na página `/roleta`, quando o usuário escolhe a visualização **Race**, a pista oval passa a caber inteira na largura da tela do celular sem precisar rolar para o lado. No desktop continua do mesmo jeito.

## Detalhes técnicos

Arquivo alterado: `src/components/roleta/RoletaRaceTrack.tsx`.

- Remover `min-w-[560px]` e `overflow-x-auto` do container externo.
- Tornar a pista 100% fluida (`w-full`) usando proporções flex em vez de larguras fixas.
- Reduzir fontes, paddings e gaps no mobile (classes `sm:` / `lg:`) para que os 37 números + setores centrais ainda sejam legíveis sem scroll.
- Manter o destaque dourado dos números do sinal e as cores vermelho/preto/verde da mesa.
- Preservar o formato oval e as faixas centrais (Jeu Zero, Voisins, Orphelins, Tiers).
- Nenhuma mudança na lógica de sinais, na Mesa, nos hooks ou em outras páginas.
