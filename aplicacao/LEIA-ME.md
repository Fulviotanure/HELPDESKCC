# aplicacao/

Código do sistema: Next.js 16 (App Router) + TypeScript + Prisma 7 + PostgreSQL 16 (D-005, D-020).

> **Next.js 16 tem mudanças incompatíveis** com versões anteriores. Antes de escrever código Next, consulte a
> documentação embutida em `node_modules/next/dist/docs/` (aviso do próprio Next em `AGENTS.md`).
> Em uso: Cache Components (`cacheComponents: true`) — rotas que leem o banco chamam `await connection()`.

## Primeira vez

```powershell
# 1. Serviços locais (na raiz do projeto)
docker compose -f infraestrutura/local/docker-compose.yml up -d
# 2. Dependências e variáveis (em aplicacao/)
npm install                       # também gera o cliente do Prisma (postinstall)
Copy-Item .env.exemplo .env       # valores do ambiente local
npm run banco:aplicar             # aplica as migrações
npm run banco:semente             # perfis de fábrica + dados FICTÍCIOS (precisa de SENHA_DEMONSTRACAO no .env)
npm run dev                       # http://localhost:3000
```

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` / `npm run start` | Build e servidor de produção |
| `npm run typecheck` | Verificação de tipos (TypeScript) |
| `npm run lint` | ESLint |
| `npm run test` / `npm run test:observar` | Testes unitários (Vitest) uma vez / observando alterações |
| `npm run test:integracao` | Testes `*.integracao.test.ts` no banco `chamados_teste` (criado e migrado sozinho; precisa do Docker) |
| `npm run telas` | Teste de telas: fotografa as telas no Chrome headless (só tema claro) e confere (servidor no ar; ver `../testes/telas/LEIA-ME.md`) |
| `npm run banco:migrar -- --name <descricao>` | Cria e aplica migração a partir de `prisma/schema.prisma` |
| `npm run banco:aplicar` | Aplica migrações existentes (sem criar novas) |
| `npm run banco:gerar` | Regenera o cliente do Prisma |
| `npm run banco:estudio` | Prisma Studio (ver dados no navegador) |
| `npm run banco:inicializar` | Perfis, equipes e classificações de fábrica + administrador inicial (D-028). Seguro em produção |
| `npm run banco:semente` | Inicialização + dados fictícios (4 empresas, 6 agentes, 8 clientes). Nunca em produção |
| `npm run migracao:agentes -- "<planilha.csv>" [--gravar]` | Agentes reais da exportação do Movidesk → banco local (D-045). Sem `--gravar`, só simula |
| `npm run migracao:empresas -- "<planilha.csv>" [--limite 10] [--gravar]` | N primeiras empresas e seus clientes → banco local (D-046). Rodar depois de `migracao:agentes` |
| `npm run banco:excluir-ficticios [-- --gravar]` | Exclusão lógica de pessoas e empresas `.exemplo` da semente (D-046). Sem `--gravar`, só simula |

O Prisma 7 não gera o cliente sozinho depois de `banco:migrar`: rode `npm run banco:gerar`.

`automacao/sessao.ps1 meio|fim` roda `typecheck`, `lint` e `test` automaticamente.

## Estrutura

| Caminho | Conteúdo |
| --- | --- |
| `src/app/(publico)/` | Telas sem login: `/entrar`, `/esqueci-senha`, `/redefinir-senha`, `/convite/<token>` |
| `src/app/primeiro-acesso/`, `acesso-em-analise/`, `acesso-nao-aprovado/` | Telas de quem entrou pelo Google e ainda não tem acesso liberado (D-027) |
| `src/app/atendimento/` | Área dos agentes (barra lateral recolhível + abas no topo, D-051): Início (`page.tsx`), Dashboard, `tickets/` (lista por visão, `[numero]` com a caixa de resposta `CaixaResposta.tsx`, `novo`, `exportar` CSV) e Configurações (empresas, agentes, clientes, aprovações, equipes, perfis, regras, classificações, serviços, campos, visões, avisos e links úteis). Ações de servidor em `acoes*.ts` de cada pasta |
| `src/app/portal/` | Área dos clientes (provisória até a Etapa 3) |
| `src/app/api/` | `/api/saude` e `/api/auth/*` (Better Auth) |
| `src/proxy.ts` | Triagem otimista: sem cookie de sessão, áreas logadas vão para `/entrar` |
| `src/modulos/acesso/` | Sessão (`sessao.ts`: `exigirArea`, `exigirPermissao`), regras de entrada, Google, primeiro acesso, aprovações, convite, inicialização |
| `src/modulos/permissoes/` | Catálogo de permissões, perfis de fábrica, regras das proteções, serviço de perfis |
| `src/modulos/organizacoes/`, `pessoas/`, `configuracoes/` | Serviços de cadastro (toda função confere a permissão de novo); consulta de CNPJ na BrasilAPI e empresa dos agentes (D-042) |
| `src/modulos/migracao/` | Leitor de CSV e planilha do Movidesk, importação de agentes (D-045), empresas e clientes, e exclusão dos fictícios (D-046); executores em `prisma/importar-*.ts` e `prisma/excluir-ficticios.ts` |
| `src/modulos/documentos/` | CNPJ (numérico e alfanumérico, D-029) e CPF |
| `src/modulos/inicio/` | Avisos e links úteis da página inicial do atendimento (D-051) |
| `src/modulos/chamados/` | `numero.ts` (D-017); Etapa 2: `regras.ts` (status, puro), `servico.ts` (abrir, responder, nota, encaminhar, status, dados — trava de linha + versão), `cliente.ts` (**única** leitura para o cliente), `leitura.ts` (tela do agente), `filas.ts` (D-038), `lote.ts` (lote e CSV), `catalogo.ts`/`arvore.ts` (serviços e campos), `visoes/` (filtro validado → consulta), `texto-rico.ts` (HTML das mensagens limpo com sanitize-html, D-052) |
| `src/componentes/` | Componentes de interface (formulários, abas, paginação, barra lateral, ícones SVG em `Icones.tsx`); `atendimento/` tem a estrutura (barra recolhível, abas: lógica pura em `abas.ts`) |
| `src/lib/armazenamento-local.ts` | Preferências no navegador (barra, abas, rascunhos, filtros): só conveniência, nunca dado que precise persistir |
| `src/lib/` | `banco.ts` (cliente Prisma único), `autenticacao.ts` (Better Auth), `email.ts`, `validacao.ts`, `acao.ts`, `busca.ts`, `datas.ts` (fuso de Brasília) |
| `src/testes/` | Apoio aos testes (banco de teste, substituto do `server-only`) |
| `src/generated/` | Cliente gerado pelo Prisma — não editar, não versionar |
| `prisma/` | `schema.prisma`, `migrations/` (restrições e gatilhos escritos à mão no fim de cada SQL), `inicializar.ts`, `semente.ts` |
| `public/marca/` | Logos (cópia de `documentacao/referencias/marca/`) |
| `public/sons/` | Sons da interface (D-101: expandir a conversa do ticket) |

## Variáveis do .env

Ver `.env.exemplo`. Além do banco: `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`
(sem elas o botão do Google não aparece), `ADMINISTRADOR_INICIAL_EMAIL` (D-028), `SENHA_DEMONSTRACAO` (semente),
`SMTP_*` e `EMAIL_REMETENTE`. E-mails locais chegam no Mailpit: http://localhost:8025.

## Regra de ouro do acesso

Toda página e toda ação de área logada chama `exigirArea` ou `exigirPermissao` (`src/modulos/acesso/sessao.ts`), e o
serviço chamado confere a permissão de novo (`garantirPermissao`). Esconder botão não é proteção.

Cores e fontes: `src/app/globals.css` espelha `documentacao/04_identidade_visual.md` (o teste `src/app/identidade-visual.test.ts`
confere contraste, que não sobrou modo escuro no CSS e se a tabela da documentação bate com o CSS; só existe o tema claro, D-083). Classes Tailwind com os
nomes dos tokens: `bg-fundo`, `bg-superficie`, `text-texto`, `text-texto-secundario`, `bg-primaria`, `bg-destaque`,
`text-link`, `border-borda`, `rounded-campo`, `rounded-cartao`...

Testes unitários ficam junto do código (`*.test.ts`), os de integração também (`*.integracao.test.ts`); testes de
ponta a ponta em `../testes/`.
