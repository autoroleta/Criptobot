# Corrigir sinais Real em mesas sem integração

## Objetivo
Eliminar o estado infinito “Estratégia confirmada; preparando a entrada” quando uma estratégia Real aponta para uma mesa sem destino Real configurado, sem enviar apostas e sem alterar credenciais ou o estado do Bot.

## Implementação
- Confirmar no catálogo quais mesas possuem `gateway_roulette` explícito e tratá-las como as únicas elegíveis ao modo Real.
- Bloquear no banco a criação, ativação e execução de geradores/estratégias Real para mesas sem integração configurada e disponível.
- Proteger também o ponto de criação da fila, para que nenhum sinal Real seja enfileirado sem `gateway_roulette` válido no catálogo.
- Encerrar sinais antigos ou inesperados sem mapeamento com falha definitiva e motivo explícito, preservando idempotência e sem realizar aposta.
- Fazer o conector reconhecer erro definitivo de mapeamento, registrar a rejeição imediatamente e impedir novas entregas até expiração.
- Ajustar a tela para mostrar “Mesa sem integração Real” e orientar a escolha de uma mesa disponível, em vez de manter “preparando a entrada”.

## Segurança
- Não atribuir `American_Roulette` à Mega Roulette nem inferir qualquer destino.
- Não executar apostas reais, não alterar credenciais e não desligar o Bot do usuário.
- Manter intactos saldo, liquidação, gales, ciclos, Stop Win, Stop Loss e histórico financeiro.

## Validação
- Adicionar testes automatizados para mesa Real mapeada, mesa sem mapeamento e rejeição idempotente no conector.
- Consultar novamente catálogo, geradores e fila após a correção.
- Executar os testes relevantes e verificar a tela em desktop e celular.
- Reportar arquivos alterados, regras adicionadas e resultados, incluindo a lista confirmada de mesas elegíveis ao Real.
