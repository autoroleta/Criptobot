# Gestão completa de apostas

## Alterações
- Reorganizar a etapa **Gestão** para mostrar diretamente as configurações essenciais, sem depender da área “Avançado”.
- Restaurar os nomes **Gales** e **Ciclos** em todos os campos dessa etapa.
- Exibir e permitir configurar:
  - valor da ficha principal;
  - quantidade de gales e multiplicador dos gales;
  - quantidade de ciclos e multiplicador dos ciclos;
  - stop win e stop loss, com explicação curta de quando pausam;
  - proteção no zero, ficha extra no zero e multiplicadores próprios para gales e ciclos.
- Remover da tela a opção **Máximo por rodada**.
- Manter a exposição total atualizada com ficha principal, zero, gales e ciclos.

## Funcionamento
- Os valores continuarão salvos dentro de cada estratégia própria e automática.
- Stop win e stop loss usarão os campos já suportados pelo motor para pausar a estratégia ao atingir os limites.
- Nenhuma regra de gale, ciclo, proteção no zero ou liquidação será alterada.

## Validação
- Criar e reabrir uma estratégia para confirmar a persistência de todos os campos.
- Conferir a etapa Gestão em computador e celular, incluindo rolagem e ausência de cortes.
- Validar tipos, testes e carregamento da tela.
