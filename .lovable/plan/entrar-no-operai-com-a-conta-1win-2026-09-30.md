# Entrar no OperAI com a conta 1win

## Ideia
A tela de entrada do OperAI passa a ter uma só porta: **"Entrar com a conta 1win"**. Quem já tem conta na 1win coloca o email e a senha da 1win uma vez. Com isso o acesso ao OperAI é criado e a conta já fica integrada e calibrada para o modo Real. Quem ainda não tem conta vê o cadastro da 1win pelo seu link de indicação.

## Como fica para o usuário
1. Ao abrir o OperAI sem estar logado, aparece o modal: "Para integrar e calibrar com a casa, entre com sua conta 1win".
2. Duas opções:
   - **Já tenho conta**: abre o formulário de email e senha da 1win. Enquanto a 1win confirma, aparece "Conectando à 1win..." com o progresso real (a confirmação pode levar alguns segundos).
   - **Criar conta na 1win**: abre o cadastro da 1win (veja o ponto importante abaixo). Depois de se cadastrar, a pessoa volta e usa "Já tenho conta".
3. Se a 1win confirmar o login e o saldo, a pessoa entra no OperAI. A conta 1win já aparece conectada na Operação, sem pedir login de novo.
4. Se a 1win recusar (senha errada, conta inexistente), aparece uma mensagem clara e nenhum acesso é criado.
5. Quem já usa o OperAI com o login antigo continua entrando normalmente. Uma opção discreta, "Entrar com email do OperAI", fica no rodapé do modal. Admin não muda.

## Ponto importante: cadastro "dentro da página"
Testei o seu link: a 1win bloqueia ser aberta dentro de outro site (um dos redirecionamentos dela responde "proibido exibir em moldura"). Se eu colocar o cadastro dentro do modal, ele vai aparecer em branco. A alternativa que já usamos no projeto para esses casos é abrir o cadastro numa **janela menor, centralizada sobre o OperAI** (420x750). A pessoa não sai do OperAI, e ao fechar a janela o modal continua aberto em "Já tenho conta". Vou tentar a moldura primeiro. Se ela ficar em branco, a janela menor entra no lugar automaticamente.

## Segurança
- A senha da 1win vai só para o servidor, pelo mesmo conector que já usamos hoje, e nunca fica visível no navegador nem nos registros.
- O acesso ao OperAI só é criado depois que a 1win confirmar o login de verdade. Não existe acesso "provisório".
- Cada conta 1win fica ligada a um único usuário do OperAI, para ninguém entrar na conta de outra pessoa digitando o mesmo email.
- A liberação de apostas reais continua separada: entrar com a 1win integra a conta, mas não liga o Real sozinho.
- Tentativas repetidas de login errado são limitadas por email e por aparelho.

## Detalhes técnicos
- Nova função pública `operai-1win-login` (sem sessão): `start` enfileira o job de login no worker da VPS (porta 7429, mesmo fluxo de `iautobet-native-connect`) com assinatura por job; `poll` consulta o status. No `done` com saldo confirmado, cria ou localiza o usuário de auth pelo email da 1win (service role), grava/atualiza `iautobet_accounts` (connected, last_balance, balance_confirmed_at) e devolve um link mágico ou OTP de uso único para o cliente fazer `verifyOtp`. Nenhuma senha do OperAI é derivada da senha da 1win.
- Vínculo 1:1: índice único em `iautobet_accounts(house, lower(username))`. Se o email já estiver ligado a outro usuário, a função recusa com `account_linked_elsewhere`.
- Rate limit: tabela de tentativas (IP + email), bloqueio curto após 5 falhas.
- UI: novo `OneWinLoginModal` isolado, usado no lugar do modal de cadastro atual em `/autoroleta-ia`. O login por email existente fica como link secundário. `AutoRoletaRealConnection` detecta a conta já conectada e mostra só o estado.
- Cadastro: iframe com detecção de falha de carregamento e fallback para popup centralizado 420x750 com o link de indicação `https://1winbr.lat`.
- Sem apostas de teste. A validação usa um login real feito por você.
