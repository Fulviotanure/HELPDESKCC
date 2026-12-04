# Documentação Central – Sistema de Chamados do Conciliador Contábil

Base única de conhecimento do projeto. Reúne tudo o que se sabe sobre as necessidades do sistema, consolidado em
18/11/2026 a partir do levantamento do Movidesk e das três tentativas anteriores (sistema próprio planejado, GLPI e
Frappe Helpdesk).

- Decisões e o motivo de cada uma: [01_decisoes.md](01_decisoes.md) — prevalece sobre este documento em caso de conflito.
- Onde o trabalho parou e o próximo passo: [02_estado_atual.md](02_estado_atual.md).
- Especificações detalhadas por módulo: [modulos/](modulos/) (criadas à medida que cada módulo for construído).
- Levantamento estrutural do Movidesk: [referencias/levantamento_movidesk.md](referencias/levantamento_movidesk.md).
- Cores, tipografia e logo: [04_identidade_visual.md](04_identidade_visual.md).

Legenda de situação dos requisitos: **Confirmado** (decidido ou observado no uso real) · **Proposto** (sugerido nos
estudos, ainda sem confirmação do negócio) · **Em aberto** (precisa de decisão; listado na seção 17).

---

## 1. Visão geral

| Item | Descrição |
| --- | --- |
| O quê | Central de chamados (service desk) própria do **Conciliador Contábil**, construída do zero |
| Substitui | Movidesk (`conciliador-contabil2.movidesk.com`, "Conciliador Contábil – Central de serviços") |
| Quem abre chamados | Clientes: escritórios contábeis e empresas que usam o Conciliador |
| Quem atende | Equipe interna (suporte N1/N2, CS, financeiro, treinadores, supervisão, administração) |
| Porte atual (Movidesk, 13/11/2026) | ~2,1 mil empresas, ~6,8 mil pessoas, ~8,9 mil clientes, 22 agentes ativos, 77 macros |
| Idioma | Português do Brasil em tudo: telas, e-mails, mensagens de erro, documentação e nomes do domínio no código |
| Região | Fuso `America/Sao_Paulo`, datas `dd/mm/aaaa`, moeda R$ |

### Por que construir do zero (lições das tentativas anteriores)

| Tentativa | Período | O que travou |
| --- | --- | --- |
| GLPI 12 | 11–16/11/2026 | Pensado para TI/ativos; sem Kanban de chamados; adaptação pesada por plugins |
| Frappe Helpdesk (versão própria) | 16–18/11/2026 | ~1.640 textos em inglês (foram ~1.330 traduções e ainda sobraram ~350 fixos no código); status nativos em inglês que não podiam ser renomeados; regras divergentes do negócio (qualquer agente editava comentários de outros, histórico do chamado adulterável pela API); licença AGPL; manutenção de um código grande que não é nosso |

**Conclusão:** adaptar um produto pensado de outra forma consome mais do que construir o necessário. O sistema
novo nasce em português, com as regras do negócio no servidor e só com o que o Conciliador usa.

---

## 2. Princípios do projeto

1. **Português nativo.** Nada de camada de tradução sobre telas em inglês. Nomes do domínio (tabelas, campos,
   funções de negócio, rotas) em português; nomes impostos pelas ferramentas (ex.: `page.tsx`, `package.json`)
   ficam como são.
2. **Regras no servidor.** Toda permissão e validação vale na API, não só na tela. A tela apenas reflete.
3. **Histórico imutável.** Nada do que aconteceu no chamado (mensagens, notas, mudanças de status, atribuições,
   anexos) pode ser apagado ou adulterado; correções geram novo registro.
4. **Isolamento entre clientes.** Um cliente nunca vê dados de outra empresa, nem notas internas.
5. **Configurável sem programar** onde o negócio muda com frequência: catálogo de serviços, campos adicionais,
   respostas prontas, SLA, feriados, textos de e-mail.
