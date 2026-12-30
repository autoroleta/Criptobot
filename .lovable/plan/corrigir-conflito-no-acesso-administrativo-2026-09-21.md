# Corrigir conflito no acesso administrativo

## Objetivo
Evitar que um administrador já configurado receba erro 409 e tela em branco ao entrar novamente.

## Implementação
- Tornar `bootstrap-admin` idempotente para o próprio administrador: se a permissão já pertencer ao usuário autenticado autorizado, responder sucesso com `already_active`.
- Manter o bloqueio 409 caso exista um administrador diferente, preservando a proteção do acesso inicial.
- No login, tratar `already_active` como login normal e continuar para o painel.
- Não alterar contas, senhas, permissões ou outras regras administrativas.

## Validação
- Testar a função autenticada com o administrador atual e confirmar resposta 200.
- Abrir o login administrativo, entrar novamente e confirmar que o painel abre sem tela em branco.
- Rodar testes e verificar a compilação.
