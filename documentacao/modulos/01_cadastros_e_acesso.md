# Módulo 01 – Cadastros e Acesso (Etapa 1)

Situação: **construída e revisada em 18/11/2026** (seção 8); duas decisões do usuário pendentes. Requisitos de origem: documentação central, seções 3, 4 e
12. Decisões: D-012, D-013, D-023 a D-031.

## 1. Objetivo

Permitir que a equipe cadastre organizações, departamentos, pessoas, equipes e perfis de acesso; que pessoas entrem
com Google ou com convite e senha; que agentes e clientes novos passem pelo primeiro acesso e, quando preciso, por
aprovação; e que toda permissão seja verificada no servidor. É a base de chamados (Etapa 2) e do portal (Etapa 3).

## 2. Escopo

| Entra | Fica para depois |
| --- | --- |
| Login com Google, login com senha (convite), saída, "esqueci a senha" | Duplo fator (D-025), login Microsoft |
| Primeiro acesso (agente: cargo; cliente: empresa e CNPJ) e fila de aprovações | Aviso por e-mail à equipe de novas aprovações (Etapa 4) |
| Organizações (empresa e departamento), domínios, classificações | Endereços múltiplos de pessoa, anexos e assinatura |
| Pessoas (agentes e clientes), vínculo com várias organizações, e-mails e telefones | Campos adicionais genéricos (motor configurável — Etapa 2) |
| Equipes e membros | Disponibilidade e atribuição automática (Etapa 2) |
| Perfis de acesso configuráveis + catálogo de permissões | Permissões de chamados aplicadas na prática (Etapa 2/3) |
| Regras de associação por domínio (cadastro e sugestão) | Uso das regras em e-mail de entrada (Etapa 4) |
| Busca por nome, razão social, CNPJ/CPF, e-mail e domínio | LGPD (exportação/anonimização) |
| Histórico imutável de alterações de acesso | Importação do Movidesk (Etapa 6) |
| Dados fictícios para desenvolvimento | |

## 3. Modelo de dados

Nomes em português (D-013); tabelas em `snake_case`. Identificadores `uuid` gerados pelo banco.

### 3.1 Organizações

**`organizacao`** — empresa ou departamento.

| Campo | Regra |
| --- | --- |
| `tipo` | `EMPRESA` ou `DEPARTAMENTO` |
| `organizacaoPaiId` | Obrigatório para departamento (a empresa dona); vazio para empresa |
| `nomeFantasia` | Obrigatório |
| `razaoSocial` | Obrigatório para empresa |
| `cnpjCpf` | Sem pontuação, maiúsculas, validado (dígito verificador); CNPJ numérico ou alfanumérico (D-029); único; vazio em departamento |
| `ramoAtividade`, `inscricaoEstadual`, `inscricaoMunicipal` | Opcionais |
| `emailPrincipal`, `telefonePrincipal`, `telefoneSecundario` | Opcionais |
| Endereço: `cep`, `logradouro`, `numero`, `complemento`, `bairro`, `cidade`, `uf` | Opcionais |
| `situacao` | `ATIVO`, `EM_IMPLANTACAO`, `BLOQUEADO`, `INATIVO` |
| `classificacaoId` | Opcional (lista `classificacao`) |
| `observacoesInternas` | Só agentes veem |
| Campos adicionais do Conciliador | `bancoDados`, `bancoDados2`, `layoutSistemaContabil`, `cnpjCpfEmpresaContabil`, `extratoAutomatico` (sim/não), `pacoteConhecimento`, `csResponsavelId` (pessoa agente), `vendedorResponsavel` |
| `codigoReferencia`, `codigoReferenciaAdicional` | Opcionais (guardam o código do Movidesk na migração) |
| Receita Federal (D-042): `situacaoCadastral`, `dataAbertura`, `naturezaJuridica`, `porte`, `cnaePrincipal`, `cnpjConsultadoEm` | Preenchidos pelo botão "Buscar dados do CNPJ na Receita" (BrasilAPI) ou à mão; o agente confere e salva |
| `empresaDosAgentes` (D-042) | No máximo uma empresa (o Conciliador); marcada por quem tem `conta.configurar`; vincula todos os agentes (atuais e futuros); não pode ser excluída |
| `criadoEm`, `atualizadoEm`, `excluidoEm` | Exclusão é lógica (`excluidoEm`); nada some do histórico |

