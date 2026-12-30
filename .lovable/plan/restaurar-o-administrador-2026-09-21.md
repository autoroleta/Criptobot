# Restaurar o administrador

## Resultado
- Manter o acesso administrativo somente por e-mail e senha.
- Permitir recriar `datacompy71@gmail.com` diretamente na tela de acesso, já que o banco foi zerado.
- Conceder a permissão de administrador apenas a esse endereço.

## Implementação
- Criar uma ação protegida no backend que só funciona enquanto não existir administrador.
- Validar o e-mail permitido no backend, criar a conta com a senha informada e atribuir a função `admin`.
- Na tela de acesso, oferecer “Criar meu acesso” quando o login falhar por conta inexistente.
- Após a criação, entrar normalmente e abrir o painel administrativo.

## Validação
- Confirmar que a conta foi criada, possui função de administrador e abre `/admin`.
- Confirmar que outro e-mail não consegue usar a criação inicial.
