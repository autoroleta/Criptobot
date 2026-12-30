# Suporte mais humano, técnico e comercial

Com as suas respostas, o atendimento do chat passa a ter uma personalidade definida: técnico profissional, gentil, sempre honesto sobre probabilidade e sempre puxando para o valor do produto. Nada de outras páginas ou do motor de sinais é alterado.

## Como o atendimento passa a responder

**Tom**: técnico profissional — claro, seguro, sem gíria e sem euforia. Nunca promete lucro; fala em dados reais, probabilidade e disciplina, e reforça que, no longo prazo, quem opera seguindo os sinais tem se mantido positivo.

**Quando o cliente perde uma entrada**: reconhece o resultado, explica a probabilidade real daquela configuração e, no caso de poucas fichas, explica a janela de tentativas: com ficha fixa é possível repetir a operação várias vezes sem gale, porque o retorno de um acerto cobre as tentativas anteriores. O número de tentativas vem do cálculo que o sistema já usa (janela positiva por quantidade de fichas).

**Poucas fichas (1 a 6)**: posicionadas como a oportunidade de repetir a operação com mão fixa, sem expor capital em gale — além de exclusivas do vitalício e liberadas após a calibragem.

**Calibragem**: nossa equipe técnica, com os próprios desenvolvedores, faz a calibragem pessoalmente e individualmente para cada usuário, para garantir a melhor experiência e os melhores resultados — por isso precisa de agendamento.

**Sinais simultâneos**: o sistema gera até 3 sinais em 2 dúzias/colunas e em 2 números + 7 vizinhos.

**Objeção de preço**: foco em qualidade e resultado comprovado, e no custo-benefício do vitalício, que inclui a licença VIP do Gerenci.app.

**Problemas comuns**: cache do navegador (orientar acesso em aba anônima) e falhas de login durante atualizações — explicando que os desenvolvedores trabalham diariamente em segurança, assertividade e qualidade.

**Quando transferir para humano**: só em casos urgentes — pedido de estorno, risco de exposição do sistema, casos financeiros individuais. Nos demais, o atendimento explica que é treinado para resolver, que a demanda é alta, informa o horário humano (9h às 20h, todos os dias) e a espera de 5 minutos a 1 hora.

## O que muda na prática

- Novos botões de triagem: "Perdi uma entrada, e agora?", "Como operar com poucas fichas", "Está caro / vale a pena?" e "Problema para entrar no sistema".
- Textos dos botões existentes (calibragem, poucas fichas, como jogar, licença) reescritos com esse conteúdo.
- O botão "Falar com um atendente" passa a mostrar antes a mensagem de triagem (horário, espera, oferta de resolver na hora) com as opções "Continuar com você" e "Sim, é urgente" — só a segunda abre o chamado para a equipe.
- A resposta livre da IA passa a seguir exatamente essas mesmas regras.

## Detalhes técnicos

- `src/lib/roletaSupportFlow.ts`: novos nós (`perdi`, `poucas_fichas_operar`, `preco`, `acesso`) e nó de triagem `humano_check` com as ações `human_confirm` / `restart`; reescrita dos textos atuais.
- `src/components/roleta/RoletaSupportChat.tsx`: tratar a nova ação `human_confirm` (o fluxo humano atual só é acionado por ela); resto do componente intacto.
- `supabase/functions/roleta-support-chat/index.ts`: system prompt ampliado com tom técnico profissional, janela de tentativas com ficha fixa, 3 sinais em 2 dúzias/colunas e 2 números + 7 vizinhos, calibragem individual pelos desenvolvedores, argumento vitalício + Gerenci.app VIP, troubleshooting (aba anônima, atualizações) e as regras de transferência (horário 9h–20h todos os dias, espera 5min–1h, transferir só em urgência/estorno/risco).
- Sem mudanças de banco, de licenciamento, de preços ou de outras páginas. Item 10 (pós-venda/onboarding) fica fora deste escopo, para ser implementado depois.
