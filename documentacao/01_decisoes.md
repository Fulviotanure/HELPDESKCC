# Registro de Decisões

Toda decisão importante do projeto fica aqui: técnica, de regra de negócio, de escopo ou de processo.
Este arquivo **prevalece** sobre os demais documentos quando houver conflito.

## Como usar

- **Atualizar a cada novo tipo de pedido/comando.** Ao terminar uma tarefa, pergunte: "alguma escolha foi feita que
  outra pessoa (ou outra sessão de IA) precisaria saber para não desfazer?" Se sim, registre.
- Novas decisões entram **no topo da lista** com o próximo número livre (`D-NNN`). Atalho:
  `.\automacao\sessao.ps1 decisao -Titulo "..." -Decisao "..." -Motivo "..."`.
- Não apague decisões antigas: marque como **Substituída por D-NNN** e mantenha o texto.
- Situações: **Vigente** · **Substituída** · **Em revisão**.
- Datas no formato `dd/mm/aaaa`.

Modelo:

```markdown
### D-NNN – Título curto
- **Data:** dd/mm/aaaa · **Situação:** Vigente
- **Contexto:** o que motivou a decisão.
- **Decisão:** o que foi decidido.
- **Motivo:** por que esta opção e não outra.
- **Impacto:** o que muda (arquivos, módulos, regras).
```

---

## Decisões

<!-- NOVAS DECISÕES ENTRAM LOGO ABAIXO DESTA LINHA -->

### D-022 – Skills oficiais do Prisma instaladas de forma seletiva
- **Data:** 18/11/2026 · **Situação:** Vigente
- **Contexto:** O prisma init baixa 11 skills de IA (github prisma/skills) em .agents, .claude e .windsurf de aplicacao/. Foram removidas na Etapa 0 sem consulta; o usuário pediu para aproveitar as úteis.
- **Decisão:** Instaladas em .claude/skills/ da raiz só prisma-cli (versão 7.9.1, hash f1e28c22…) e prisma-client-api (7.9.1, hash 5dcc0793…), as mesmas que o CLI 7.10.1 baixa, conteúdo lido antes. Não instaladas: prisma-orm-setup (direciona projetos novos ao Prisma 8 RC), prisma-postgres*, prisma-compute (produtos pagos, contra D-007), prisma-mongodb-upgrade, prisma-upgrade-v7, prisma-driver-adapter-implementation. CLAUDE.md proíbe prisma dev, Prisma Postgres, Accelerate e Prisma 8 sem decisão. Atualizar as skills só junto com uma atualização do Prisma.
- **Motivo:** Referência oficial de comandos e consultas ajuda a partir da Etapa 1, sem empurrar produtos pagos nem gastar contexto com o que não usamos.
- **Impacto:** .claude/skills/, CLAUDE.md.

### D-021 – Escopo da Etapa 0 ajustado: login na Etapa 1, armazenamento S3 na Etapa 4
- **Data:** 18/11/2026 · **Situação:** Vigente
- **Contexto:** O roteiro previa login e MinIO na Etapa 0. Login depende do cadastro de pessoas e perfis (Etapa 1). A imagem comunitária do MinIO deixou de ser distribuída livremente em 2025.
- **Decisão:** Login/autenticação passa para a Etapa 1, junto com pessoas e perfis. O armazenamento de anexos compatível com S3 (escolher entre MinIO, SeaweedFS, RustFS ou o próprio R2 em modo dev) entra na Etapa 4, com decisão própria.
- **Motivo:** Não construir autenticação sem o modelo de pessoas; não depender de imagem de futuro incerto antes de precisar.
- **Impacto:** Seção 18 da documentação central.

### D-020 – Versões e ferramentas da fundação
- **Data:** 18/11/2026 · **Situação:** Vigente
- **Contexto:** Etapa 0. O 'latest' do Prisma no npm aponta para 8.0.0-rc (pré-lançamento).
- **Decisão:** Next.js 16.4.6 (App Router, Cache Components, Turbopack), React 19.3, TypeScript 5, Tailwind 4.3; Prisma 7.10.1 (última estável) com @prisma/adapter-pg e cliente gerado em src/generated/prisma; Vitest 5.1 (ambiente node); ESLint do Next; Node 24 (@types/node ^24). Local: postgres:16.10-alpine, redis:7.4-alpine, axllent/mailpit:v1.27. Extensões pg_trgm e unaccent na migração inicial. Tokens de cor com light-dark() no globals.css. npm allowScripts liberado só para prisma e @prisma/engines. As 'skills' de IA que o prisma init baixa (.agents, .claude, .windsurf) não são mantidas no projeto.
- **Motivo:** Versões estáveis e atuais; Prisma 8 só depois de sair do RC, com decisão própria.
- **Impacto:** aplicacao/, infraestrutura/local/.