6. **Grid primeiro.** A tela principal do atendente é a grade com visões salvas; Kanban é secundário.
7. **Mudanças pequenas e documentadas.** Cada decisão vai para `01_decisoes.md`; cada sessão segue o roteiro
   de início, meio e fim (`automacao/sessao.ps1`).
8. **Dados fictícios até a migração.** Nenhum dado real de cliente no repositório, em testes, em prompts ou na
   documentação.

---

## 3. Perfis, equipes e permissões

### 3.1 Perfis de acesso (Confirmado, a partir do Movidesk; ajustes marcados)

| Perfil | Tipo | Pode |
| --- | --- | --- |
| **Cliente** | Externo | Abrir chamados em seu nome; ver **somente os seus**; responder; aprovar solução; responder pesquisa |
| **Cliente Gestor** | Externo | Tudo do Cliente + ver os chamados **de toda a sua empresa** |
| **Atendente N1** | Interno | Ver e editar todos os chamados; responder; nota interna; cadastrar **apenas clientes** (pessoas); ver empresas; **não exclui nada** |
| **Atendente N2 / CS / Financeiro-ADM** | Interno | Tudo do N1 + cadastrar e excluir pessoas e empresas; base de conhecimento; macros compartilhadas; gatilhos; regras de associação |
| **Supervisor** | Interno | Tudo do N2 + editar/excluir comentários de outros; ver avaliações da pesquisa; relatórios e indicadores globais |
| **Administrador** | Interno | Tudo + parâmetros da conta, equipes, perfis de acesso, serviços, status, urgências, SLA, campos adicionais |

Regras de segurança derivadas:

- **Perfis configuráveis com proteção contra elevação de privilégio (D-026):** a tabela acima é a configuração
  inicial; perfis podem ser criados e editados por quem tem a permissão "gerenciar perfis", mas ninguém concede
  permissão que não tem, ninguém altera o próprio perfil, e o perfil Administradores é protegido. No Movidesk, CS,
  Financeiro/ADM e N2 podiam elevar os próprios privilégios — **não replicar.**
- N1 só cadastra pessoas com perfil Cliente; N2 e acima cadastram Cliente e Agente.
- Agente **edita ou exclui somente os próprios comentários/notas**; Supervisor e Administrador podem editar os de
  outros. Autoria nunca muda depois de criada.
- Registros automáticos do chamado (mudança de status, atribuição, anexo) **não são editáveis por ninguém**.

### 3.2 Equipes (Confirmado)

Suporte – N1, Suporte – N2, CS, Adm/Financeiro, Treinadores, Supervisão, Gerência, Administradores.
Um agente pode pertencer a várias equipes.

### 3.3 Distribuição (Confirmado)

- Todo chamado novo cai na equipe **Suporte – N1**; as demais equipes só recebem por **transferência**.
- Atendente vê e edita **todos** os chamados (sem restrição por equipe): abre qualquer um por busca ou link.
- **Filas** (D-038): fila = equipe; cada perfil define as filas que pode acompanhar ("Novos" da fila escolhida no
  menu). O N1 define o serviço e encaminha para a fila de destino ou direto para um agente dela; "Novos" mostra o
  que chegou à fila e ainda não teve resposta (D-039).
- Atribuição automática dentro da equipe (rodízio ou por carga) respeitando a **disponibilidade** do agente:
  Ativo → Ausente → Indisponível (férias). O próprio agente troca sua disponibilidade.

---

## 4. Cadastro de pessoas e organizações

No Movidesk tudo é "Pessoa", com **tipo** (Pessoa, Empresa, Departamento) e **perfil** (Agente e/ou Cliente). No novo sistema **não existe departamento** (D-075): o fluxo é empresa → pessoa → chamado.
O sistema novo pode separar em tabelas, mas precisa cobrir:

### 4.1 Empresa / organização (Confirmado)

- Nome fantasia, razão social, CNPJ/CPF (único), ramo de atividade, inscrições estadual/municipal, e-mail
  principal, telefones, endereço completo, situação (Ativo, Em implantação, Bloqueado, Inativo), observações internas.
