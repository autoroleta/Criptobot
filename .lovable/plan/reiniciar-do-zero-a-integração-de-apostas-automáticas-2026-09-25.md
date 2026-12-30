# Reiniciar do zero a integração de apostas automáticas

## Objetivo
Remover os dois caminhos atuais que enviam apostas para a casa e deixar o modo Real apenas como ambiente de criação e análise de estratégias, pronto para receber uma única integração nova no futuro.

O modo Demo, seus saldos, estratégias, cálculos, gales, ciclos, resultados, liquidação e histórico não serão alterados.

## Escopo confirmado
- Manter estratégias manuais e automáticas do modo Real, incluindo seus geradores e padrões.
- Remover conexão com a 1win, login/senha, consulta de saldo, chaves de robô, fila, envio, confirmação e liquidação de apostas reais.
- Apagar todos os registros antigos produzidos pela operação Real.
- Manter o catálogo e a ingestão de resultados das roletas, pois também alimentam análises e o Demo.
- Não acessar nem reiniciar serviços na VPS e não executar apostas.

## Implementação

### 1. Parar todos os caminhos de aposta Real
- Retirar o WebSocket direto do backend que usa `BETSVC_WS_URL` e `BETSVC_API_KEY`.
- Retirar a ponte persistente que consome a fila e envia ao mesmo betsvc.
- Remover os endpoints antigos de sessão, sinal, confirmação, conexão, pânico, gale Real e administração do conector.
- Eliminar chamadas automáticas que criam fila ou tentam enviar uma entrada quando uma estratégia Real confirma um padrão.
- Neutralizar gatilhos e rotinas do banco que possam voltar a enfileirar, reenviar ou liquidar uma aposta Real.

### 2. Preservar o motor analítico
- Manter criação, edição, ativação e geração automática de estratégias Real.
- Manter leitura de padrões, progresso, probabilidades, seleção de mesas e resultados reais do catálogo.
- Fazer a confirmação de um padrão Real terminar apenas como análise/sinal local, sem criar ordem financeira.
- Preservar integralmente todo o processamento Demo e testar suas entradas, gales, ciclos e liquidação.

### 3. Limpar os dados da integração antiga
Apagar os dados atuais de:
- contas conectadas e credenciais cifradas;
- chaves e permissões do robô Real;
- filas e confirmações de envio;
- sessões e estados operacionais Real;
- atividades e liquidações financeiras Real;
- ciclos e janelas operacionais Real;
- acessos e registros administrativos exclusivos da integração.

A limpeza manterá as **23 estratégias Real** e os **7 geradores Real** atualmente existentes. Também manterá todos os dados Demo.

### 4. Aposentar a estrutura sem comprometer o banco
- Revogar acesso de cliente às estruturas exclusivas da integração antiga e marcá-las como desativadas/depreciadas quando a remoção física não for segura.
- Remover funções e permissões exclusivas que aceitam comandos de conexão, fila, ACK ou aposta.
- Manter somente estruturas compartilhadas por estratégia, análise, catálogo e Demo.
- Remover referências a segredos antigos do código. Os valores secretos existentes não serão exibidos nem modificados diretamente.

### 5. Simplificar as telas
- Remover conexão 1win, saldo da casa, botão de ligar aposta Real, terminal Real, relatório financeiro Real, chaves e estados técnicos.
- No modo Real, deixar somente estratégias, gerador e análise, com indicação clara de que a execução automática ainda será reintegrada.
- Remover mensagens e estados antigos como “preparando entrada”, “aguardando robô”, fila, gateway e conexão.
- Preservar a experiência completa do modo Demo.

### 6. Limpar o projeto
- Excluir o conector `services/iautobet-1win-connector` e seus testes/documentação operacional.
- Remover funções e arquivos exclusivos das integrações antigas.
- Atualizar testes para garantir que nenhum endereço, segredo, WebSocket, endpoint ou fila de aposta permaneça alcançável.
- Atualizar termos e textos que afirmam existir execução automática Real.

## Validação
- Confirmar por busca que não existe chamada ao betsvc, `/bet`, `/balance`, `/login`, conector VPS ou criação de fila Real.
- Confirmar no banco que os registros operacionais Real foram zerados e estratégias/geradores Real foram preservados.
- Rodar testes completos do Demo, incluindo entrada, gale, ciclo, stop win/loss e liquidação.
- Testar criação manual e automática de estratégias Real sem qualquer envio financeiro.
- Validar `/autoroleta`, modo compacto e painel administrativo em computador e celular.
- Executar testes, verificação de tipos e compilação final.

## Estado final
```text
Resultados das roletas ──> Estratégias Demo ──> Operação simulada Demo
                      └──> Estratégias Real ──> Análise somente

Casa de aposta: nenhuma conexão, fila, credencial ou envio ativo
```

## Segurança da execução
- Nenhuma aposta será realizada.
- Nenhuma credencial será lida, exibida ou alterada.
- Nenhum serviço da VPS será acessado ou reiniciado.
- A limpeza de dados será restrita ao modo Real e às estruturas exclusivas das integrações antigas.
