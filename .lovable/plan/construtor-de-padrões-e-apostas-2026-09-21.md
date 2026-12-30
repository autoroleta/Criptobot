# Construtor de padrões e apostas

## Objetivo
Separar claramente o que o AutoRoleta deve reconhecer nos resultados e onde deve apostar quando a leitura for confirmada.

## O que será construído
- Adicionar um painel **Padrão montado** logo após a mesa, mostrando visualmente cada condição escolhida.
- Permitir três leituras: **Repetição**, **Ausência** e **Sequência exata**.
- Permitir misturar várias regiões e números no mesmo padrão, sem perder seleções anteriores ao clicar na mesa.
- Adicionar um painel separado **Apostar em**, também ligado à mesa, para escolher uma ou várias regiões de entrada.
- Mostrar um resumo final simples no formato **Quando acontecer... → Apostar em...**.
- Permitir remover condições individualmente e limpar apenas a leitura ou apenas a entrada.
- Persistir leitura, regiões, sequência e aposta escolhida ao sair e voltar.

## Regras de interação
- **Repetição:** define quantas vezes a combinação deve se repetir.
- **Ausência:** define há quantas rodadas a combinação não pode aparecer.
- **Sequência exata:** guarda os cliques na ordem escolhida e permite reorganizar/remover itens.
- A mesma mesa alternará entre os modos **Montar leitura** e **Escolher aposta**, deixando sempre claro onde cada clique será aplicado.
- A automação só poderá ser ativada quando existir uma leitura e pelo menos uma aposta de destino.

## Detalhes técnicos
- Evoluir o estado salvo da estratégia sem apagar escolhas já existentes.
- Representar regiões e números por identificadores estáveis, com rótulos e cobertura numérica derivados da mesa.
- Manter as regras atuais de ficha, gales, ciclos, proteção no zero, conexão e relatório sem alterações.
- Validar seleção, persistência e adaptação para computador e celular no preview.