- **Domínios de e-mail** da empresa (vários) para associar automaticamente quem se cadastra ou escreve.
- Sem departamentos (D-075): a pessoa pertence à empresa e o chamado é da pessoa.
- **Classificação**: ATENÇÃO, CONSOLIDADO, INSATISFEITO, MATERNIDADE, PRIME, TESTANDO (lista editável).
- **Campos adicionais** usados hoje: Banco de dados (DB, DB_2), Layout do sistema contábil, CNPJ/CPF da empresa
  contábil, CS responsável, Extrato automático, Pacote + conhecimento, Vendedor responsável.
- SLA ou calendário diferenciado por empresa (Proposto).

### 4.2 Pessoa (Confirmado)

- Nome, usuário/login, senha (ou SSO), CPF, código de referência (e adicional), foto, cargo, superior hierárquico,
  perfil de acesso, classificação.
- **Pode pertencer a mais de uma empresa**.
- E-mails tipados (Pessoal, Profissional, Customer Success), um principal.
- Outros contatos (celular, comercial, WhatsApp) com consentimento (opt-in).
- Endereços, fuso e idioma, assinatura (agentes), observações, anexos.
- Agente: equipes, preferências de notificação, disponibilidade.

### 4.3 Regras de associação (Confirmado)

Domínio do e-mail → organização, perfil de acesso e classificação. Usadas para **sugerir** a organização no
cadastro feito pelo agente e para chamados abertos por e-mail (Etapa 4). Acesso: login com Google (agente se o
e-mail for `@conciliadorcontabil.com.br`, com aprovação do admin; cliente nos demais casos, informando empresa e
CNPJ no primeiro acesso) ou convite com senha enviado por um agente (D-024, D-027).

### 4.4 Busca (Confirmado)

Busca instantânea por nome, razão social, nome fantasia, CNPJ/CPF, e-mail e domínio, inclusive por partes do texto
(índices trigram do PostgreSQL).

---

## 5. Chamado

### 5.1 Campos (Confirmado, salvo indicação)

| Campo | Regra |
| --- | --- |
| Número | Inteiro sequencial e único, exibido como `#N`; continua a numeração do Movidesk (D-017) |
| Solicitante | Pessoa que abriu |
| Organização | Empresa do solicitante |
| Solicitantes adicionais | Outras pessoas da empresa que veem, respondem e aprovam ou recusam a solução como o solicitante (D-058, D-060, D-067); substituem os observadores. Na Etapa 4, o CC do e-mail vira solicitante adicional **só se for elegível** (`solicitantes.ts`) |
| Equipe e responsável | Equipe atual e agente atribuído |
| Serviço / categoria | Árvore hierárquica do catálogo; **obrigatório** ao salvar |
| Tipo | Padrão **Requisição** para todo chamado |
| Urgência | Urgente, Alta, Média, Baixa |
| Assunto e descrição | Assunto de 10 a 150 caracteres (Proposto); descrição com formatação |
| Origem | Portal, e-mail, WhatsApp, API, telefone |
| Público / interno | Chamado interno (aberto pela própria equipe) não aparece ao cliente |
| Tags | Livres |
| Justificativa | Visível ao cliente (campo do Movidesk) |
| Campos internos | DB, CS responsável, sequência e outros — **nunca visíveis ao cliente** |
| Campos adicionais | Configuráveis por serviço, com dependência (ex.: serviço X exige "Banco" e "Data do extrato") |
| Datas de SLA | Prazo de 1ª resposta, prazo de solução, 1ª resposta em, resolvido em, tempo em pausa |

Campos que o cliente vê no chamado: Serviço, Responsável, Status, Justificativa, Assunto, Tags.

### 5.2 Ciclo de vida (Confirmado)

```text
Novo ──► Em atendimento ──► Aguardando cliente ──► Em atendimento ──► Resolvido ──► Fechado
                 │                                                   │
                 └──► Aguardando terceiro (Proposto)                 └──► (cliente diz "não resolvido") ──► Em atendimento
```

