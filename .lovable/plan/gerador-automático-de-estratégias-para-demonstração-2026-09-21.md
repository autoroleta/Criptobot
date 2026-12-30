# Gerador automático de estratégias para demonstração

## Objetivo
Criar um modo automático que analisa cada roleta conectada, encontra regiões menos frequentes, cruza essas regiões e mantém até três estratégias em demonstração. Quando uma estratégia terminar todos os gales e ciclos com LOSS, ela será aposentada e substituída por outra.

## Como funcionará
- Adicionar o painel **Estratégias automáticas** no AutoRoleta, separado das estratégias manuais.
- Permitir ligar/desligar o gerador e escolher as roletas em que ele trabalhará.
- Usar a gestão já configurada: ficha, gales, multiplicadores, ciclos, proteção no zero e limites.
- Informar claramente que a banca virtual configurada vale para cada estratégia automática, para não misturar resultados.
- Mostrar por roleta: última análise, próximos resultados até a revisão, estratégias ativas, regiões encontradas, lucro/prejuízo e motivo da última troca.

## Análise e criação
- Executar a análise no servidor a cada bloco de **50 novos resultados de cada roleta**, sem depender da tela aberta e sem verificação constante por horário.
- Usar uma janela recente de até 500 resultados e comparar as famílias: vermelho/preto, par/ímpar, baixo/alto, dúzias e colunas; o zero não participa dessas famílias.
- Medir frequência e atraso de cada região, cruzar apenas regiões realmente abaixo das concorrentes e produzir candidatos sem combinações vazias.
- Validar os candidatos em uma parte anterior do próprio histórico, sem usar resultados futuros, e ordenar por desempenho, quantidade de sinais e exposição.
- Criar no máximo **três estratégias ativas por roleta**, com combinações diferentes e sem duplicar uma estratégia já testada naquela mesma análise.
- Cada estratégia gerada terá descrição legível, regiões cruzadas, cobertura, amostra usada e resultado da validação gravados para auditoria.

## Operação e substituição
- As estratégias geradas usarão o motor atual da demonstração: confirmação do padrão, entrada na rodada seguinte, Green/Red, gales, ciclos, limites e cálculos de retorno.
- Um LOSS intermediário que ainda inicia outro ciclo não descarta a estratégia.
- Somente o **LOSS final, após esgotar todos os ciclos**, aposenta a estratégia, registra o motivo e solicita uma substituta com o histórico mais recente.
- Green mantém a estratégia ativa; a revisão periódica não interrompe uma entrada, gale ou ciclo em andamento.
- Estratégias manuais continuam independentes e nunca serão apagadas ou substituídas pelo gerador.

## Segurança operacional
- Limitar cada execução a uma roleta e poucos candidatos, com trava no banco para impedir duas análises simultâneas.
- Registrar o número do último resultado analisado e uma assinatura de cada candidato para evitar processamento e estratégias duplicadas.
- Processar somente mesas habilitadas e somente no modo demonstração.
- Se faltar histórico ou não existir cruzamento confiável, não criar aposta e mostrar **Aguardando dados confiáveis**.
- O modo real continuará bloqueado e não receberá nenhuma estratégia automática.

## Dados e interface
- Criar configurações do gerador por usuário e roleta, histórico de análises e campos de origem/estado nas estratégias geradas, sempre protegidos por usuário e administração.
- Ampliar o relatório ao vivo com eventos **ANÁLISE**, **ESTRATÉGIA CRIADA**, **ESTRATÉGIA DESCARTADA** e **SUBSTITUÍDA**.
- Na biblioteca, identificar estratégias automáticas, impedir edição manual enquanto ativas e permitir pausar ou arquivar sem afetar as demais.

## Validação
- Testar análise com históricos controlados para confirmar frequências, atrasos, cruzamentos, ranking e ausência de uso de dados futuros.
- Testar limite de três estratégias por roleta e deduplicação em resultados repetidos ou recebidos simultaneamente.
- Testar Green, gales, ciclos e substituição somente depois do LOSS final.
- Confirmar que estratégias manuais permanecem intactas, que nenhuma chamada à casa é feita e que tudo continua após recarregar ou fechar a tela.
- Validar visualmente no computador e celular e acompanhar o relatório com resultados reais chegando das mesas conectadas.
