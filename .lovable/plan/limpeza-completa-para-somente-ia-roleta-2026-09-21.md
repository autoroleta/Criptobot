# Limpeza completa para somente IA Roleta

## Objetivo
Transformar o projeto em um produto único da IA Roleta, mantendo `/roleta` e as áreas necessárias ao seu funcionamento, e removendo permanentemente Mines e Aviator.

## O que será mantido
- Jogo e geração de sinais da Roleta em `/roleta`.
- Automato, catalogador, histórico, desempenho e auditoria da Roleta.
- Acesso, licenças, pagamentos, suporte, comunidade e ofertas da Roleta.
- Administração focada somente na Roleta.
- Rastreamento, Telegram e mensagens que pertencem à Roleta.

## O que será removido
- Rotas, páginas, componentes, hooks, imagens e estilos exclusivos de Mines e Aviator.
- Opções e painéis de Mines/Aviator no admin, funis, mensagens e análises.
- Funções online e webhooks exclusivos desses dois produtos.
- Tabelas e dados históricos exclusivos de Mines/Aviator, conforme solicitado.
- Segredos exclusivos desses produtos quando não houver uso compartilhado.

## Comportamento das rotas
- `/` encaminhará para `/roleta`.
- URLs antigas de Mines e Aviator encaminharão para `/roleta`, sem telas quebradas.
- As rotas auxiliares da Roleta continuarão disponíveis.

## Etapas técnicas
1. Simplificar o roteamento e remover todas as importações dos produtos antigos.
2. Tornar o painel administrativo exclusivamente Roleta e ajustar relatórios compartilhados.
3. Apagar arquivos exclusivos e limpar referências remanescentes em arquivos compartilhados.
4. Criar uma migração segura para apagar tabelas, políticas, gatilhos e dados exclusivos de Mines/Aviator, sem tocar nos dados da Roleta.
5. Remover as funções online exclusivas e revisar segredos órfãos.
6. Validar compilação, testes, `/roleta`, Automato, admin e redirecionamentos em computador e celular.

## Segurança da limpeza
Antes de apagar qualquer item compartilhado, seus usos serão conferidos. Estruturas genéricas que ainda sustentam a Roleta serão convertidas para Roleta em vez de removidas.
