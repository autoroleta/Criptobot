# IAutoBet — documento de checklist para o desenvolvedor

Objetivo: entregar um arquivo para download (formato .md, pronto para enviar ao dev) descrevendo tudo que o módulo de automação precisa ter para executar, com segurança, os sinais gerados pelo IA Roleta na Aposta Online (roletas Pragmatic e Evolution). Nada no app atual é alterado nesta etapa.

## Correções e melhorias ao seu desenho

O fluxo que você descreveu está certo na essência. Pontos a ajustar:

1. Nuvem + senha guardada: é o caminho mais arriscado (bloqueio de conta pela casa, responsabilidade legal sobre a senha do cliente, LGPD). O documento mantém sua escolha, mas exige criptografia forte com chave separada do banco, consentimento assinado dentro do modal e a opção futura de rodar no PC do usuário.
2. Sessão em vez de senha: sempre que a casa permitir, o robô guarda o token/cookie de sessão e reautentica só quando expira; a senha fica apenas para renovar a sessão.
3. Saldo real: mostrar saldo, moeda, limites da mesa e estado da sessão no modal — e travar a automação se o saldo for menor que o pior caso do gale configurado.
4. Falta no seu desenho (itens obrigatórios): limite de gales (não só multiplicador), valor máximo por rodada, modo simulado (paper trading) antes de valer dinheiro, botão de pânico (parar tudo agora), janela de tempo de operação, e o que fazer quando a aposta não é aceita a tempo (pular o sinal, nunca apostar na rodada seguinte por engano).
5. Ciclo: sua regra ("só aplica no próximo sinal") vira regra escrita, com teto de ciclos encadeados e valor máximo do ciclo, senão a escalada quebra a banca.
6. Sincronismo: o sinal do IA Roleta vale para a próxima rodada daquela mesa. O robô só entra se a mesa estiver com apostas abertas e sobrar tempo; caso contrário marca "sinal perdido".
7. Conferência: o resultado da aposta vem da mesa real (o que o robô enxerga), e é cruzado com o histórico do IA Roleta — as duas fontes precisam bater.

## Conteúdo do documento (checklist)

1. Visão geral e escopo (só roleta; Aposta Online; Pragmatic e Evolution)
2. Arquitetura proposta: serviço na nuvem com um "worker" por usuário, navegador headless com sessão isolada, fila de sinais, e integração com o IA Roleta por API + evento em tempo real
3. Contrato de integração: formato do sinal (mesa, números, tipo de aposta, fichas, hora, id), confirmação de execução, resultado e erro
4. Modal IAutoBet: telas e estados (desconectado, conectando, conectado com saldo, operando, parado por stop, erro)
5. Campos de configuração: valor da ficha, multiplicador e limite de gale, stop win, stop loss, ciclo (ativar, multiplicador, teto), valor máximo por rodada, janela de operação, modo simulado
6. Regras de execução passo a passo, incluindo gale, ciclo, sinal perdido e reconexão no meio da operação
7. Segurança: criptografia das credenciais, chave fora do banco, quem pode ver o quê, registro de auditoria de toda aposta, bloqueio de acesso do suporte às senhas
8. Conformidade: consentimento do usuário, termos da casa de apostas, LGPD, aviso de risco, +18
9. Limites técnicos e antidetecção: ritmo humano, uma sessão por conta, nada de várias contas no mesmo IP
10. Painel do admin: usuários operando, apostas do dia, lucro/prejuízo, erros, botão de desligar tudo
11. Testes de aceite: lista objetiva do que precisa funcionar para o pagamento ser liberado
12. Entregáveis e prazos sugeridos por etapa

## Detalhes técnicos incluídos no arquivo

- Exemplo de payload de sinal e de callback de execução (JSON)
- Tabelas sugeridas: `iautobet_accounts`, `iautobet_sessions`, `iautobet_configs`, `iautobet_bets`, `iautobet_cycles` — todas com RLS por usuário e sem expor credenciais ao cliente
- Onde o robô recebe o sinal hoje: `roleta_signal_history` + canal realtime; mesas identificadas como em `roleta_resultados`
- Requisitos de segredo: chave de criptografia própria (KMS ou secret dedicado), nunca no código
- Máquina de estados do worker e política de repetição/timeout

## Entrega

Arquivo único para download: `IAutoBet-Checklist-Dev.md`. Nenhuma mudança no código do IA Roleta, no banco, nas licenças ou em qualquer página existente.
