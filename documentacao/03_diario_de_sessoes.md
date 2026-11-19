# Diário de Sessões

Uma linha por sessão, a mais recente no topo. Preenchido por `automacao/sessao.ps1 fim -Resumo "..."`.

<!-- NOVAS SESSÕES ENTRAM LOGO ABAIXO DESTA LINHA -->
- **19/11/2026** – Login Google validado; decidir pendências da Etapa 1 e seguir para a Etapa 2: Login Google validado com o Google real; D-035 (agente só com e-mail do domínio, com teste) e D-036 (cliente com CNPJ existente mantido). Commit 35fd184. (10 arquivos alterados)
- **18/11/2026** – Construir a Etapa 1 (cadastros e acesso) conforme especificação aprovada: Etapa 1 construída (passos 1-8): esquema, permissões, Better Auth + Google, primeiro acesso e aprovações, convite, organizações, pessoas, perfis, equipes, regras e classificações; revisão do auditor e do testador corrigida (D-034); 38 testes unitários e 91 de integração. Pendentes: duas decisões do usuário e credenciais do Google. (142 arquivos alterados)
- **18/11/2026** – Etapa 1: login Google, primeiro acesso de agente e cliente, admin inicial: Especificação 01 revista: login Google, primeiro acesso (agente escolhe cargo e aguarda admin; cliente informa empresa e CNPJ), fila de aprovações, admin inicial (D-027, D-028) (4 arquivos alterados)
- **18/11/2026** – Etapa 1: especificação de cadastros e acesso: Especificação da Etapa 1 (cadastros e acesso) escrita para aprovação; decisões D-024 convite, D-025 sem 2FA, D-026 perfis configuráveis (4 arquivos alterados)
- **18/11/2026** – Comparar bibliotecas de autenticação para a Etapa 1: Autenticação escolhida: Better Auth, núcleo + TOTP (D-023); sessao.ps1 passa a rodar npm audit de produção (3 arquivos alterados)
- **18/11/2026** – Reinstalar skills úteis do Prisma na raiz e primeiro commit: Skills prisma-cli e prisma-client-api instaladas em .claude/skills (D-022); primeiro commit do projeto (33 arquivos alterados)
- **18/11/2026** – Etapa 0 - Fundação: git, Next.js, Docker local, Prisma, testes: Etapa 0 concluída: Next.js 16 + Prisma 7 + Vitest em aplicacao/, Docker local (PostgreSQL, Redis, Mailpit), tema da identidade visual, /api/saude, git iniciado (D-020, D-021) (39 arquivos alterados)
- **18/11/2026** – Q-02: identidade visual com as cores do Conciliador Contábil: Q-02 respondida: paleta índigo #2B117C + verde #28DB89 medida no logo oficial, modo claro/escuro com contraste WCAG conferido, prévia visual e logos salvos (D-019) (10 arquivos alterados)
- **18/11/2026** – Limpar imagens Docker e repositório git antigos; responder Q-01: Docker já desinstalado (imagens sumiram junto); repositório GitHub mantido; Q-01 respondida: numeração continua a do Movidesk (D-017); arquivo_morto descartado pelo usuário (D-018) (7 arquivos alterados)
- **18/11/2026** – Recomeço do zero: tentativa Frappe compactada em `arquivo_morto/` e removida (pasta, containers e volumes); backups do GLPI apagados; estrutura em português criada; documentação central, registro de decisões e roteiro de sessão escritos.