### D-019 – Identidade visual: índigo e verde do logo do Conciliador (Q-02)
- **Data:** 18/11/2026 · **Situação:** Vigente
- **Contexto:** Q-02. O usuário enviou a pasta de logos (Google Drive) e um texto de referência com azul #0B5394 e verde #2E7D32, liberando ajustes para ficar mais bonito.
- **Decisão:** Cores medidas no logo oficial: índigo #2B117C (principal) e verde #28DB89 (destaque). O texto de referência não corresponde ao logo e foi descartado. Paleta completa com modo claro e escuro, neutros levemente arroxeados, verde nunca como texto em fundo claro, fonte Inter e ícones Lucide. Especificação em documentacao/04_identidade_visual.md; prévia em documentacao/referencias/marca/previa_paleta.html; logos em documentacao/referencias/marca/.
- **Motivo:** A marca real é o logo; todos os pares de texto passam no WCAG AA (contraste conferido por script).
- **Impacto:** Tema da aplicação (variáveis CSS/Tailwind) na Etapa 0, e-mails, tela de login, portal.

### D-018 – Descarte do arquivo morto
- **Data:** 18/11/2026 · **Situação:** Vigente
- **Contexto:** O usuário apagou a pasta arquivo_morto/ (backup compactado da tentativa Frappe) em 18/11/2026, de propósito.
- **Decisão:** Não manter backup local das tentativas anteriores. A pasta arquivo_morto/ sai da estrutura obrigatória. O conhecimento útil está em 00_documentacao_central.md e referencias/levantamento_movidesk.md; o código Frappe sobrevive só no GitHub (Fulviotanure/helpdesk), sem os 2 últimos commits.
- **Motivo:** Decisão do usuário: recomeço limpo.
- **Impacto:** D-014, D-015, sessao.ps1, LEIA-ME.md, .gitignore.

### D-017 – Numeração dos chamados continua a do Movidesk (Q-01)
- **Data:** 18/11/2026 · **Situação:** Vigente
- **Contexto:** Q-01 da documentação central: formato do protocolo.
- **Decisão:** Número inteiro sequencial, exibido como #N (assunto de e-mail: [Chamado #N]). Chamados migrados mantêm o número do Movidesk; na virada a sequência do PostgreSQL é ajustada para o maior número migrado + 1. A abertura no sistema novo só é liberada depois da migração delta, com o Movidesk congelado, para não haver colisão. No desenvolvimento a sequência começa em 1 com dados fictícios.
- **Motivo:** Clientes e equipe continuam usando os números que já conhecem; cada chamado tem um único número, sem campo de referência paralelo.
- **Impacto:** Modelo do chamado (campo numero, sequência), e-mails, migração (seção 16), roteiro da virada.

### D-016 – Roteiro de sessão e registro de decisões obrigatórios
- **Data:** 18/11/2026 · **Situação:** Vigente
- **Contexto:** tentativas anteriores perderam contexto entre sessões e acumularam documentos espalhados.
- **Decisão:** toda sessão de trabalho segue `automacao/sessao.ps1` (`inicio` → `meio` → `fim`). Toda decisão vai
  para este arquivo; o estado atual fica em `02_estado_atual.md`; o histórico curto em `03_diario_de_sessoes.md`.
- **Motivo:** um ponto de entrada único e uma verificação de fechamento evitam retrabalho e decisões esquecidas.
- **Impacto:** `CLAUDE.md`, `LEIA-ME.md`, `automacao/`.

### D-015 – Estrutura de pastas em português
- **Data:** 18/11/2026 · **Situação:** Vigente (sem `arquivo_morto/` desde D-018)
- **Contexto:** recomeço do zero.
- **Decisão:** raiz com `documentacao/`, `aplicacao/`, `infraestrutura/`, `testes/`, `migracao/` e `automacao/`.
  Nenhum arquivo solto na raiz além de `LEIA-ME.md`, `CLAUDE.md` e configurações de ferramentas.
  O mapa fica em `LEIA-ME.md`.
- **Motivo:** organização previsível e coerente com o princípio de português nativo.
- **Impacto:** todas as pastas; o `sessao.ps1` confere a estrutura.

### D-014 – Remoção das tentativas GLPI e Frappe
- **Data:** 18/11/2026 · **Situação:** Vigente
- **Contexto:** recomeço do zero (D-004).
- **Decisão:** apagados a pasta `helpdesk/` (Frappe), a documentação antiga (`documentacao/` fases 1–6,
  `ferramentas_engenharia_reversa/`), os agentes específicos do Frappe, o índice `.codegraph/`, os containers e
  volumes Docker `conciliador-helpdesk` e os backups do GLPI. Antes, a tentativa Frappe e os documentos antigos
  foram compactados em `arquivo_morto/tentativa_frappe_helpdesk_2026-11-18.tar.gz` (com o histórico git, sem
  `.env` nem `node_modules`). O conteúdo útil foi consolidado em `00_documentacao_central.md`.
- **Motivo:** limpar o espaço de trabalho sem perder o conhecimento.
- **Impacto:** o repositório no GitHub (`helpdesk`) continua existindo sem os 2 últimos commits locais. O arquivo
  compactado foi descartado depois (D-018).

