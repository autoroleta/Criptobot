# Corrigir carregamento infinito do IARoleta

## Diagnóstico confirmado
- A produção responde normalmente e entrega os arquivos do site.
- Em celular e computador, uma sessão nova fica presa apenas no carregamento inicial.
- O bloqueio ocorre na verificação inicial de sessão/licença em `useRoletaLicense`: enquanto essa etapa não termina, `Roleta.tsx` mantém o círculo de carregamento sem alternativa.
- Não há chamada ao backend antes do travamento, portanto a conexão 5G/Wi-Fi não é a causa.

## Implementação
1. Tornar a inicialização de sessão/licença tolerante a falhas e espera excessiva, garantindo que o estado de carregamento sempre termine.
2. Adicionar um limite curto para a leitura inicial da sessão, sem apagar sessão, telefone, trial ou licença armazenados.
3. Se a sessão responder depois do limite, reconciliar o usuário e a licença normalmente, sem conceder acesso pago por falha de rede.
4. Manter os fluxos atuais de login, cadastro, trial, licença, pagamentos e páginas comerciais inalterados.
5. Exibir a entrada normal do IARoleta em vez de um círculo infinito quando a verificação estiver indisponível.

## Validação
- Testar no tamanho de tela enviado pelo usuário e em desktop.
- Validar visitante novo, sessão existente, login e licença ativa.
- Confirmar que uma indisponibilidade simulada não deixa a página presa.
- Executar verificação de tipos e build.
- Publicar a correção em produção e confirmar `https://iaroleta.com` por HTTP e navegador móvel.
