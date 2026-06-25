# NeuroSpectrum (MenteClínica)

Sistema de gestão de clínica (pacientes, profissionais, agenda e consultas),
com controle de acesso por perfil (Administrador, Secretária, Profissional).

Projeto acadêmico — CST em Análise e Desenvolvimento de Sistemas.

## Estrutura do repositório

```
neurospectrum/
├── backend/    → API (Node.js + Express + MySQL)
└── frontend/   → Interface (React + TypeScript + TanStack Router)
```

Cada pasta tem seu próprio `package.json` e roda de forma independente —
veja `backend/README.md` para detalhes da API.

## Pré-requisitos

- **Node.js** (v18 ou mais recente) — [nodejs.org](https://nodejs.org)
- **MySQL** rodando localmente. Mais simples com **XAMPP**
  ([apachefriends.org](https://www.apachefriends.org)): instale, abra o painel
  de controle e clique **Start** no MySQL.

## Como rodar (do zero)

### 1. Clonar o repositório

```bash
git clone <URL-deste-repositório>
cd neurospectrum
```

### 2. Backend

```bash
cd backend
cp .env.example .env
npm install
npm run dev
```

Se aparecer `✓ Servidor rodando em http://localhost:3000`, está no ar. Na
primeira execução, ele cria o banco, as tabelas, e um administrador padrão:

```
email: admin@clinica.com
senha: admin123
```

### 3. Frontend (em outro terminal)

```bash
cd frontend
npm install
npm run dev
```

O terminal vai mostrar o endereço local (`http://localhost:8080` ou
`:5173`, dependendo da configuração). Abra esse endereço no navegador.

### 4. Login

Acesse a tela inicial, escolha um perfil e entre com:

```
email: admin@clinica.com
senha: admin123
```

Esse é o Administrador. Com ele logado, use a tela **Cadastrar
Profissional** para criar logins de Secretária e de Profissionais de saúde
— cada perfil tem sua própria visão do sistema.

## Se as portas não coincidirem

O front e o backend precisam saber o endereço um do outro. Se o terminal do
backend mostrar uma porta diferente de 3000, ou o do front mostrar uma porta
diferente de 8080, ajuste:

- **`backend/.env`** → `FRONTEND_ORIGIN=http://localhost:<porta do front>`
- **`frontend/.env`** (crie esse arquivo) → `VITE_API_URL=http://localhost:<porta do backend>`

Depois de editar, reinicie os dois terminais (Ctrl+C e rode de novo).

## Problemas comuns

| Sintoma | Causa provável | Solução |
|---|---|---|
| Backend trava ao iniciar, menciona conexão | MySQL não está rodando | Inicie o MySQL (XAMPP) antes |
| `EADDRINUSE` ao iniciar o backend | Porta já em uso por outro processo | Troque `PORT` no `.env`, ou finalize o processo antigo |
| Login dá "Failed to fetch" no front | Front e backend em portas diferentes do esperado | Veja a seção acima sobre portas |
| Precisei logar de novo depois de reiniciar o backend | Esperado — sessões ficam em memória, não persistem entre reinícios | Logue de novo |
| Botão de uma tela "não leva a lugar nenhum" | Cache do Vite desatualizado | Pare o front, apague `frontend/node_modules/.vite` e `frontend/src/routeTree.gen.ts`, suba de novo |

## Tecnologias

**Backend:** Node.js, Express, MySQL (mysql2), bcryptjs
**Frontend:** React, TypeScript, TanStack Router, Tailwind CSS, shadcn/ui