Não existe Cancelado (D-117): um ticket nunca é cancelado nem apagado; é encerrado (Fechado) e fica arquivado.

| Status | SLA | Rótulo no portal do cliente |
| --- | --- | --- |
| Novo | corre | Aberto |
| Em atendimento | corre | Aberto |
| Aguardando cliente | **pausa** | Aguardando sua resposta |
| Aguardando terceiro (Proposto) | Em aberto | Aberto |
| Resolvido | para | Resolvido |
| Fechado | para | Fechado |

Regras automáticas:

- **Resposta do cliente** em "Aguardando cliente" volta o chamado para "Em atendimento" e retoma o SLA.
- **Cobrança do cliente**: sem resposta em "Aguardando cliente", lembretes em **2, 4 e 6 dias**; encerramento após
  **30 dias** sem resposta.
- **Fechamento automático**: "Resolvido" sem nova interação por **30 dias** passa a "Fechado" (configurável).
- **Cobrança do agente**: chamado parado ou SLA perto de vencer gera aviso/escalonamento.
- Chamados podem ser **mesclados** (duplicados do mesmo cliente).

### 5.3 Catálogo de serviços (Confirmado)

Árvore de serviços/categorias com orientação exibida ao cliente na abertura e campos adicionais próprios, sem equipe
responsável (o N1 define o serviço ao pegar o ticket; "a definir" até lá, e pode voltar a "a definir", menos em
Resolvido). Catálogo real (D-127, `aplicacao/prisma/catalogo-servicos.ts`): Administrativo, Comercial - novos
produtos/módulos, Layout, Open Finance, Sistema - diversos e Sucesso do cliente, cada um com seus serviços. A
escolha do serviço é numa janela, com grupos que abrem com setinha e a orientação de cada serviço (D-128).

---

## 6. Painel do atendente

### 6.1 Lista de tickets com visões (Confirmado — coração do sistema; D-037)

- Visões com filtros, colunas, **ordem das colunas** e ordenação, definidas **só pelo administrador**
  (`visoes.gerenciar`) para toda a equipe; aparecem no grupo expansível **Tickets** do menu lateral. O agente
  ordena e busca só no momento. Nas telas o chamado se chama "ticket".
- Menu do agente: **Dashboard** (itens a definir) · **Tickets** (expansível) · cadastros · **Configurações**
  (expansível). Sem página "Início" para o agente.
- Visões padrão: Novos (das minhas equipes) · Atribuídos a mim · Aguardando agente (o cliente respondeu) ·
  Concluídos (resolvidos) · Finalizados (fechados). Em risco de SLA entra com o SLA (Etapa 4).
- Colunas: seleção, faixa de urgência, protocolo, assunto, organização, solicitante, responsável, status,
  SLA 1ª resposta, SLA solução, serviço, criação, última atualização (tempo relativo).
- Ordenação padrão da triagem: SLA vencido → SLA a vencer (< 2 h úteis) → novos sem responsável → em atendimento
  por prazo.
- **Ações em lote**: assumir, transferir para agente/equipe, alterar status, mesclar, exportar CSV/Excel.
- Busca global: protocolo, solicitante, organização, palavra do assunto.
- **Sem Kanban** (D-037).

### 6.2 Tela do chamado (Confirmado)

- Barra lateral: status, responsável/equipe, serviço, urgência, cronômetro de SLA em horas úteis, dados do
  solicitante e outros chamados da mesma organização.
- Editor com duas abas: **Resposta pública** (vai ao cliente e por e-mail) e **Nota interna** (amarela, com
  cadeado, nunca chega ao cliente — filtrada no servidor).
- **Respostas prontas (macros)** por equipe e pessoais (77 no Movidesk).
- Linha do tempo com mensagens, notas, mudanças de status, atribuições e anexos.
- Base de conhecimento consultável de dentro do chamado (Proposto; não existia no GLPI).
- Gravação de áudio no chamado (existe no Movidesk; Em aberto).

---

## 7. Portal do cliente

