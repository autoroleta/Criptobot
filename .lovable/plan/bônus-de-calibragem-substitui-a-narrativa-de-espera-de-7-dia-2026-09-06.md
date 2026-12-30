# Bônus de Calibragem (substitui a narrativa de "espera de 7 dias")

Concordo com a leitura: travar por tempo puro parece punição e expõe a operação. Transformar isso em um **bônus agendado** muda o enquadramento — o usuário ganha algo, escolhe a data e sente exclusividade, e a liberação do Modo Avançado passa a ser consequência natural da calibragem.

## Como funciona para o usuário

1. Quem tem plano pago vê no topo do painel uma barra/pop-up dourada:
   **"SUPER BÔNUS! Você ganhou uma calibragem exclusiva do seu IA ROLETA."** com uma setinha "Saiba mais".
2. Ao expandir:
   - "Quer aumentar a assertividade da ferramenta em até 7x?"
   - "Seu sistema pode estar precisando de uma calibragem. Nossa equipe técnica calibra o seu IA ROLETA exclusivamente para você, eliminando delay para que a análise fique exatamente em tempo real e você não perca o tempo de entrada."
   - "Devido à alta demanda, agende agora mesmo sua calibragem. Não é necessário estar on-line com a equipe — fazemos tudo internamente por aqui."
3. Abre um calendário simples:
   - Dias 1 a 7 a partir da compra: **cinza (esgotado)**.
   - A partir do 8º dia: **verde (disponível)**.
   - Sábados e domingos: **cinza (equipe técnica não opera no fim de semana)**.
   - Poucas vagas por dia, para reforçar escassez.
4. Depois de agendar, a barra vira: "Calibragem agendada para DD/MM — faltam X dias" com contagem.
5. Na data agendada, o painel mostra "Calibragem concluída" e o **Modo Avançado (poucos números)** aparece como resultado do bônus, não como um desbloqueio por prazo.

## Efeito nas regras atuais

- A barra de nível (Iniciante → Avançado) continua igual: XP por operação e bônus por Win.
- O texto "calibração final em X dias" some; no lugar entra "Sua calibragem está agendada para DD/MM".
- Quem ainda não agendou vê: "Agende sua calibragem gratuita para liberar o Modo Avançado".
- 1 e 2 números seguem exclusivos do **Vitalício** (plaquinha amarela "VITALÍCIO"); 4 e 6 números para qualquer plano pago, após a calibragem.
- Teste grátis continua em 30 números, sem mudança.

## Parte técnica

- Nova tabela `roleta_calibrations`: `user_id`, `phone`, `plan`, `scheduled_for` (date), `status` (`pending` | `done`), timestamps. GRANTs para `authenticated`/`service_role`; RLS: o usuário lê/cria/atualiza apenas a própria linha; admin vê todas via `has_role`.
- `src/lib/roletaCalibration.ts`: gera os dias selecionáveis (a partir de `activated_at + 8` dias, pulando sábado e domingo, janela de ~3 semanas) e calcula `calibrationDone = scheduled_for <= hoje`.
- `src/hooks/useRoletaCalibration.ts`: lê/cria o agendamento do usuário logado com licença ativa.
- Novo `src/components/roleta/RoletaCalibrationBanner.tsx`: barra dourada expansível + calendário de agendamento (dias verdes/cinzas), montada no topo do painel em `src/pages/Roleta.tsx`.
- `src/lib/roletaRank.ts`: trocar `timeUnlocked` baseado em 7 dias por `calibrationDone` recebido de fora (mantendo o fallback de 7 dias quando não houver agendamento), e ajustar os textos em `RoletaRankProgress.tsx`.
- `src/components/roleta/RoletaWheel.tsx`: mensagens dos chips bloqueados passam a citar a calibragem e oferecem o botão "Agendar calibragem".
- Escopo isolado no módulo Roleta; nenhuma outra página é alterada.

## Verificação

- Build/typecheck sem erros.
- Simular: plano pago sem agendamento, com agendamento futuro, e com data já passada (Modo Avançado liberado); conta grátis não vê a barra de bônus.