Os campos adicionais do Conciliador entram como colunas fixas: são estáveis e vêm da migração. O motor de campos
configuráveis será desenhado com os chamados (Etapa 2).

**`dominio_organizacao`** — `dominio` (minúsculo, sem `@`, único no sistema), `organizacaoId`.

**`classificacao`** — lista editável: ATENÇÃO, CONSOLIDADO, INSATISFEITO, MATERNIDADE, PRIME, TESTANDO.

**`regra_associacao`** — `dominio` → `organizacaoId`, `perfilAcessoId` (de cliente), `classificacaoId`. Ao
cadastrar uma pessoa, o sistema **sugere** organização, perfil e classificação a partir do domínio do e-mail.

### 3.2 Pessoas

**`pessoa`** — toda pessoa do sistema, com ou sem login. É a tabela de usuários do Better Auth renomeada
(`user` → `pessoa`).

| Campo | Regra |
| --- | --- |
| `nome` | Obrigatório |
| `email` | E-mail de login, único, minúsculo. Obrigatório para quem terá acesso |
| `emailVerificado` | Vira verdadeiro ao aceitar o convite |
| `tipo` | `AGENTE` ou `CLIENTE` (vem do perfil de acesso; não muda sozinho) |
| `perfilAcessoId` | Obrigatório |
| `cpf` | Opcional, validado |
| `cargo`, `superiorId`, `classificacaoId`, `codigoReferencia`, `codigoReferenciaAdicional` | Opcionais |
| `situacaoAcesso` | `SEM_ACESSO` (cadastrada, sem convite), `CONVIDADA`, `PRIMEIRO_ACESSO` (entrou pelo Google e ainda não completou os dados), `AGUARDANDO_APROVACAO`, `ATIVA`, `BLOQUEADA`, `RECUSADA` |
| `perfilSolicitadoId` | Cargo escolhido pelo agente no primeiro acesso (perfil de agente, exceto Administradores); o aprovador confirma ou troca |
| `empresaInformada`, `cnpjInformado` | O que o cliente digitou no primeiro acesso (guardado mesmo depois da aprovação, para conferência) |
| `aprovadoPorId`, `aprovadoEm`, `motivoRecusa` | Quem aprovou ou recusou e quando |
| `fusoHorario` | Padrão `America/Sao_Paulo` |
| `observacoes` | Só agentes veem |
| `criadoEm`, `atualizadoEm`, `excluidoEm` | Exclusão lógica |

**`vinculo_organizacao`** — pessoa ↔ organização (uma pessoa pode ter várias). Campo `gestor` (sim/não):
o Cliente Gestor vê os chamados **daquela** organização (o escopo vem do perfil, a organização vem do vínculo).

**`email_pessoa`** — e-mails adicionais tipados (`PESSOAL`, `PROFISSIONAL`, `CUSTOMER_SUCCESS`), um principal.
**`telefone_pessoa`** — `tipo` (`CELULAR`, `COMERCIAL`, `WHATSAPP`, `OUTRO`), `numero`, `aceitaContato` (opt-in).

### 3.3 Equipes

**`equipe`** — `nome` (único), `descricao`, `ativa`. Iniciais: Suporte – N1, Suporte – N2, CS, Adm/Financeiro,
Treinadores, Supervisão, Gerência, Administradores.
**`membro_equipe`** — pessoa (só agente) ↔ equipe; um agente pode estar em várias.

### 3.4 Perfis e permissões (D-026)

**`perfil_acesso`** — `nome` (único), `tipo` (`AGENTE` | `CLIENTE`), `descricao`, `sistema` (protegido),
`escopoChamadosCliente` (`PROPRIOS` | `ORGANIZACAO`, só para tipo CLIENTE), `padrao` (perfil sugerido no cadastro).
**`permissao_perfil`** — perfil ↔ chave de permissão. As chaves vêm do catálogo no código; chave desconhecida é
recusada.