- **Início** (página de entrada do cliente, D-037): abertos, **aguardando minha ação** (destaque), resolvidos
  recentes e outras informações a definir.
- Lista com protocolo, assunto, serviço, urgência, status, última atualização; busca por protocolo/assunto.
- Abertura: assunto, serviço (com orientação), urgência, descrição, anexos (arrastar e soltar); botão desabilitado
  durante o envio; exibe protocolo e leva ao chamado; e-mail de confirmação.
- Chamado: conversa estilo chat (só mensagens públicas), anexos com download seguro, nova resposta com anexos,
  botão **"Aprovar solução e encerrar"** apenas em "Resolvido".
- Cliente Gestor vê os chamados da organização inteira.

---

## 8. SLA

| Item | Regra |
| --- | --- |
| Calendário | Segunda a sexta, 08h–18h (10 h úteis/dia) (Confirmado) |
| Feriados | Nacionais pausam o relógio; lista editável (Confirmado). Estaduais/municipais: Em aberto |
| Metas | **Urgente: 1 h para 1ª resposta e 8 h para solução; demais: 4 h e 3 dias úteis** (Confirmado no GLPI/Frappe) |
| Pausa | "Aguardando cliente" congela; o prazo se estende pelo tempo pausado |
| Alertas | Verde > 4 h úteis; amarelo 2–4 h; laranja < 2 h; vermelho vencido |

Alternativa estudada (Proposto, substituída pela linha "Metas"): Crítica 1 h/4 h, Alta 2 h/8 h, Média 4 h/24 h,
Baixa 8 h/48 h.

Casos de teste obrigatórios: aberto sexta 17h com 2 h úteis → vence segunda 09h; aberto domingo → conta a partir de
segunda 08h; 24 h em "Aguardando cliente" → prazo empurrado pelo tempo pausado; feriado no meio do prazo.

---

## 9. Pesquisa de satisfação (Confirmado — modelo Movidesk)

- Ao passar para "Resolvido", o solicitante recebe e-mail com link **sem login** (chave aleatória do chamado).
- Perguntas: **Resolvido / Não resolvido** e **nota de 0 a 10**, obrigatórias; **comentário obrigatório se "Não
  resolvido"** (até 2.000 caracteres).
- **Resolvido** → chamado "Fechado". **Não resolvido** → chamado reaberto ("Em atendimento").
- Uma resposta por resolução; se reaberto e resolvido de novo, novo convite.
- Só responde enquanto o chamado está "Resolvido".
- A resposta vira registro de avaliação e nota interna no chamado.
- **Avaliações visíveis só para Supervisor e Administrador.**
- **Avaliação negativa gera alerta** ao agente/supervisão.
- Proteções: chave imprevisível, limite de respostas por IP, texto escapado.

---

## 10. E-mail e notificações

### 10.1 Canais (Confirmado)

- **Entrada**: e-mail para a caixa de suporte abre chamado; resposta ao e-mail cai na linha do tempo do chamado
  certo; CC vira solicitante adicional, se a pessoa for elegível (D-067).
- **Saída**: notificações transacionais.
- Agentes usam endereço `@conciliadorcontabil.com.br` (Google Workspace, D-027); clientes têm domínios variados.
- Em aberto: provedor da caixa de suporte, domínio do sistema, provedor de envio (Resend, Amazon SES ou SMTP).

### 10.2 Gatilhos (Proposto)

| Evento | Destinatário |
| --- | --- |
| Chamado criado | Solicitante (protocolo, assunto, prazo) |
| Novo chamado na fila | Equipe N1 |
| Resposta pública do agente | Todos os solicitantes (principal e adicionais) |
| Resposta do cliente | Responsável |
| Lembretes de cobrança (2/4/6 dias) | Solicitante |
| Resolvido + pesquisa | Solicitante |
| Avaliação negativa | Responsável e supervisão |
| SLA a vencer / vencido | Responsável e supervisão |

Envios sempre em segundo plano (fila), nunca bloqueando a tela. Visual dos e-mails com a identidade do Conciliador
e botão "Acessar chamado no portal".

