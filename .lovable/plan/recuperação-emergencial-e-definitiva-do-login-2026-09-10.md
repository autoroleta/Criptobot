# Recuperação emergencial e definitiva do login

## Diagnóstico confirmado agora
- O navegador falhou ao renovar a sessão com `Failed to fetch` às 18:34:59 UTC.
- O backend responde como disponível, porém a consulta de métricas expirou; há intermitência real mesmo quando o estado geral aparece saudável.
- O login atual tenta novamente no navegador e, em caso de erro, chama uma função que pode testar até 12 variações de conta em lotes paralelos. Durante instabilidade, isso amplia a carga e pode transformar falha temporária em demora, bloqueio ou falso “telefone ou senha errados”.
- A tela fecha corretamente o carregamento, mas ainda depende desse encadeamento para contas antigas.

## Correção
1. **Estabilizar o serviço antes de alterar o fluxo**
   - Reiniciar controladamente o backend hospedado.
   - Aguardar autenticação e banco voltarem saudáveis e confirmar chamadas simples de sessão.

2. **Eliminar a multiplicação de tentativas**
   - Fazer uma única resolução protegida de conta por telefone no servidor.
   - Testar as variações históricas de forma sequencial e limitada, interrompendo imediatamente ao encontrar a conta correta ou detectar indisponibilidade.
   - Evitar retentativas duplicadas entre navegador e servidor.

3. **Separar autenticação das demais consultas**
   - Concluir a entrada assim que a sessão válida for criada.
   - Carregar licença, histórico, nível e teste grátis depois, com limites independentes e nova tentativa segura.
   - Nunca converter falha de rede ou erro 5xx em “senha incorreta”.

4. **Recuperar sessões sem tela travada**
   - Tratar falha temporária de renovação sem apagar a sessão local válida.
   - Impedir rejeições não tratadas, loops e múltiplos envios do botão.
   - Preservar contas, senhas, histórico, trial e licenças existentes.

## Validação obrigatória
- Testar no celular o login de uma conta atual e de uma conta histórica autorizada, sem expor dados pessoais.
- Confirmar histórico, nível real e licença após entrar.
- Testar senha errada, rede indisponível, renovação expirada, clique repetido e recuperação após retorno da rede.
- Validar usuário sem licença e usuário vitalício, além da área comum.
- Executar verificação de tipos, build, logs e fluxo completo no preview.
- Publicar somente depois dos testes e confirmar o acesso em `iaroleta.com`.

## Limites
- Não alterar Cakto, Stripe, preços, idiomas, páginas comerciais, cobranças ou dados de compradores.
- Mudanças restritas ao acesso, recuperação de sessão e carregamento pós-login.
