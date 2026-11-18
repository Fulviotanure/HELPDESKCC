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
| `npm run banco:migrar -- --name <descricao>` | Cria e aplica migração a partir de `prisma/schema.prisma` |
| `npm run banco:aplicar` | Aplica migrações existentes (sem criar novas) |
| `npm run banco:gerar` | Regenera o cliente do Prisma |
| `npm run banco:estudio` | Prisma Studio (ver dados no navegador) |
| `npm run banco:inicializar` | Perfis, equipes e classificações de fábrica + administrador inicial (D-028). Seguro em produção |
| `npm run banco:semente` | Inicialização + dados fictícios (4 empresas, 6 agentes, 8 clientes). Nunca em produção |

O Prisma 7 não gera o cliente sozinho depois de `banco:migrar`: rode `npm run banco:gerar`.

`automacao/sessao.ps1 meio|fim` roda `typecheck`, `lint` e `test` automaticamente.

## Estrutura

| Caminho | Conteúdo |
| --- | --- |
| `src/app/` | Rotas e telas. Previstos: `(atendente)/`, `(portal)/`. API em `src/app/api/` (`/api/saude` já existe) |
| `src/modulos/` | Regras de negócio por domínio: `chamados/` (já com `numero.ts`), `organizacoes/`, `pessoas/`, `sla/`, `pesquisa/`, `notificacoes/`, `anexos/`, `permissoes/` |
| `src/componentes/` | Componentes de interface reutilizáveis |
| `src/lib/` | Infraestrutura compartilhada: `banco.ts` (cliente Prisma único); depois fila, e-mail, armazenamento |
| `src/generated/` | Cliente gerado pelo Prisma — não editar, não versionar |
| `prisma/` | `schema.prisma`, `migrations/` (restrições e gatilhos escritos à mão no fim de cada SQL), `inicializar.ts`, `semente.ts` |
| `src/testes/` | Apoio aos testes (banco de teste, substituto do `server-only`) |
| `public/marca/` | Logos (cópia de `documentacao/referencias/marca/`) |

Cores e fontes: `src/app/globals.css` espelha `documentacao/04_identidade_visual.md`. Classes Tailwind com os
nomes dos tokens: `bg-fundo`, `bg-superficie`, `text-texto`, `text-texto-secundario`, `bg-primaria`, `bg-destaque`,
`text-link`, `border-borda`, `rounded-campo`, `rounded-cartao`...

Testes unitários ficam junto do código (`*.test.ts`), os de integração também (`*.integracao.test.ts`); testes de
ponta a ponta em `../testes/`.