WhatsApp (Proposto, fase posterior): aviso de resposta e abertura por bot (Evolution API ou Z-API).

---

## 11. Anexos

- Tipos permitidos: `.ofx`, `.csv`, `.ret`, `.rem`, `.xlsx`, `.xls`, `.pdf`, `.png`, `.jpg`/`.jpeg` (lista editável).
- Bloqueio de executáveis e scripts (`.exe`, `.bat`, `.sh`, `.js`, `.vbs`…) no front **e** no servidor, com
  checagem do conteúdo real (assinatura do arquivo), não só da extensão.
- Limite proposto: 25 MB por arquivo; limite de anexos por resposta.
- Armazenamento compatível com S3 (Cloudflare R2 ou MinIO local), nomes únicos, upload e download por **URL
  assinada com validade curta**. Extratos bancários são dados sensíveis.

---

## 12. Autenticação e segurança

- Login com Google e com e-mail e senha (Better Auth, D-023, D-027); recuperação por link temporário; senha só para
  quem recebe convite (D-024). Duplo fator: não obrigatório e fora da Etapa 1 (D-025).
- Administrador inicial: `fulvio@conciliadorcontabil.com.br` (D-028). Login Microsoft: não previsto.
- Limite de tentativas de login; sessão com expiração.
- Isolamento por organização em **toda** consulta de cliente (testado automaticamente: cliente A tentando abrir
  chamado de B → 403/404).
- Notas internas e campos internos removidos no servidor das respostas ao cliente.
- Segredos só em variáveis de ambiente (`.env` nunca versionado, lido ou exibido).
- LGPD: consentimento de contato, exportação e anonimização de dados pessoais (Em aberto — o Movidesk tem aba LGPD).
- Trilhas de auditoria de ações administrativas (Proposto).

---

## 13. Relatórios e indicadores (Proposto)

Volume por período/serviço/organização/equipe, cumprimento de SLA, tempo médio de 1ª resposta e de solução,
notas da pesquisa (média, % resolvido, negativas), produtividade por agente, backlog por status. Exportação
CSV/Excel. Acesso: Supervisor, Administrador e N2.

---

## 14. Fora do escopo

Inventário de ativos, contratos, gestão de mudanças, projetos e aprovações (confirmado na fase GLPI).

---

## 15. Arquitetura técnica (ver decisões D-005, D-007 e D-020)

| Camada | Escolha |
| --- | --- |
| Aplicação | **Next.js 16** (App Router) + **TypeScript**, rodando em Node.js 24 |
| Banco | **PostgreSQL 16** com `pg_trgm` e `unaccent` (busca parcial e sem acento), acesso via **Prisma 7** |
| Filas e tarefas | **Redis + BullMQ** (SLA, cobranças, e-mails, fechamento automático) |
| Arquivos | S3 compatível: **Cloudflare R2** em produção; solução local definida na Etapa 4 (D-021) |
| E-mail | Envio: Resend ou Amazon SES; recebimento: webhook do provedor ou leitor IMAP. Local: **Mailpit** |
| Autenticação | Auth.js (NextAuth) ou equivalente, com TOTP (Proposto) |
| Ambiente local | Docker Compose em `infraestrutura/local/` (PostgreSQL, Redis, Mailpit) |
| Produção | **VPS própria** com Docker, Cloudflare na frente (SSL, WAF, anti-DDoS), reinício automático |
| Monitoramento | Sentry ou GlitchTip (erros), Uptime Kuma ou BetterStack (disponibilidade) |
| Backup | Dump do PostgreSQL ao menos diário (ideal a cada 6 h), criptografado, cópia externa, retenção de 30 dias, restauração testada |

Dimensionamento inicial (nível 1): VPS 2 vCPU, 4–8 GB RAM, 50 GB NVMe; custo estimado R$ 60–120/mês. Para
5–20 mil chamados/mês: app 4 vCPU/8 GB + banco gerenciado, R$ 380–550/mês.

