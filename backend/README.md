# Clínica Backend

Backend simples em Node.js + Express + MySQL com CRUD para o sistema de clínica.

## O que tem aqui

- `server.js` → arquivo principal, liga tudo
- `db.js` → conexão com o banco e criação automática das tabelas
- `routes/` → define os endereços (URLs) da API
- `controllers/` → o código que faz as consultas no banco

## Pré-requisitos

- Node.js instalado
- MySQL rodando (XAMPP/WAMP serve)

## Passo a passo

**1. Instalar as dependências**

```bash
npm install
```

**2. Configurar o banco**

Renomeie o arquivo `.env.example` para `.env`. Se você usa XAMPP com configuração padrão, não precisa mudar nada.

**3. Rodar o servidor**

```bash
node server.js
```

Se aparecer `✓ Servidor rodando em http://localhost:3000`, funcionou. As tabelas são criadas automaticamente no banco, não precisa rodar nenhum SQL na mão.

Na primeira vez que o servidor sobe, ele também cria um administrador padrão para você conseguir logar:

```
email: admin@clinica.com
senha: admin123
```

## Login

```
POST /auth/login
{ "email": "admin@clinica.com", "senha": "admin123" }
```

Retorna um token + os dados do usuário (incluindo o campo `perfil`). As outras rotas de auth disponíveis: `POST /auth/register` (só ADMIN, cria login de Secretária ou outro Administrador), `POST /auth/logout`, `GET /auth/me`.

## Perfis de acesso (RBAC)

O sistema tem três perfis, cada um com seu próprio login e permissões — ver `middlewares/auth.js` para o detalhe de cada rota:

| Perfil | Como logar | O que pode fazer |
|---|---|---|
| **Administrador** | `admin@clinica.com` / `admin123` (criado automaticamente) | Acesso total: cadastra profissionais e secretárias, gerencia disponibilidade, exclui registros |
| **Secretária** | Criada pelo Administrador (tela "Cadastrar Profissional", aba Secretária) | Cadastra/edita pacientes, marca e gerencia consultas, vê lista de profissionais |
| **Profissional** | Criado pelo Administrador (tela "Cadastrar Profissional") | Vê só os próprios pacientes e a própria agenda — sem cadastrar nada |

⚠️ **As sessões ficam em memória** (não é JWT, é um `Map` dentro do `authController.js`). Isso significa que **toda vez que o backend é reiniciado, todo mundo precisa logar de novo** — os tokens antigos somem. Isso é esperado, não é bug.

## Endpoints disponíveis

| Recurso | URL base |
|---|---|
| Login | `/auth` |
| Pacientes | `/pacientes` |
| Profissionais | `/profissionais` |
| Consultas | `/consultas` |
| Administradores | `/administradores` |
| Disponibilidade | `/disponibilidade` |
| Prof_disponibilidade | `/prof-disponibilidade` |

Cada recurso (exceto auth) aceita:

- `GET /recurso` → lista tudo
- `GET /recurso/:id` → busca um
- `POST /recurso` → cria um (manda os dados em JSON)
- `PUT /recurso/:id` → atualiza
- `DELETE /recurso/:id` → exclui

## Conectando com o front (Lovable rodando local)

1. Rode este backend (`node server.js`) — fica em `http://localhost:3000`
2. No projeto do front, crie um `.env` com `VITE_API_URL=http://localhost:3000`
3. No `.env` deste backend, confira se `FRONTEND_ORIGIN` tem a porta certa do front (ex: `http://localhost:5173` ou `:8080`, dependendo do que o Vite mostrar no terminal)
4. Rode o front com `npm run dev` e acesse pelo navegador

## Testando

Use o Postman, Insomnia, ou o próprio front. Exemplo de teste rápido no navegador: abra `http://localhost:3000/pacientes` (deve mostrar uma lista vazia `[]` no início).