Catálogo inicial (código `src/modulos/permissoes/catalogo.ts`):

| Grupo | Chaves |
| --- | --- |
| Conta | `conta.configurar` |
| Organizações | `organizacoes.ver`, `organizacoes.cadastrar`, `organizacoes.excluir` |
| Departamentos | `departamentos.ver`, `departamentos.cadastrar`, `departamentos.excluir` |
| Pessoas | `pessoas.ver`, `pessoas.cadastrar_cliente`, `pessoas.cadastrar_agente`, `pessoas.excluir`, `pessoas.convidar`, `pessoas.aprovar_cliente`, `pessoas.aprovar_agente` |
| Acesso | `equipes.gerenciar`, `perfis.gerenciar`, `regras_associacao.gerenciar` |
| Configuração | `catalogo.gerenciar` (serviços, status, urgências, SLA, campos) |
| Atendimento (Etapa 2+) | `chamados.ver_todos`, `chamados.editar`, `comentarios.editar_de_outros`, `macros.gerenciar_compartilhadas`, `base_conhecimento.gerenciar`, `gatilhos.gerenciar` |
| Gestão (Etapa 5) | `avaliacoes.ver`, `relatorios.ver` |

Perfis iniciais (configuração de fábrica, editáveis exceto Administradores):

| Perfil | Tipo | Permissões |
| --- | --- | --- |
| **Administradores** (sistema) | Agente | Todas |
| Supervisor | Agente | Tudo de N2 + `comentarios.editar_de_outros`, `avaliacoes.ver`, `relatorios.ver` |
| Suporte – N2 / CS / Financeiro-ADM | Agente | Ver/cadastrar/excluir organizações, departamentos e pessoas (cliente e agente), convidar, **aprovar clientes**, regras de associação, macros, base de conhecimento, gatilhos, chamados |
| Suporte – N1 (padrão de agente) | Agente | Ver organizações; ver/cadastrar departamentos; ver/cadastrar **só clientes**; convidar; chamados. **Nada de excluir** |
| Clientes (padrão de cliente) | Cliente | Escopo `PROPRIOS` |
| Clientes Gestores | Cliente | Escopo `ORGANIZACAO` |

**Proteções obrigatórias (servidor):**

1. Só quem tem `perfis.gerenciar` cria, edita ou exclui perfis.
2. Ninguém concede a um perfil permissão que não possui.
3. Ninguém altera o próprio perfil, nem atribui a si mesmo outro perfil.
4. Ninguém atribui a outra pessoa um perfil com permissões que não possui.
5. O perfil Administradores não pode ser editado, excluído nem ficar sem pessoa ativa.
6. Perfil em uso não pode ser excluído (antes, mover as pessoas).
7. Perfil de cliente não recebe permissões de agente.
8. Aprovar agente segue as regras 2 e 4: o aprovador só confirma perfis com permissões que ele mesmo tem.
   `pessoas.aprovar_agente` vem de fábrica só em Administradores.

### 3.5 Autenticação (Better Auth, D-023)

Tabelas do Better Auth renomeadas: `user` → `pessoa`, `session` → `sessao`, `account` → `conta_acesso`,
`verification` → `verificacao`, `rateLimit` → `limite_tentativas`.

- **Google** (provedor social do núcleo, D-027) e **e-mail e senha** só para quem recebeu convite (D-024). O
  cadastro público por e-mail e senha fica desligado; o Google cria a pessoa em `PRIMEIRO_ACESSO`.
- Agente só pelo Google: e-mail `@conciliadorcontabil.com.br` **verificado** pelo Google **e** declaração `hd`
  (domínio do Google Workspace) igual a `conciliadorcontabil.com.br`. Convite com senha não cria agente nesse
  domínio sem perfil definido pelo agente que convidou.
