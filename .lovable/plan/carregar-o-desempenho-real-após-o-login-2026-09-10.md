# Carregar o desempenho real após o login

## O que está acontecendo

A conta 34988396676 tem 224 jogadas gravadas (76 já concluídas: 67 green, 11 red) e licença vitalícia ativa, corretamente ligada ao login. Os dados existem e as permissões de leitura estão corretas.

O problema está no momento em que o app busca esse histórico: ele consulta o desempenho uma única vez, logo que a tela abre. Fora do ambiente Lovable, nesse instante a sessão ainda não terminou de ser restaurada — ou o usuário ainda vai digitar telefone e senha. Como não há nova busca depois que a sessão fica pronta, a tela continua mostrando apenas o que estiver salvo no próprio aparelho (nada, num navegador novo). Daí o desempenho vazio e o nível errado.

## O que será feito

- Buscar o histórico assim que a sessão ficar disponível, e não apenas na abertura da tela: passar a acompanhar as mudanças de login/logout e recarregar o desempenho quando o usuário entrar.
- Ao trocar de conta ou sair, limpar o desempenho mostrado, para nunca exibir dados de outra conta.
- Manter a cópia local do aparelho apenas como exibição rápida; o banco continua sendo a fonte oficial.
- Não alterar como as jogadas são gravadas, nem licença, pagamentos, preços, idiomas ou outras telas.

## Detalhes técnicos

Arquivo: `src/hooks/useRoletaHistory.ts`.

- Extrair a carga atual (migração local única + `select` filtrado por `user_id`) para uma função reutilizável.
- Substituir o `useEffect` de `getUser()` único por: carga inicial + assinatura `supabase.auth.onAuthStateChange` reagindo a `SIGNED_IN`/`INITIAL_SESSION`/`TOKEN_REFRESHED`, com `unsubscribe` na limpeza.
- Guardar o `user_id` já carregado para evitar recarga duplicada do mesmo usuário; em `SIGNED_OUT`, zerar `entries` e `userIdRef`.
- Manter o filtro atual de status (só `green`/`red` contam no desempenho) e o limite de 500 registros.

## Validação

- Typecheck e build.
- Teste no preview com a sessão real: abrir a tela deslogado, fazer login e confirmar que o desempenho e o nível aparecem sem recarregar a página.
