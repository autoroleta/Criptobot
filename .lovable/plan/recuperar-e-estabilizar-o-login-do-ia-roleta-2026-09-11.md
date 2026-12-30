# Recuperar e estabilizar o login do IA Roleta

## Diagnóstico confirmado
- Às 01:46 UTC, tentativas reais em `iaroleta.com` falharam ao renovar sessões com erros 500 e 504 após cerca de 10 segundos.
- O serviço de autenticação registrou perda de conexão com o banco; o banco também registrou consultas canceladas, timeouts, conexões interrompidas e atraso em tarefas internas.
- A página publicada continua disponível, mas o serviço que valida sessões está intermitente. Por isso, usuários com dados corretos podem não entrar ou podem receber uma mensagem enganosa de credenciais inválidas.
- O código atual já separa a criação da sessão da consulta de licença, porém ainda depende desse serviço para autenticar e renovar sessões.

## Recuperação imediata
1. Reiniciar controladamente o backend hospedado para restabelecer as conexões entre autenticação e banco.
2. Aguardar autenticação, banco e uma consulta simples responderem sem timeout.
3. Confirmar que uma falha temporária nunca é apresentada como “telefone ou senha errados”.

## Estabilização do fluxo
1. Revisar a renovação automática da sessão para impedir chamadas concorrentes, loops e rejeições não tratadas durante oscilações.
2. Manter o login concluído assim que uma sessão válida existir; licença, histórico, nível e trial continuam carregando separadamente.
3. Preservar a sessão local válida durante falhas transitórias, com nova tentativa limitada quando o serviço voltar.
4. Manter compatibilidade com contas atuais e antigas por telefone, sem multiplicar tentativas nem alterar credenciais.

## Validação e entrega
- Testar entrada, renovação de sessão e reabertura da página em celular.
- Testar senha incorreta, serviço indisponível e clique repetido, verificando mensagens distintas.
- Confirmar licença, histórico e nível após o login.
- Validar tipos, build, erros do navegador e logs do serviço.
- Publicar somente a correção necessária após os testes e confirmar o funcionamento em `iaroleta.com`.

## Limites
- Não alterar contas, senhas, licenças, histórico, trial ou dados de compradores.
- Não alterar Cakto, Stripe, preços, idiomas, páginas comerciais ou outros jogos.
