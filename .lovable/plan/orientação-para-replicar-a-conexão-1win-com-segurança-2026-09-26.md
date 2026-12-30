# Orientação para replicar a conexão 1win com segurança

## Entrega
- Preparar um prompt pronto para colar no outro projeto, descrevendo login assíncrono, consulta de saldo, validação de resposta e isolamento do modo Demo.
- Corrigir a premissa de segurança: neste projeto, o navegador conversa com uma função protegida, mas essa função encaminha login e saldo ao VPS por HTTP e usa WS para apostas. Isso **não criptografa o trecho até o VPS**; HMAC autentica mensagens específicas, não protege a senha em trânsito.
- Orientar o outro projeto a não contornar o bloqueio de HTTP: primeiro disponibilizar HTTPS/WSS válido no VPS ou um túnel privado autenticado entre a função e o VPS, sem aceitar certificado inválido.

## Detalhes técnicos para o prompt
- Usuário autenticado envia e-mail e senha somente à função do servidor por HTTPS; a função não registra, devolve nem persiste a senha.
- A função inicia `POST /login?async=true` com JSON `{email,password}`; recebe `job_id`, consulta `GET /login/{job_id}` enquanto estiver pendente e só marca a conta conectada depois de `status=done` e `GET /balance?email=...` confirmar `{ok:true,balance:<número>}` em BRL decimal não negativo.
- Chave da API fica exclusivamente no servidor; evitar chave na URL quando o serviço aceitar cabeçalho, e proteger logs/proxy. Conferir saldo de novo ao ativar Real e antes de cada aposta; nunca inventar saldo nem usá-lo para deduzir resultado.
- Demo continua independente e disponível sem VPS. Incluir critérios de teste sem aposta real e resposta segura quando o VPS não fornecer transporte protegido.

Nenhuma alteração na aplicação ou no VPS será feita para elaborar esta orientação.
