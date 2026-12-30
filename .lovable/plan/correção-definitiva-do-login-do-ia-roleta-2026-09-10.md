# Correção definitiva do login do IA Roleta

## Diagnóstico confirmado
- O navegador recebeu `Failed to fetch` e `AuthRetryableFetchError` durante o login, além de `AbortError` na renovação da sessão.
- A função de teste grátis registrou erro **522 de conexão com o serviço de dados** no mesmo período.
- O painel de saúde responde agora, mas a leitura direta e as métricas continuam intermitentes; portanto, o erro exibido como “senha incorreta” não prova credencial inválida.
- O login atual ainda depende de uma segunda função para localizar contas antigas e pode encadear novas chamadas justamente durante a instabilidade.

## Implementação
1. **Restabelecer o serviço de acesso**
   - Reiniciar o backend hospedado e aguardar a confirmação de saúde de autenticação e dados.
   - Confirmar, sem expor informações pessoais, que a conta do telefone informado existe em uma das variações históricas aceitas.

2. **Tornar o login resiliente sem alterar contas**
   - Centralizar a resolução segura das variações de telefone em uma única chamada protegida.
   - Separar definitivamente três resultados: credenciais inválidas, indisponibilidade temporária e excesso de tentativas.
   - Aplicar poucas retentativas automáticas apenas para falhas transitórias, com limite total curto e sem chamadas paralelas ou loop infinito.
   - Encerrar o botão de carregamento em todos os caminhos de erro.

3. **Desacoplar acesso de licença e teste grátis**
   - Considerar o login concluído assim que a sessão for criada.
   - Consultar licença, vínculo e teste grátis depois, com tempo limite independente, sem bloquear nem desfazer a sessão.
   - Preservar integralmente licenças, trial, pagamentos, senhas e cadastros atuais.

4. **Corrigir a recuperação de sessão**
   - Tratar falhas transitórias de renovação sem rejeição não capturada ou tela vazia.
   - Manter a sessão válida existente e oferecer nova tentativa quando a rede voltar, sem apagar dados locais do cliente.

## Validação antes de publicar
- Testar login de conta atual e de conta histórica por telefone em celular.
- Testar senha errada, serviço temporariamente indisponível, sessão expirada e envio repetido do botão.
- Confirmar que licença vitalícia/mensal aparece após entrar e que usuário em trial continua acessando normalmente.
- Executar verificação de tipos, build, logs e fluxo completo no preview.
- Publicar a correção somente após esses testes e confirmar o acesso em `iaroleta.com`.
- Não alterar Cakto, Stripe, preços, idiomas, páginas comerciais ou dados de compradores.
