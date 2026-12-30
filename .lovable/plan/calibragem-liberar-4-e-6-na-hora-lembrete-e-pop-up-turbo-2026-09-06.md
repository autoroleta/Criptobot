# Calibragem: liberar 4 e 6 na hora + lembrete e pop-up TURBO

Ajuste apenas no módulo Roleta (painel do usuário). Nada muda nas outras páginas.

## O que muda

1. **4 e 6 números liberam na hora** para qualquer plano pago (mensal, anual, vitalício). Sem espera, sem etiqueta de bloqueio.
2. **1 e 2 números continuam exclusivos do Vitalício** e continuam abrindo no dia da calibragem agendada (é o bônus, não uma carência).
3. **Lembrete de calibragem**: quem tem plano pago e ainda não agendou vê um aviso toda vez que roda o sistema — um pop-up simples, com botão "Agendar minha calibragem" (abre o banner dourado já existente) e um "Agora não". Aparece no máximo uma vez a cada rodada, nunca durante a animação.
4. **Pop-up TURBO**: quando chega o dia agendado, ao abrir o painel aparece uma comemoração:
   "Parabéns! Seu IA ROLETA foi calibrado. Agora está rodando 100% em tempo real, com assertividade máxima — MODO TURBO ativado."
   Mostra o que foi liberado e some depois de confirmado (fica marcado para não repetir).
5. A barra de progresso e os textos dos bloqueios passam a falar só do bônus de calibragem e do Vitalício — nada de "espere X dias".

## Detalhes técnicos

- `src/lib/roletaRank.ts`: `chip 4/6` deixa de depender de `advancedUnlocked`; manter o cálculo de calibragem apenas para 1/2.
- `src/components/roleta/RoletaWheel.tsx`: `chipLockReason` → `4/6` sempre liberados em plano pago; `1/2` = `vip` se não vitalício, `nivel` (calibragem) se vitalício sem calibragem concluída. Ajustar toasts.
- Novo `src/components/roleta/RoletaCalibrationReminder.tsx` (dialog) + novo `RoletaTurboModal.tsx`, ambos acionados em `src/pages/Roleta.tsx`.
- Gatilho do lembrete: no `onStartAnalysis` quando `isLicensed && !calibration.scheduled`.
- Gatilho do TURBO: `calibration.done === true` e flag `roleta_turbo_seen_<data>` ausente em `localStorage`; ao fechar, grava a flag. Sem mudança de banco.
- `Roleta.tsx` recebe só a montagem dos dois modais e os gatilhos; nenhuma alteração em App.tsx ou layout.
