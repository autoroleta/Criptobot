# Escolha do tipo de aposta no AutoRoleta

## Objetivo
Permitir que o usuário escolha entre **Apostas externas** e **Números exatos**. A escolha principal vale para a criação e edição das estratégias manuais; o gerador automático possui uma escolha independente. O tipo escolhido determina tanto os alvos disponíveis quanto as estratégias geradas.

## Experiência do usuário
- Adicionar um seletor geral compacto, visível em **Criar estratégia**, com duas opções: **Apostas externas** e **Números exatos**.
- Em **Apostas externas**, a etapa Entrada permite somente vermelho/preto, par/ímpar, baixo/alto, dúzias e colunas. Cada área permanece uma aposta única com seu pagamento próprio.
- Em **Números exatos**, a etapa Entrada permite somente números individuais de 0 a 36 e mostra a lista selecionada.
- Ao trocar o tipo, limpar entradas incompatíveis após uma confirmação simples, evitando combinações inválidas.
- Mostrar o tipo nos resumos, na revisão e na biblioteca de estratégias.
- No painel **Gerador automático**, adicionar um seletor próprio de tipo. Cada mesa do gerador grava e exibe o tipo selecionado.

## Geração e execução
- Persistir o tipo em cada estratégia e em cada configuração do gerador, preservando estratégias antigas como **Números exatos**, que é o comportamento atual.
- Para **Números exatos**, manter a análise por cruzamento de regiões e transformar os números encontrados em apostas individuais.
- Para **Apostas externas**, analisar todas as famílias disponíveis e gerar alvos externos inteiros; não converter a área em fichas por número.
- Gerar padrões de leitura coerentes com o alvo encontrado e manter a substituição automática após perda usando o mesmo tipo do gerador.
- Manter intactas as regras atuais de gales, ciclos, banca, prioridade e operação única.

## Relatório
- Exibir **Aposta externa: Vermelho / 2ª dúzia / etc.** ou **Aposta feita em números exatos: 1, 3, 5...**, conforme a estratégia.
- O placar, agrupamento e detalhes técnicos continuam iguais.

## Compatibilidade e validação
- Criar uma migração nova para os campos de tipo e atualizar a função do gerador sem alterar migrações antigas.
- Atualizar os contratos de leitura e gravação usados pela tela.
- Cobrir com testes a filtragem de alvos, a conversão para números exatos, a geração externa, a compatibilidade das estratégias existentes e o texto do relatório.
- Validar criação, edição, salvamento, ativação, geração automática, substituição após perda, relatório, desktop e celular; executar todos os testes existentes.
