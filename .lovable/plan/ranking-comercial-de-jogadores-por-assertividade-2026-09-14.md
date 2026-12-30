# Ranking comercial de jogadores por assertividade

## Objetivo
Transformar a área de ranking em uma prova social pronta para divulgação, com visual editorial premium, dados reais, privacidade dos jogadores e detalhamento ao clicar em cada posição.

## 1. Ranking com aparência comercial
- Redesenhar o bloco como uma composição editorial escura, usando a direção escolhida: fundo carvão, verde de resultado e dourado no pódio.
- Aplicar Space Grotesk nos títulos e números de destaque, com DM Sans nos textos de apoio, sem alterar a identidade das outras páginas.
- Dar destaque maior ao primeiro colocado e manter os demais em linhas elegantes, fáceis de capturar em print no celular e no computador.
- Ordenar por **maior assertividade**; desempatar por mais WINS e depois por maior volume de operações concluídas.
- Manter a exigência atual de pelo menos 5 operações e atividade nos últimos 30 dias.
- Exibir posição, identidade protegida, assertividade, WINS, operações concluídas e ganho simulado com a ficha selecionada.
- Usar textos de credibilidade como “Resultados reais registrados pelo sistema”, sem promessas de ganho.

## 2. Privacidade
- Criar uma máscara única para todas as aparições no ranking e no detalhe.
- Nome: mostrar apenas o primeiro nome e a inicial seguinte, por exemplo `Roberto J.`.
- Telefone: ocultar o miolo, por exemplo `(11) 9****-2020`.
- Quando só existir telefone, usar apenas a versão protegida; nunca mostrar UUID ou dado completo como alternativa pública.

## 3. Tipos de apostas mais usados
- Adicionar ao bloco comercial um ranking de modalidades ordenado por quantidade real de operações.
- Mostrar nome amigável, participação no total, quantidade de WINS e assertividade.
- Usar barras horizontais compactas para leitura imediata em prints.
- Manter o detalhamento por modalidade já existente, adaptando-o ao novo visual e sem referências a abandonos.

## 4. Detalhe do jogador ao clicar
- Cada posição será clicável e abrirá um card/modal comercial do jogador.
- Cabeçalho com posição, identidade protegida e selo de dados reais.
- Métricas: assertividade, WINS, operações concluídas, ganho simulado, retorno e ROI com o valor de ficha selecionado na tela.
- Gráfico de evolução dos últimos 30 dias, baseado apenas nas operações daquele jogador, mostrando a trajetória da assertividade e o ganho acumulado simulado.
- Resumo das modalidades mais usadas pelo jogador, com volume, WINS e taxa de acerto.
- Layout sem rolagem lateral, com conteúdo adaptado para celular e computador.

## 5. Regra de resultados
- Remover da apresentação todos os textos, cartões, colunas, séries de gráfico e detalhes de **abandonos**.
- Manter WINS e perdas necessárias para a taxa real de assertividade, conforme a escolha feita.
- WINS recuperados pela auditoria continuam contabilizados como WINS pela regra atual, mas não recebem rótulo de “abandonado”.
- Não apagar nem alterar os registros existentes no banco.

## Escopo técnico
- Concentrar a mudança em `src/components/admin/RoletaAssertividade.tsx`, extraindo pequenos componentes auxiliares somente se isso melhorar a manutenção.
- Usar os dados já carregados de `roleta_signal_history` e a simulação existente de `roletaProfitSim`; nenhuma tabela, função ou regra de acesso será alterada.
- Adicionar as fontes escolhidas de forma local e isolada ao ranking, sem trocar a tipografia global do projeto.
- Não alterar Roleta do cliente, Aviator, Mines, BacBo, login, licenças, pagamentos, rotas ou estrutura principal.

## Validação
- Conferir ordenação, máscaras de privacidade e números do ranking com dados reais.
- Abrir os detalhes dos cinco jogadores e validar gráfico, ganhos, modalidades e troca do valor da ficha.
- Confirmar que “abandono/abandonado” não aparece em nenhum ponto da área de Assertividade.
- Validar visualmente em celular e computador, incluindo ausência de cortes e rolagem lateral.
- Rodar os testes relevantes e confirmar o build sem erros.
- Não publicar.
