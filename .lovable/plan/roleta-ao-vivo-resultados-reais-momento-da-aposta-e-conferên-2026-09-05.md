# Roleta ao vivo: resultados reais, momento da aposta e conferência

Objetivo: usar os números que já chegam das mesas reais para alimentar a animação e o sinal, mostrar os últimos resultados na tela, dizer com clareza a partir de qual rodada apostar e conferir o resultado nas 3 rodadas seguintes.

## O que muda para o usuário

1. **Últimos resultados ao vivo (destaque)**
   Uma faixa fixa no topo da mesa selecionada com os últimos números que saíram (bolinhas vermelho/preto/verde), o mais recente primeiro, atualizando sozinho assim que a mesa entrega um novo número. Mostra também há quantos segundos saiu o último número.

2. **Animação alimentada por dados reais**
   Durante a análise, o terminal passa a citar os números reais da mesa (últimos resultados, cor dominante, dúzia/coluna mais quente) em vez de valores inventados, mantendo o mesmo ritmo e visual atuais.

3. **Instrução de quando apostar**
   Assim que o sinal aparece, um aviso claro: "Aposte a partir da PRÓXIMA rodada" com o último número que saiu como referência ("último resultado: 17 — entre na próxima girada"). Um indicador mostra em qual das 3 tentativas o usuário está (1/3, 2/3, 3/3).

4. **Conferência do resultado**
   As 3 rodadas seguintes ao sinal são acompanhadas automaticamente. Se algum número sair dentro do sinal, aparece uma confirmação de acerto ("GREEN") com o número destacado. Se não bater em nenhuma das 3, o painel simplesmente encerra o acompanhamento sem exibir mensagem de erro ou placar negativo.

5. **Mesa sem dados**
   Se a mesa escolhida ainda não tiver números chegando, a tela avisa que está aguardando os dados da mesa em vez de mostrar uma faixa vazia.

## Detalhes técnicos

- `useRoletaResults` passa a expor também o registro mais recente e o timestamp, para calcular "há X segundos" e detectar novos números.
- Novo hook `useSignalTracker`: guarda o id do último resultado no momento em que o sinal é emitido e observa os 3 inserts seguintes daquela mesa (via realtime já ativo), retornando `{ tentativa, resultados, hit }`. Reseta a cada novo sinal ou troca de mesa.
- Novo componente `RoletaLiveResults` (faixa de resultados) usado nos layouts mobile e desktop de `src/pages/Roleta.tsx`.
- Novo componente `RoletaSignalTracker` (aviso de entrada + tentativas + GREEN), renderizado abaixo do sinal em `RoletaWheel`.
- `RoletaHackingOverlay` recebe os últimos números reais por prop e injeta essas linhas no roteiro do terminal; se não houver dados, mantém o texto atual como fallback.
- Nenhuma mudança de banco: a tabela `roleta_resultados` e o realtime já estão em uso.
- Escopo restrito a `/roleta` e seus componentes; nada de outros produtos é alterado.