### D-013 – Nomes do domínio em português
- **Data:** 18/11/2026 · **Situação:** Vigente
- **Contexto:** o Frappe exigiu ~1.330 traduções e ainda deixou textos e status em inglês.
- **Decisão:** telas, mensagens, e-mails e nomes do domínio no código (tabelas, colunas, funções de negócio, rotas)
  em português sem acentos nos identificadores (ex.: `chamado`, `organizacao`, `prazoSolucao`). Nomes exigidos por
  ferramentas ficam como são.
- **Motivo:** eliminar camada de tradução e manter o vocabulário do negócio.
- **Impacto:** todo o código da `aplicacao/`.

### D-012 – Segurança de perfis e histórico
- **Data:** 18/11/2026 · **Situação:** Vigente
- **Contexto:** o Movidesk permite que N2/CS/Financeiro alterem perfis de acesso; o Frappe permitia editar
  comentários de outros e registros de atividade.
- **Decisão:** só o Administrador altera perfis de acesso; agente edita apenas as próprias notas (Supervisor e
  Administrador editam as de outros); registros automáticos do chamado são imutáveis; toda regra vale no servidor.
- **Motivo:** impedir elevação de privilégio e adulteração do histórico.
- **Impacto:** módulo de permissões, linha do tempo, testes de segurança.

### D-011 – Grade com visões salvas como tela principal
- **Data:** 18/11/2026 (requisito desde 11/11/2026) · **Situação:** Vigente
- **Decisão:** a tela principal do atendente é a grade com visões salvas (pessoais ou compartilhadas); Kanban é
  modo alternativo opcional.
- **Motivo:** no Movidesk ~95% do trabalho acontece na grade.

### D-010 – Pesquisa de satisfação no modelo Movidesk
- **Data:** 16/11/2026 · **Situação:** Vigente
- **Decisão:** Resolvido/Não resolvido + nota 0–10, comentário obrigatório se "Não resolvido"; "Não resolvido"
  reabre, "Resolvido" fecha; avaliações visíveis só para Supervisor e Administrador.
- **Motivo:** mantém a métrica usada hoje pela empresa.

### D-009 – Fechamento automático em 30 dias
- **Data:** 16/11/2026 · **Situação:** Vigente (substitui a regra de 48 h dos estudos iniciais)
- **Decisão:** chamado "Resolvido" sem nova interação por 30 dias passa a "Fechado"; prazo configurável.

### D-008 – SLA: calendário e metas
- **Data:** 11/11/2026 (regra do GLPI, mantida no Frappe) · **Situação:** Vigente
- **Decisão:** segunda a sexta, 08h–18h, feriados nacionais; Urgente 1 h (1ª resposta) / 8 h (solução); demais
  4 h / 3 dias úteis; "Aguardando cliente" pausa o relógio.

### D-007 – Hospedagem em VPS própria
- **Data:** 16/11/2026 · **Situação:** Vigente
- **Decisão:** produção em VPS própria com Docker, atrás do Cloudflare; backups com cópia externa.
- **Motivo:** custo baixo (R$ 60–120/mês no início) e controle total.

### D-006 – Migração completa do Movidesk, só no final; dados fictícios até lá
- **Data:** 16/11/2026 · **Situação:** Vigente
- **Decisão:** migrar empresas, pessoas, serviços, chamados, ações e anexos pela API pública do Movidesk, apenas
  antes da virada. Até lá, somente dados fictícios em todo o projeto.
- **Motivo:** proteger dados reais e não travar a construção.

### D-005 – Tecnologia: Next.js + TypeScript + PostgreSQL
- **Data:** 18/11/2026 · **Situação:** Vigente
- **Decisão:** Next.js (App Router) com TypeScript, PostgreSQL 16 (`pg_trgm`), Redis + BullMQ para tarefas em
  segundo plano, armazenamento S3 compatível (R2/MinIO). ORM proposto: Prisma (confirmar na Etapa 0).
- **Motivo:** uma linguagem de ponta a ponta, ecossistema amplo, retoma o plano original das fases 2–6.
- **Impacto:** estrutura de `aplicacao/` e `infraestrutura/`.

### D-004 – Recomeçar com sistema próprio, do zero
- **Data:** 18/11/2026 · **Situação:** Vigente
- **Contexto:** adaptar o Frappe Helpdesk consumiu tempo com tradução e com regras pensadas de outra forma.
- **Decisão:** abandonar o Frappe e construir um sistema de chamados próprio.
- **Motivo:** ver seção 1 da documentação central.

### D-003 – Usar o Frappe Helpdesk
- **Data:** 16/11/2026 · **Situação:** Substituída por D-004
- **Decisão:** central sobre versão própria do Frappe Helpdesk v16.1.0.

### D-002 – Usar o GLPI
- **Data:** 11/11/2026 · **Situação:** Substituída por D-003
- **Decisão:** GLPI 12 no lugar de desenvolver um sistema próprio.

### D-001 – Construir sistema próprio (Next.js + PostgreSQL)
- **Data:** 11/11/2026 · **Situação:** Substituída por D-002 (e retomada em D-004/D-005)
- **Decisão:** plataforma própria inspirada no Movidesk, documentada nas fases 1–6.
