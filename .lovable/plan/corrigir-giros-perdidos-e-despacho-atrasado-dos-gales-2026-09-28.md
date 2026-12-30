# Corrigir giros perdidos e despacho atrasado dos gales

## Diagnóstico confirmado

A imagem mostra **14, 14, 23, 18, 12, 8** entre 16:00 e 16:04. No banco do OperAI chegaram somente **23, 18, 12 e 8**; os dois resultados 14 não foram recebidos.

Com a sequência incompleta, a estratégia contou **23 → 18 → 12** como os três vermelhos. O sinal foi criado no 12 às **16:03:45**, a conta já estava pré-conectada, e a 1win aceitou a aposta às **16:03:49**, sem fila. O próximo resultado foi o 8. Portanto, estratégia, pré-conexão e envio reagiram corretamente aos dados disponíveis; a falha atual está antes deles, na coleta dos resultados Pragmatic.

Há uma segunda falha independente no código: após o Gale 1 perder, o Gale 2 foi criado às **16:05:49**, mas não foi despachado. Ele ficou sem identificador de aposta, sem horário de envio e sem resposta da 1win até expirar às **16:08:49**. O fluxo atual procura e despacha sinais pendentes somente quando chega outra chamada do catalogador; como nenhum novo giro da Mega Roulette chegou, o Gale 2 ficou parado. Gales não podem depender da chegada de outro resultado para sair.

## Correção

1. **Tornar o histórico Pragmatic a fonte de reconciliação**
   - Em cada atualização, comparar a lista completa de últimos resultados da Mega Roulette com o último histórico persistido.
   - Enfileirar todos os giros ainda não enviados, do mais antigo ao mais novo, inclusive números consecutivos iguais como 14 → 14.
   - Usar a identidade real da rodada quando fornecida; quando ela não existir, usar posição, horário da fonte e contexto do histórico, sem deduplicar apenas por número e cor.

2. **Separar leitura ao vivo, reconciliação e envio do catalogador**
   - A conexão ao vivo apenas recebe e atualiza o histórico.
   - Um processo independente reconcilia continuamente esse histórico e envia os giros pendentes.
   - Espera da conexão 1win, salvamento local ou falha temporária de envio não poderá bloquear a leitura de novos resultados.

3. **Não operar com feed comprovadamente incompleto**
   - Se o histórico novo não tiver sobreposição segura com o último histórico confirmado, marcar a mesa como desatualizada e suspender novos sinais nela.
   - Retomar automaticamente somente depois de recuperar e gravar o intervalo faltante em ordem.
   - Não inventar giros para preencher uma lacuna.

4. **Despachar gales imediatamente após a liquidação**
   - Quando uma perda confirmada criar o próximo gale, acionar imediatamente o mesmo despachante protegido usado pelos sinais normais.
   - Não esperar novo giro, novo lote do catalogador ou interação do usuário.
   - Revalidar no servidor bot ligado, saldo, stop, conta, mesa, sinal, ordem da operação e trava por conta antes do envio.
   - Tornar o acionamento idempotente: a liquidação e chamadas simultâneas podem tentar acordar o mesmo gale, mas somente uma poderá reivindicá-lo e apostar.
   - Se a chamada imediata falhar antes da reivindicação, manter o gale pendente para um recuperador curto e independente do feed; nunca repetir aposta já reivindicada.

5. **Criar rastreamento de ponta a ponta por giro e tentativa**
   - Registrar passagem pela fonte Pragmatic, coletor, fila de envio e banco.
   - Medir atraso e detectar giros vistos na fonte mas ausentes no banco.
   - Expor na administração o horário do último giro confirmado e um alerta de lacuna, sem mostrar a mesa como saudável quando estiver incompleta.

6. **Validar antes de considerar resolvido**
   - Testar snapshots com números repetidos, reconexão, histórico acumulado, falha local e reenvio após interrupção.
   - Testar perda da entrada e do Gale 1 sem qualquer novo giro chegando ao catalogador; o Gale 2 deve ser reivindicado imediatamente uma única vez.
   - Testar corrida entre despacho imediato, recuperador e novo giro para comprovar que nenhum deles duplica a aposta.
   - Confirmar ao vivo vários giros consecutivos da Mega Roulette comparando a fonte com o banco, sem realizar aposta de teste.
   - Só liberar a mesa após comprovar que nenhum giro do intervalo observado foi perdido e que a ordem foi preservada.

## Operação atual

A entrada e o Gale 1 já aceitos não serão reenviados nem reclassificados. O Gale 2 expirado não será enviado retroativamente, pois sua janela operacional já terminou. Seus resultados permanecerão no relatório com as evidências existentes da 1win.

## Detalhes técnicos

- Manter processamento idempotente por rodada e ordem `oldest-first`.
- Persistir o cursor por mesa antes de descartar qualquer item do histórico.
- Confirmar cada lote somente após a ingestão aceitar todos os itens; falhas permanecem pendentes para nova tentativa.
- Preservar as travas financeiras atuais: nenhum replay de resultado poderá repetir uma aposta ou reprocessar um sinal já criado.
- Extrair o despacho para uma rotina server-side reutilizável, chamada tanto pelo ingest quanto pelo encerramento de uma tentativa perdida; o banco continua sendo a autoridade para reivindicação única.
- Adicionar um recuperador de sinais recém-criados e não reivindicados que não dependa do catalogador, restrito a janelas curtas e sem tocar em sinais expirados ou apostas aceitas.
