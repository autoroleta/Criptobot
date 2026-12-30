# Estratégias da Comunidade

## O que será criado
- Nova seção no menu lateral: **Estratégias da Comunidade**, com cards (nome, criador, "Criada por usuário da comunidade", operações analisadas, % histórico de acerto quando houver dados suficientes, última atualização, quantos adicionaram, favorito, "Ver estratégia") e o aviso "Resultados passados não garantem resultados futuros."
- Filtros: Todas, Mais utilizadas, Mais recentes, Favoritas; e por mesa, provedor e tipo. Sem ranking por lucro e sem termos como "garantida", "melhor", "recomendada".
- Página de detalhes com configuração completa (tipo, mesas, condições de entrada, entradas, gales/ciclos, gestão), desempenho (operações, wins, losses, % acerto, maior sequência de losses), datas, o bloco "Sobre esta estratégia" e o botão **Adicionar às minhas estratégias**.
- Importação: cria uma cópia independente na conta do usuário, sempre desligada, abre em "Estratégias" e mostra "Estratégia adicionada com sucesso. Revise as configurações antes de ativar."
- Para criadores autorizados: opção "Compartilhar com a comunidade" (Privada / Pública) na edição da estratégia, com checkbox obrigatório e botão **Publicar estratégia**; entra como "aguardando análise".
- Admin: nova aba **Estratégias da Comunidade** (aprovar, rejeitar, ocultar, desativar, remover, visualizar) e área **Criadores da Comunidade** (nome, e-mail, nº publicadas, ativar/desativar permissão).

## Detalhes técnicos
- Tabelas novas: `community_strategy_creators`, `community_strategies` (referencia `iautobet_strategies`, guarda snapshot congelado da config no momento da aprovação + status draft/pending_review/published/rejected/disabled), `community_strategy_favorites`, `community_strategy_imports`, `community_strategy_views`.
- Métricas de desempenho calculadas no servidor a partir de `iautobet_strategy_executions` do criador (somente leitura); contadores mantidos por funções do servidor, nunca editáveis pelo usuário.
- RLS: só criadores ativos publicam a própria estratégia; status só muda via função de admin; publicado visível a usuários logados; importação via função segura que copia o snapshot para uma nova estratégia desligada (sem vínculo de atualização).
- Remover da comunidade não apaga a estratégia original nem as cópias.
- Nenhuma alteração em betsvc, login 1win, execução, catalogadores, VPS, WebSocket ou filas.

## Validação
- Testes: usuário comum não publica; importação gera cópia desligada; alterar a original não altera a cópia.
- Conferir telas no computador e celular.
