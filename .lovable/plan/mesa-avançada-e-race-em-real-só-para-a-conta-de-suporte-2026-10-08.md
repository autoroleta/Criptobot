# Mesa avançada e Race em Real, só para a conta de suporte

## Referências confirmadas no banco
- user_id `5582f640-3537-4de5-ada1-8406e4cffb07`, e-mail e usuário 1win `suporte@autoroleta.com.br`.
- A conta 1win está **desconectada** no momento (`connected=false`). Antes do primeiro teste real, alguém precisa conectá-la de novo.

## O que será feito
1. **Autorização no servidor**: uma regra única no servidor (`isSupportTestAccount`) confere o usuário autenticado **e** a conta 1win vinculada no banco. E-mail ou user_id enviados pelo navegador, pela URL ou pelo armazenamento local nunca são aceitos. A mesma regra também fica no banco (trigger), para impedir que outros usuários salvem estratégias com os novos tipos.
2. **Escolha do serviço, em um só lugar**: `resolveBetService(userId)` devolve `BETSVC_NEXT_WS_URL` para a conta autorizada e `BETSVC_WS_URL` para todos os outros. Essa escolha vale para execução, prearm, handshake, operate on/off, reconexão, login/saldo (`operai-1win-login`, `iautobet-native-connect`, `execute-1win-bet`, `operai-table-handshake`). Se a configuração estiver ausente ou o serviço não responder, a conta autorizada recebe o erro `betsvc_next_unavailable`, **sem cair para o serviço de produção**. A lista de hosts permitidos passa a aceitar a porta 17037 só nesse caminho.
3. **Contrato de apostas**: novos tipos internos `straight/split/street/corner/sixline/trio/firstfour`. A seleção vira números ordenados separados por `_`. A geometria é validada (adjacência na mesa) no navegador, no servidor e no banco. A tabela de betCodes é testada com os exemplos (74, 121, 142, 153, 157, 159). O pagamento usa o fator correto de cada tipo (35/17/11/8/5/11/8), aplicado à cobertura, aos gales, aos ciclos e à recuperação. Os tipos antigos não mudam.
4. **Race**: números e vizinhos viram legs `straight`. Números repetidos somam fichas e o custo total aparece na tela. Os setores são tratados como listas de números com uma ficha cada e mostrados assim; não há distribuição clássica de setor.
5. **Interface**: o assistente de estratégia ganha a opção "Mesa avançada / Race", com os componentes já existentes, **visível só para a conta autorizada** (a decisão vem do servidor). Nenhum botão envia aposta direto do navegador.
6. **Controles preservados**: consentimento Real (o hash passa a incluir as novas seleções), conta conectada, mesa verificada, saldo, locks, claim único, correlação aposta/rodada e idempotência. O teto de ficha de 5 é verificado também no servidor. Resultados de dry-run ou integration-test nunca são registrados como resultado financeiro.

## Testes (somente simulados, sem aposta real)
Conta autorizada e conta negada; e-mail ou user_id falsificados; serviço isolado ausente, sem fallback; operate, prearm e handshake usando o mesmo serviço; conversões e betCodes; combinações inválidas; Race com sobreposições e custo; salvamento e leitura; pagamentos e regressão dos tipos antigos; outros usuários no fluxo atual. Também verificação de tipos e build.

## Configuração necessária
- Novo segredo `BETSVC_NEXT_WS_URL = ws://187.77.240.224:17037/bet`, guardado só no servidor.
- Uma migração nova, que precisa da sua aprovação (tipos, trigger de autorização, fatores de pagamento).

## Fora do escopo
Nada é publicado, o bot não é ativado, nenhuma aposta é enviada e nenhum saldo ou pendência é alterado. Os novos tipos não são liberados para mais ninguém. Antes de qualquer publicação, apresento o diff e os resultados dos testes.
