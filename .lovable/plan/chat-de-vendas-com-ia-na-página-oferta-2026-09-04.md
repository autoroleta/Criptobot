# Chat de vendas com IA na página /oferta

Um chat flutuante no canto da página de oferta que responde dúvidas sobre o sistema de roleta e conduz a pessoa até a compra, 24h por dia, sem você precisar responder nada.

## Como vai funcionar para o visitante

1. Um botão flutuante aparece no canto inferior direito da página /oferta (aparece após alguns segundos de leitura, com uma mensagem chamando atenção: "Dúvidas? Fale com a IA").
2. Ao abrir, a IA já cumprimenta e oferece atalhos rápidos: "Como funciona?", "Quanto custa?", "Funciona mesmo?", "Quero comprar agora".
3. A pessoa pode perguntar qualquer coisa em texto livre; a IA responde em português, em tom comercial e direto.
4. Toda resposta puxa para a ação: botões dentro do chat levam para os planos (Mensal R$ 47, Anual R$ 97, Vitalício R$ 147) e para o suporte no Telegram.
5. A conversa fica salva enquanto a pessoa está na página (não cria conta nem histórico permanente).

## O que a IA vai saber responder

Base de conhecimento construída a partir do sistema atual do /roleta:

- Como usar: escolher a mesa, escolher no que gerar o sinal, clicar em jogar, apostar na mesa conforme a indicação.
- As 4 formas de entrada: meia mesa, dúzia/coluna seca, dúzia/coluna dupla, números exatos + vizinhos (2 números com 3 a 6 vizinhos de cada lado, na ordem real da roleta).
- As 6 mesas suportadas (Roleta em Dobro, Brasileira, com Multiplicador, Cashback no Zero, Imersiva, Automática).
- A análise: leitura de rodadas, identificação do dealer, força e velocidade de lançamento, cruzamento de padrões, proteção do zero.
- Planos, preços, liberação instantânea do acesso e pagamento por PIX.
- Objeções comuns: "é garantido?", "posso perder?", "preciso de muito dinheiro?", "e se eu não souber apostar?" — com respostas honestas e sem promessa de ganho garantido.

## Detalhes técnicos

- Novo componente isolado `src/components/roleta/RoletaSalesChat.tsx` (botão flutuante + painel de chat + atalhos + botões de CTA).
- Montado apenas dentro de `src/pages/RoletaLanding.tsx`; nenhuma outra página é alterada.
- Nova edge function `supabase/functions/roleta-chat/index.ts` usando Lovable AI (`LOVABLE_API_KEY`, sem chave do usuário), com o prompt de sistema contendo a base de conhecimento acima e resposta em streaming.
- Envia todo o histórico da conversa a cada chamada; erros de crédito/limite (402/429) mostram mensagem clara no chat com atalho para o Telegram.
- Renderização com markdown simples, indicador de "digitando", visual cyberpunk/vermelho coerente com a página.
- Os CTAs do chat reutilizam a mesma navegação de plano já existente na landing.
