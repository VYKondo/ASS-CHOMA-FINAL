Você é um engenheiro de software sênior. Crie um sistema web monolítico e o mais simples possível de gestão de fazenda, preparado para rodar localmente e fazer deploy com Vercel e banco no Supabase. Use TypeScript estrito (sem `any`, sem decorators, sem ORM), Node.js + Express + `pg` + `bcrypt` + `jsonwebtoken` + `zod` + `cors` + `dotenv`, e React + Vite + TypeScript (CSS simples, sem biblioteca de UI). Escreva código limpo

Estruture como um monolito coeso em um único repositório (evitando excesso de pastas e arquivos fragmentados; o back-end Express também pode servir os arquivos estáticos do front-end em produção quando existirem).

Você tem acesso ao Supabase via MCP: use-o para aplicar/inspecionar o `schema.sql` anexo sem alterar tabelas, triggers, funções (`cadastrar_usuario`, `cadastrar_funcionario`, `criar_tarefa`) ou views (`vw_funcionarios_fazenda`, `vw_tarefas_detalhe`), conferindo colunas, assinaturas de funções e regras diretamente no banco. Chame as funções e views via SQL parametrizado (`$1, $2...`) e configure o `Pool` do `pg` com suporte a SSL para o Supabase (`DB_SSL=true` ou URL SSL).

Escopo (apenas isto):
1. Cadastro e login com bcrypt (10 rounds) e JWT (8h), bloqueando usuário inativo e retornando erro genérico "Credenciais inválidas" no login.
2. Fazendeiro cadastra funcionário (`POST /api/funcionarios` via `cadastrar_funcionario`) e lista funcionários (`GET /api/funcionarios` via `vw_funcionarios_fazenda`).
3. Fazendeiro cria e atribui tarefa (`POST /api/tarefas` via `criar_tarefa`, usando `criadorId` do token) e lista tarefas (`GET /api/tarefas` via `vw_tarefas_detalhe`). A notificação é criada pelo trigger do banco.
4. Usuário autenticado lista notificações (`GET /api/notificacoes`).

Rotas (`/api`):
- `POST /auth/cadastro`, `POST /auth/login`, `GET /auth/me`
- `POST /funcionarios`, `GET /funcionarios` (exige JWT e `perfil === 'fazendeiro'`, senão 403)
- `POST /tarefas`, `GET /tarefas` (POST exige JWT e `perfil === 'fazendeiro'`, senão 403)
- `GET /notificacoes` (exige JWT)

Regras:
- Validar entradas com `zod` (e-mail, senha >= 8, título obrigatório, prazo `YYYY-MM-DD` não passado, `responsavelId` inteiro positivo).
- Mapear erros do Postgres: `23505` -> 409, `42501` -> 403, `23514` -> 422 com a mensagem do erro, demais -> 500. Nunca retornar `senha_hash`.
- CORS liberado para `http://localhost:5173` e para a origem configurada em `FRONTEND_URL` (quando informada).
- Front-end usa `VITE_API_URL` (com fallback para `/api` ou `http://localhost:3333/api`), centraliza `fetch` em `src/api/client.ts`, salva token em `localStorage` e tem telas/visões de Login, Cadastro, Dashboard do Fazendeiro (tarefas, notificações, atalhos para nova tarefa e cadastrar funcionário), Nova Tarefa (com `<select>` de funcionários e feedback de sucesso/erro) e "Dashboard em construção" para outros perfis.

Entregue:
1. Árvore de arquivos compacta e código completo dos arquivos do monolito (incluindo `.env.example`, `package.json`, `tsconfig.json`, back-end e front-end).
2. Passo a passo curto de como conferir no Supabase, rodar localmente e configurar variáveis de ambiente para Vercel + Supabase.