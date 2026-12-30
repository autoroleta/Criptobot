# Cadastro obrigatório para o modo demo

## Objetivo
Exigir uma conta para abrir o painel do AutoRoleta e oferecer, na própria tela de acesso, um modal simples de cadastro com nome, telefone, e-mail e senha.

## Implementação
- Criar um perfil seguro vinculado à conta para guardar nome e telefone, com acesso restrito ao próprio usuário.
- Manter a entrada por e-mail e senha para quem já possui conta.
- Adicionar no bloqueio de acesso ao `/autoroleta` o botão “Criar conta grátis”, abrindo o modal de cadastro.
- Validar nome, telefone brasileiro, e-mail e senha antes do envio.
- Criar a conta com confirmação por e-mail; após o cadastro, informar claramente que o usuário deve confirmar o e-mail para acessar o demo.
- Tratar e-mail ou telefone já cadastrado com mensagem clara e opção de voltar ao login.
- Manter o painel e todas as regras do modo demo inalterados.

## Segurança e dados
- O cadastro será vinculado à autenticação já existente.
- Nome e telefone ficarão em uma tabela de perfis protegida; cada usuário verá apenas os próprios dados.
- O banco também validará limites e unicidade do telefone, além das validações da tela.

## Validação
- Testar cadastro inválido, cadastro válido, estado de confirmação por e-mail e login existente.
- Conferir o modal e o acesso em computador e celular, sem cortes ou rolagem lateral.
