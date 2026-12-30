# Guia para replicar a ponte de API da VPS em outro projeto

## Objetivo
Entregar um guia completo (documento) explicando como a conexão com a API da VPS funciona neste projeto, para você replicar em outro projeto Lovable — sem nunca expor o valor do token.

## O que a ponte usa (já confirmado)
- Segredos guardados com segurança no projeto: `IAUTOBET_VPS_URL` (endereço da API na VPS) e `IAUTOBET_VPS_SECRET` (chave compartilhada usada para assinar cada chamada). Os valores nunca são revelados por mim.
- Cada chamada envia um `POST` com corpo JSON e o cabeçalho `x-iaroleta-signature`, contendo HMAC-SHA256 do corpo exato, calculado com a chave compartilhada. A VPS recalcula a assinatura e compara antes de responder.
- Timeout de 20s por chamada e comportamento "fail-closed": sem a chave configurada, a integração responde "não configurado" em vez de tentar sem segurança.

## O que será feito
1. Escrever um guia de replicação (documento em português, salvo em Arquivos) contendo:
   - Como a autenticação por HMAC funciona (conceito, formato do cabeçalho, por que assinar o corpo inteiro).
   - Passo a passo no outro projeto: cadastrar `IAUTOBET_VPS_URL` e `IAUTOBET_VPS_SECRET` no cofre de segredos daquele projeto (você mesmo cola o valor da chave — eu não consigo copiá-lo; se não tiver mais o valor, geramos um novo e atualizamos a VPS para aceitar os dois ou substituir).
   - Exemplo de função de assinatura e chamada (Web Crypto/HMAC-SHA256, timeout, tratamento de erro), adaptável a qualquer backend.
   - Regras de segurança: chave só em segredo do servidor, nunca em código, query string ou navegador; HTTPS obrigatório; comparação em tempo constante na VPS; nunca registrar a chave em logs.
   - Checklist de teste: chamada válida assinada, corpo alterado (deve falhar), chave ausente (deve falhar) e timeout.
2. No chat, resumo curto do funcionamento e o que você precisa fazer no outro projeto (colar a mesma chave no cofre de segredos lá).

## O que NÃO será feito
- Nenhuma alteração no OperAI, na VPS ou nas apostas; nenhum valor de chave exibido em chat, documento ou log.