- Google com o mesmo e-mail de uma pessoa já cadastrada: vincula à pessoa existente (o Google verifica o e-mail);
  não cria duplicata nem muda o perfil dela.
- Credenciais do Google (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`) só no `.env`.
- Senha: 10 a 128 caracteres; hash padrão do Better Auth (scrypt).
- Sessão gravada no banco: 7 dias, renovada com o uso; sair encerra a sessão; bloquear a pessoa encerra todas.
- Limite de tentativas gravado no banco: login 5 por minuto por IP; "esqueci a senha" 3 por 10 minutos.
- Mensagem de erro de login genérica ("e-mail ou senha incorretos"), sem revelar se o e-mail existe.
- Telemetria desligada (`telemetry.enabled = false` e `BETTER_AUTH_TELEMETRY=0`).

**`convite`** — `pessoaId`, `tokenHash` (só o hash), `expiraEm`, `usadoEm`, `invalidadoEm`, `criadoPorId` (D-030).

**`historico_acesso`** — registro imutável (só inclusão): quem, quando, o quê (`PERFIL_CRIADO`,
`PERFIL_ALTERADO`, `PERFIL_EXCLUIDO`, `PESSOA_PERFIL_ALTERADO`, `PESSOA_BLOQUEADA`, `PESSOA_DESBLOQUEADA`,
`CONVITE_ENVIADO`, `CONVITE_ACEITO`, `SENHA_REDEFINIDA`, `PRIMEIRO_ACESSO_CONCLUIDO`, `PESSOA_APROVADA`,
`PESSOA_RECUSADA`, `ACESSO_ATIVADO_GOOGLE`), alvo e diferença antes/depois. Um gatilho no banco recusa UPDATE,
DELETE e TRUNCATE.

## 4. Fluxos

### 4.0 Entrar com Google e primeiro acesso (D-027)

```text
Google ──► e-mail @conciliadorcontabil.com.br verificado + hd do domínio?
             │ sim                                    │ não
             ▼                                        ▼
        AGENTE: escolhe o cargo               CLIENTE: nome da empresa + CNPJ
             │                                        │
             ▼                                        ├─ CNPJ já cadastrado ─► vínculo como cliente comum ─► ATIVA (portal)
   AGUARDANDO_APROVACAO ─► admin aprova                │                        (aparece na fila como "novo contato")
   (ou troca o perfil / recusa) ─► ATIVA               └─ CNPJ não cadastrado ─► AGUARDANDO_APROVACAO ─► agente cadastra
                                                                                   a empresa e aprova ─► ATIVA
```

- Pessoa já cadastrada (por convite, pela semente ou pela migração) que entra pelo Google **pula o primeiro
  acesso** e mantém perfil e vínculos.
- O administrador inicial (`ADMINISTRADOR_INICIAL_EMAIL`, D-028) já existe como Administradores `ATIVA`.
- Enquanto `PRIMEIRO_ACESSO`, `AGUARDANDO_APROVACAO` ou `RECUSADA`, a pessoa só vê a tela correspondente
  (formulário, "seu acesso está em análise" ou "acesso não aprovado"); nenhuma outra rota ou ação responde.
- Cliente com CNPJ existente entra como **cliente comum** (só os próprios chamados), nunca como gestor, sem conferir
  o domínio do e-mail nem pedir aprovação (confirmado em D-036).
- CNPJ inválido (dígito verificador) é recusado no formulário e no servidor.
- Recusar pede motivo; a pessoa vê "acesso não aprovado" e pode procurar a equipe.

### 4.1 Convite (D-024)

1. Agente com `pessoas.convidar` abre a pessoa e clica em "Enviar convite" (exige e-mail).
2. Sistema gera token aleatório (guarda só o hash), validade **72 h**, uso único; envia e-mail com o link
   `/convite/<token>`. Situação da pessoa: `CONVIDADA`. Reenviar invalida o convite anterior.
3. A pessoa abre o link, vê o próprio nome e e-mail, cria a senha (duas vezes) e entra já logada.
   Situação: `ATIVA`, `emailVerificado = sim`.
4. Link expirado, usado ou inválido: mensagem clara e orientação para pedir novo convite.

Mecanismo (18/11/2026): token de 256 bits; o banco guarda o SHA-256. Ao aceitar, a senha é gravada com o hash
configurado no Better Auth (`$context.password.hash`) em `conta_acesso` (provedor `credential`), o convite é marcado
como usado numa única atualização condicional (uso único mesmo com envios simultâneos) e a pessoa entra pelo
`signInEmail`. Convidar agente exige `pessoas.cadastrar_agente`; vale a proteção 4 sobre o perfil da pessoa. Agente só
recebe convite com e-mail @conciliadorcontabil.com.br (D-035).

### 4.2 Login e senha

- `/entrar`: botão "Entrar com Google" em destaque; abaixo, e-mail e senha e "esqueci a senha". Pessoa
  `BLOQUEADA`, `SEM_ACESSO` ou excluída não entra.
- Depois de entrar: agente vai para `/atendimento`; cliente para `/portal`. Cada área recusa o outro tipo (no
  servidor, pelo `proxy.ts` e de novo em cada página/ação).
- "Esqueci a senha": sempre responde "se o e-mail existir, enviamos um link"; link válido por 1 h, uso único.

### 4.3 Cadastro e busca

- Listas de organizações e pessoas com busca única (nome, razão social, nome fantasia, CNPJ/CPF, e-mail, domínio),
  sem diferenciar acento e maiúscula (`unaccent` + trigram), paginadas, com filtros por situação, tipo,
  classificação e perfil.
- Ao digitar o e-mail de uma pessoa nova, o sistema sugere organização, perfil e classificação pela regra do
  domínio; o agente confirma.
- **Agente só com e-mail @conciliadorcontabil.com.br** (D-035): cadastrar com perfil de agente ou trocar o e-mail de
  um agente para outro domínio é recusado no servidor (depois das conferências de permissão). Cliente aceita qualquer
  e-mail.
- Excluir = exclusão lógica; some das listas, continua no histórico e nos chamados.

## 5. Telas

| Rota | Quem | Conteúdo |
| --- | --- | --- |
| `/entrar`, `/esqueci-senha`, `/redefinir-senha?token=`, `/convite/<token>` | Público | Cartão central com logo (padrão da página inicial atual) |
| `/primeiro-acesso` | Pessoa em `PRIMEIRO_ACESSO` | Agente: seleção do cargo. Cliente: nome da empresa e CNPJ |
| `/acesso-em-analise`, `/acesso-nao-aprovado` | Pessoa aguardando ou recusada | Mensagem e botão "Sair" |
| `/atendimento/pessoas/aprovacoes` | `pessoas.aprovar_cliente` ou `pessoas.aprovar_agente` | Fila: agentes aguardando, clientes com CNPJ novo e novos contatos vinculados (para conferência); aprovar, trocar perfil, recusar com motivo, criar a empresa a partir do CNPJ informado |
| `/atendimento` | Agentes | Estrutura base: barra lateral índigo com logo, menu, pessoa logada e "Sair" (conteúdo de chamados na Etapa 2) |
| `/atendimento/organizacoes` (+ `/nova`, `/<id>`) | `organizacoes.ver` | Lista com busca; formulário em abas: Dados, Endereço, Conciliador, Domínios, Departamentos, Pessoas |
| `/atendimento/pessoas` (+ `/nova`, `/<id>`) | `pessoas.ver` | Lista com busca; formulário: Dados, Contatos, Organizações, Equipes (agente), Acesso (perfil, situação, convite) |
| `/atendimento/configuracoes/equipes` | `equipes.gerenciar` | Lista e membros |
| `/atendimento/configuracoes/perfis` | `perfis.gerenciar` | Lista; edição com matriz de permissões por grupo (caixas desabilitadas para o que a pessoa não pode conceder) |
| `/atendimento/configuracoes/regras-associacao` | `regras_associacao.gerenciar` | Domínio → organização, perfil, classificação |
| `/atendimento/configuracoes/classificacoes` | `catalogo.gerenciar` | Lista editável |
| `/portal` | Clientes | Página provisória "Seus chamados aparecerão aqui" (Etapa 3) |

Botões e menus aparecem só para quem tem a permissão — e o servidor recusa de qualquer forma.

## 6. Dados fictícios (semente)

`npm run banco:semente`: 4 empresas (com domínios `.exemplo`), 2 departamentos, 6 agentes (um por perfil de
agente), 8 clientes (gestores e comuns, um deles em duas empresas), equipes, perfis e classificações de fábrica.
Senha dos usuários fictícios vem do `.env` (`SENHA_DEMONSTRACAO`), nunca do código. Só roda fora de produção.

Separado da semente: a **inicialização** (`npm run banco:inicializar`, também em produção) cria perfis e equipes de
fábrica e o administrador inicial de `ADMINISTRADOR_INICIAL_EMAIL` se ainda não existirem (D-028).

**Agentes reais no banco local (D-045):** `npm run migracao:agentes -- "<planilha.csv>" [--gravar]` importa os
agentes da "Exportação de Pessoas" do Movidesk. A planilha fica fora do projeto; sem `--gravar`, o comando só simula; a
saída mostra só contagens. Só entram agentes com e-mail do domínio da empresa (D-035). Perfis e equipes são casados
pelo nome. Ativos ficam `SEM_ACESSO` (ativados no primeiro login pelo Google) e inativos ficam `BLOQUEADA`. Todos
são vinculados à empresa dos agentes. Quem já existe nunca é alterado. Código em `src/modulos/migracao/`.

**Empresas e clientes reais no banco local (D-046):** `npm run migracao:empresas -- "<planilha.csv>" [--limite 10]
[--gravar]` importa as N primeiras empresas de cliente com endereço, classificação, situação e campos adicionais. O CS
responsável é procurado entre os agentes pelo nome. Entram também os clientes ligados a essas empresas pela coluna
"Organizações": ativo fica `SEM_ACESSO` e inativo fica `BLOQUEADA`; o vínculo de gestor vem do perfil.
`npm run banco:excluir-ficticios [-- --gravar]` faz exclusão lógica de pessoas e empresas `.exemplo` (e dos
departamentos delas). Os chamados ficam.

## 7. Critérios de aceite e testes

| # | Critério | Teste |
| --- | --- | --- |
| 1 | Pessoa convidada cria senha e entra; link vale uma vez e expira em 72 h | Integração |
| 2 | Não existe rota de autocadastro (POST de cadastro público recusado) | Integração |
| 3 | Login errado não revela se o e-mail existe; 6ª tentativa no minuto é bloqueada | Integração |
| 4 | Pessoa bloqueada perde todas as sessões na hora | Integração |
| 5 | Cliente não acessa nenhuma rota/ação de `/atendimento` (403/redirect) | Segurança |
| 6 | N1 não cadastra agente, não exclui nada, não edita empresa | Segurança |
| 7 | Proteções 1–7 de perfis (incluindo tentar conceder permissão que não tem e alterar o próprio perfil) | Segurança |
| 8 | Administradores não pode ficar sem pessoa ativa nem ser editado | Segurança |
| 9 | Toda alteração de perfil/acesso gera registro em `historico_acesso`, que não aceita alteração | Integração |
| 10 | Busca acha "Conciliação" digitando "conciliacao", e CNPJ com ou sem pontuação | Integração |
| 11 | CNPJ/CPF inválido recusado; domínio duplicado recusado | Unitário |
| 12 | Pessoa em duas organizações aparece nas duas; gestor marcado por vínculo | Integração |
| 13 | Google com `@conciliadorcontabil.com.br` + `hd` correto → agente em primeiro acesso; sem `hd` ou e-mail não verificado → tratado como cliente, nunca agente | Unitário (regra de classificação) |
| 14 | Agente aguardando aprovação não acessa nenhuma rota/ação além da tela de espera | Segurança |
| 15 | Agente não pode escolher Administradores como cargo; aprovador não confirma perfil com permissão que não tem | Segurança |
| 16 | Cliente com CNPJ existente entra como cliente comum, nunca gestor; CNPJ novo fica aguardando | Integração |
| 17 | Pessoa já cadastrada que entra pelo Google mantém perfil e vínculos e não passa pelo primeiro acesso | Integração |
| 18 | Inicialização cria o administrador inicial uma vez e não altera quem já existe | Integração |

Testes de integração rodam contra um banco de teste separado (`chamados_teste`) no mesmo PostgreSQL local.
Antes de integrar: revisão do **auditor** (autenticação, permissões, isolamento) e do **testador**.

## 8. Ordem de construção

1. ✅ Esquema Prisma + migração + semente + inicialização (18/11/2026).
2. ✅ Catálogo de permissões, perfis de fábrica e regras das proteções, com testes (18/11/2026). A função
   `exigirPermissao` depende da sessão e entra no passo 3.
3. ✅ Better Auth (configuração, rotas, `proxy.ts`), login Google, telas de entrar/sair/esqueci a senha,
   `exigirArea`/`exigirPermissao` em `src/modulos/acesso/sessao.ts` (18/11/2026). Login, "esqueci a senha" e Google
   passam pelas rotas HTTP do Better Auth (o limite de tentativas só vale nelas). Google testado só nas regras
   (critério 13); o fluxo completo depende das credenciais (seção 9).
4. ✅ Primeiro acesso, telas de espera e fila de aprovações; inicialização com o administrador inicial
   (18/11/2026). "Novo contato" = cliente ATIVO com `cnpjInformado` e sem `aprovadoEm`; "Conferido" preenche
   `aprovadoPorId`/`aprovadoEm`. Aprovar cliente com CNPJ novo cria a empresa (situação EM_IMPLANTACAO) se o
   aprovador tiver `organizacoes.cadastrar`. Páginas com streaming mostram o 403 no conteúdo (status HTTP 200).
5. ✅ Convite (envio pelo Mailpit, tela de criar senha), testado ponta a ponta lendo o e-mail no Mailpit
   (18/11/2026). O botão "Enviar convite" fica na tela da pessoa (passo 6).
6. ✅ Estrutura da área de atendimento + organizações + pessoas (lista, busca, formulário) (18/11/2026). Regra
   extra D-033 (gerenciar pessoa exige ter as permissões dela). Na organização, Domínios, Departamentos e Pessoas
   ficam em cartões abaixo do cadastro (que tem as abas Dados, Endereço, Conciliador). Superior e fuso horário
   da pessoa ainda sem tela.
7. ✅ Equipes, perfis (matriz), regras de associação, classificações (18/11/2026). Ninguém edita ou exclui
   perfil com permissões que não possui nem o próprio perfil. Perfil usado por pessoa, pedido de cargo ou regra
   não é excluído. Regra de associação só sugere perfil de cliente. Classificação em uso é desativada, não
   apagada. `historico_acesso.perfilAlvoId` sem chave estrangeira, para o histórico sobreviver à exclusão do perfil.
8. ✅ Testes de segurança e integração, auditor, testador, documentação (18/11/2026). Achados corrigidos em
   D-034; 38 testes unitários e 91 de integração. Ficam para decisão do usuário: domínio obrigatório para agente e
   vínculo imediato do cliente só com domínio da empresa (ver `02_estado_atual.md`).

## 9. Pré-requisito do usuário: credenciais do Google

Criar no Google Cloud (projeto da conta do Conciliador) um **ID do cliente OAuth** do tipo "Aplicativo da Web":

- Tela de consentimento: tipo **Externo** (clientes usam contas fora do domínio), escopos `openid`, `email`,
  `profile` (não exigem verificação do Google); publicar o app para sair do modo de teste.
- URI de redirecionamento autorizado: `http://localhost:3000/api/auth/callback/google` (produção acrescentada na
  Etapa 6).
- Colar `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` em `aplicacao/.env` (nunca no chat nem no código).

Sem as credenciais, o restante da etapa é construído e testado normalmente; só o botão do Google fica inativo.
