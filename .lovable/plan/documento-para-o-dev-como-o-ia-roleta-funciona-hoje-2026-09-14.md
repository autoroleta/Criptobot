# Documento para o dev: como o IA Roleta funciona hoje

O dev do módulo automático perguntou "como funciona exatamente o sistema hoje". Entregar um documento explicando o funcionamento real do IA Roleta do ponto de vista de quem vai integrar o robô — sem alterar nada no app.

## Conteúdo do documento

1. **Visão geral em linguagem simples**: o que é o IA Roleta, quem usa, o que ele gera (sinais de aposta em roletas ao vivo) e o que o robô vai precisar fazer.
2. **Jornada do usuário até o sinal** (passo a passo):
   - cadastro/login (telefone → conta virtual, licenças Free/Mensal/Anual/Vitalício);
   - escolha obrigatória da mesa (roletas Pragmatic e Evolution, identificadas pelo nome em `roleta_resultados`);
   - escolha do tipo de aposta (todas as modalidades atuais: cores, par/ímpar, metades, dúzias, colunas, combinações, vizinhos, IA Neural, IA de Ausência, números exatos);
   - análise com animação de tempo fixo (~11 s) — o sinal é liberado sem esperar o resultado da mesa;
   - o sinal mostra: mesa, números cobertos, quantidade de fichas, rótulo da aposta e chance de acerto exata (cobertura/37).
3. **Regra das tentativas**: 1 entrada + até 2 reentradas (gale), no máximo 3 tentativas, sempre nas próximas rodadas da mesma mesa; resultado conferido automaticamente contra os resultados reais da mesa (auditoria no servidor).
4. **Regra da fila (a mais importante para o robô)**: o sinal nunca é perdido — se a roda estiver girando ou sem tempo útil, entra na próxima abertura de apostas; um sinal por mesa na fila (o mais novo substitui o antigo); tempo máximo de fila 10 minutos; descarte só por parada do usuário ou expiração.
5. **Onde o sinal nasce e onde ele é gravado**: tabela `roleta_signal_history` (status, números, fichas, baseline da mesa) + publicação em tempo real na sala exclusiva do usuário no mesmo instante.
6. **O que já existe pronto para o robô consumir** (resumo do que já foi construído): chave do robô, sala em tempo real por usuário, rota de sessão, rota de confirmação de execução, rota de reconexão, payload completo do sinal e dos retornos — com referência ao guia técnico (`docs/iautobet-realtime.md`) e ao checklist principal.
7. **O que o sistema NÃO faz hoje e caberá ao robô**: login na casa de apostas, clique/aposta real, gestão de banca, gale, ciclo, stop win/loss — tudo conforme o checklist já entregue.
8. **Perguntas e respostas prováveis do dev** (FAQ): timing, mesa travada, reconexão, múltiplas mesas, limites de tentativa.

## Entrega

- Documento em Word (`IA-Roleta-Como-Funciona-Hoje.docx`) + versão `.md` em `/mnt/documents/`, pronto para enviar ao dev.
- Linguagem clara, com exemplos de JSON do payload do sinal e do retorno do robô.
- Nenhuma mudança no código, no banco ou em qualquer página do app.