Estrutura de pastas do repositório: ver `LEIA-ME.md` na raiz.

---

## 16. Migração do Movidesk (Confirmado — só no final)

- **Completa**: empresas, pessoas (clientes e agentes), serviços, chamados, ações públicas e
  internas, anexos, tags, CC.
- Executada **apenas antes da virada**; até lá só dados fictícios.
- Via **API pública do Movidesk** (`https://api.movidesk.com/public/v1`) com token gerado por um administrador,
  guardado só no `.env`. Login e senha do Movidesk não são usados.
- Script idempotente, em lotes, com log e reprocessamento. Ordem: empresas → pessoas → serviços → chamados →
  ações → anexos.
- Chamados migrados **mantêm o número do Movidesk**; na virada a sequência passa a maior número + 1, e a abertura
  no sistema novo só é liberada depois da migração delta (D-017).
- Mapeamento de status: Novo → Novo; Em atendimento → Em atendimento; Parado/Aguardando → Aguardando cliente;
  Resolvido → Resolvido; Fechado → Fechado; Cancelado → Fechado (D-117; a linha do tempo guarda que foi cancelado no Movidesk).
- Virada: congelar abertura no Movidesk, migração delta dos recentes, apontar o e-mail de suporte para o sistema
  novo, comunicar os clientes.
- Navegação no Movidesk de produção é **somente leitura** e registra só estrutura, nunca dados de clientes.

---

## 17. Questões em aberto

Respondidas: Q-01 (numeração dos chamados) → D-017 · Q-02 (identidade visual) → D-019 e
[04_identidade_visual.md](04_identidade_visual.md).

| # | Questão |
| --- | --- |
| Q-03 | Provedor da caixa de suporte, domínio do sistema e provedor de envio de e-mail |
| Q-04 | Status "Aguardando terceiro": existe no negócio? Pausa o SLA? |
| Q-05 | Feriados estaduais/municipais entram no calendário? |
| Q-06 | Metas de SLA diferenciadas por empresa/contrato? |
| Q-07 | Requisitos de LGPD (exportação, anonimização, retenção) |
| Q-08 | WhatsApp, SSO e base de conhecimento: entram na primeira versão? |
| Q-09 | Gravação de áudio no chamado é usada hoje? |
| Q-10 | Sistema só do Conciliador ou plataforma reutilizável (white-label/multiempresa) no futuro? |

---

## 18. Etapas de construção (proposta inicial)

| Etapa | Entrega | Pronto quando |
| --- | --- | --- |
| **0. Fundação** ✅ 18/11/2026 | Esqueleto Next.js + TypeScript, Docker Compose local (PostgreSQL, Redis, Mailpit), Prisma, testes e lint configurados, tema da identidade visual, `/api/saude`, git | `docker compose up` + app sobe; teste de exemplo verde (verificado) |
| **1. Cadastros e acesso** ✅ 18/11/2026 | Empresas (os departamentos saíram na D-075), pessoas, equipes, perfis, regras de associação, busca, **login** (D-021) | CRUD com permissões testadas |
| **2. Chamados e painel do atendente** ✅ 19/11/2026 | Chamado, catálogo, status, linha do tempo, resposta/nota interna, grade com visões, ações em lote | Fluxo completo com dados fictícios; teste de vazamento de nota |
| **3. Portal do cliente** | Abertura, acompanhamento, resposta, aprovação, Cliente Gestor | Teste de isolamento entre empresas |
| **4. Agendamento, anexos, e-mail** | Sem SLA (D-054): agendamento de retorno com notificação e fila Agendamentos, armazenamento S3 compatível (D-021) e anexos com URL assinada, e-mail de entrada e saída | Notificação de retorno agendado; e-mails no Mailpit |
| **5. Regras do negócio** | Cobranças 2/4/6/30, fechamento automático, pesquisa 0–10, alertas, macros, relatórios | Testes das regras verdes |
| **6. Migração e produção** | Script de migração, ensaio, VPS, backup, monitoramento, virada | Restauração testada; ensaio conferido; virada feita |
