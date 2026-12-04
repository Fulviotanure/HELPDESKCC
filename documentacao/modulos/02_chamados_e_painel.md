# Módulo 02 – Chamados e Painel do Atendente (Etapa 2)

Situação: **aprovada em 19/11/2026; em construção (seção 9).** Requisitos de origem:
documentação central, seções 3.3, 5, 6 e 18. Decisões: D-012, D-013, D-017, D-026, D-037, D-038, D-039.

Nas telas o chamado se chama **ticket** (pedido do usuário: menu "Tickets"); no código, no banco e em tudo que o
cliente recebe (e-mail, portal) continua **chamado** (D-013, D-017: "Chamado #N").

## 1. Objetivo

Permitir que a equipe abra, atenda e acompanhe chamados com dados fictícios: catálogo de serviços, ciclo de status,
linha do tempo com resposta pública e nota interna, e uma **lista de tickets configurável** (colunas, ordem das
colunas e filtros definidos pelo administrador), acessada por um menu lateral com grupos que abrem e fecham. É a base
do portal do cliente (Etapa 3) e do SLA, anexos e e-mail (Etapa 4).

## 2. Escopo

| Entra | Fica para depois |
| --- | --- |
| Chamado com número sequencial `#N`, solicitante, organização, equipe, responsável, serviço, tipo, urgência, assunto, descrição, origem, interno/público, tags, solicitantes adicionais (antes observadores, D-060), retorno agendado (D-054, D-070), justificativa | Anexos (Etapa 4) |
| Catálogo de serviços em árvore, com orientação ao cliente (sem equipe responsável na tela, D-127) | Prazos e cronômetro de SLA, colunas de SLA, "Em risco de SLA" (Etapa 4) |
| Ciclo de status (seção 4) com regras no servidor | Envio e recebimento de e-mail; a resposta pública fica registrada, sem envio (Etapa 4) |
| Linha do tempo: resposta pública, nota interna, eventos automáticos imutáveis | Portal do cliente e página **Início do cliente** (Etapa 3) |
| Abertura de chamado pelo agente no sistema (origem Sistema; interno se marcado, D-109) | Pesquisa de satisfação, cobranças 2/4/6/30, fechamento automático, macros (Etapa 5) |
| **Lista de tickets** com visões definidas pelo administrador: filtros, colunas e ordem das colunas (seção 5) | Atribuição automática (rodízio/carga) e disponibilidade do agente (Etapa 5, D-038) |
| Menu lateral novo: **Dashboard**, **Tickets** (grupo expansível com as visões), Configurações (grupo expansível) | Itens do Dashboard (o usuário vai definir) |
| Ações em lote: assumir, transferir, alterar status, exportar CSV | Mesclar chamados (Etapa 5) |
| Campos adicionais por serviço (motor simples, seção 3.5) | "Aguardando terceiro" (Q-04 em aberto) |
| — | **Kanban: não existe** (D-037) |

## 3. Modelo de dados

### 3.1 Catálogo de serviços

**`servico`** — `nome`, `paiId` (árvore; até 3 níveis), `orientacao` (texto exibido ao cliente na abertura),
`equipeId` (sem uso; saiu da configuração, D-127), `ordem`, `ativo`. Serviço em uso é desativado, não apagado.
Só serviço **folha** (sem filhos) pode ser escolhido no chamado. Gerenciado com `catalogo.gerenciar`.

### 3.2 Chamado

**`chamado`**

| Campo | Regra |
| --- | --- |
| `id` | UUID (chave interna) |
| `numero` | Inteiro sequencial único (sequência do PostgreSQL), exibido `#N` (D-017); nunca muda |
| `solicitanteId` | Pessoa do tipo CLIENTE, ou AGENTE em chamado interno |
| `organizacaoId` | Organização à qual o solicitante está vinculado (obrigatória para cliente) |
| `equipeId` | Equipe atual. Chamado novo entra em **Suporte – N1** (seção 3.3 da documentação central) |
| `responsavelId` | Agente atribuído (opcional) |
| `servicoId` | Serviço folha ativo; opcional na abertura (D-119), obrigatório para resolver; pode voltar para "a definir" (null) a qualquer momento, menos em Resolvido (D-127) |
| `tipo` | `REQUISICAO` (único valor por ora; enum pronto para outros) |
| `urgencia` | `NORMAL` (padrão) ou `URGENTE` (D-050; antes havia Alta, Média e Baixa) |
| `status` | `NOVO`, `EM_ATENDIMENTO`, `AGUARDANDO_CLIENTE`, `RESOLVIDO`, `FECHADO`, `CANCELADO` |
| `assunto` | 10 a 150 caracteres |
| `descricao` | Texto simples com quebras de linha, até 20.000 caracteres (editor com negrito e imagens depois, D-038) |
| `origem` | `PORTAL`, `EMAIL`, `WHATSAPP`, `INTERNO` (rótulo "Sistema"). Telefone e API saíram (D-109); WhatsApp só com a API oficial |
| `interno` | Sim = nunca aparece ao cliente. Público é o comum; "abrir como agente" nasce interno. Trocado no topo do bloco Solicitante (Público \| Interno, D-129), com evento `VISIBILIDADE_ALTERADA`; ticket com agente entre os solicitantes não pode ficar público |
| `justificativa` | Texto visível ao cliente |
| `novoNaFilaDesde` | Preenchido quando o chamado **chega a uma fila** (abertura ou encaminhamento para outra equipe, com ou sem responsável); limpo na primeira resposta pública de um agente depois da chegada, ou ao resolver/cancelar (D-039) |
| `aguardandoAgenteDesde` | "Aguardando resposta do responsável": preenchido quando o **cliente** manda mensagem pública e quando o chamado ganha **novo responsável** em `NOVO`/`EM_ATENDIMENTO` (a última interação não é dele); limpo quando **o responsável** responde publicamente (D-039) |
| `primeiraRespostaEm`, `resolvidoEm`, `fechadoEm` (`canceladoEm` saiu com a D-117) | Preenchidos pelas regras do servidor |
| `versao` | Inteiro: edição com versão desatualizada é recusada ("alguém alterou este ticket, recarregue") |
| `criadoEm`, `atualizadoEm`, `criadoPorId` | Auditoria |
| `paiId` | Ticket pai (D-112): árvore de vários níveis, no máximo um pai, sem ciclo (servidor, sob trava única da transação; o banco recusa o próprio ticket), sem ligação de status |

**`chamado_solicitante`** (chamado ↔ pessoa: solicitantes adicionais, D-067; `chamado_observador` ficou como tabela legada sem uso, D-060) · **`tag`** (`nome` único, minúsculo) e **`chamado_tag`**.

### 3.3 Linha do tempo

**`interacao`** — `chamadoId`, `tipo` (`MENSAGEM_PUBLICA`, `NOTA_INTERNA`, `EVENTO`), `autorId`, `texto`,
`evento` (para `EVENTO`: código + antes/depois em JSON, ex.: status, responsável, equipe, serviço, urgência),
`criadoEm`, `editadoEm`.

- `EVENTO` é **imutável** (gatilho no banco, como em `historico_acesso`).
- `MENSAGEM_PUBLICA` não é editada nem apagada (já foi ao cliente).
- `NOTA_INTERNA`: só o autor edita; com `comentarios.editar_de_outros`, qualquer uma (D-012). Cada edição guarda o
  texto anterior em **`interacao_versao`**.
- Leitura para o cliente passa por uma única função do servidor que só devolve `MENSAGEM_PUBLICA` de chamados não
  internos (e os eventos de status, com o rótulo do portal). Nota interna **nunca** sai dessa função.
- `copiadaDeChamadoId` (D-112): interação copiada de outro ticket ao criar o pai ou o filho. Mantém autor, texto e data
  originais. Mensagem pública só continua pública se os dois tickets forem da mesma empresa e nenhum for interno; senão
  é gravada como `NOTA_INTERNA`. A descrição não é copiada como interação: o ticket criado pela janela já nasce com ela (D-115).

### 3.3.0 Imagem dentro da conversa (D-124)

- Na caixa de resposta do agente (ação pública ou interna), a imagem entra **colada** (print), **arrastada** para o texto ou
  pelo botão **Imagem** da barra. O navegador reduz para no máximo 2400 px de lado e regrava (PNG continua PNG, o resto
  vira WebP); a imagem vai na hora para `POST /atendimento/tickets/[numero]/imagens` (`chamados.editar`, mesma origem) e
  entra no texto com até 640 px. Alças nos quatro cantos mudam a largura mantendo a proporção.
- **`imagem_mensagem`** — `chamadoId`, `enviadaPorId`, `tipo` (JPEG, PNG ou WebP, pelos bytes), `dados` (bytea, até 5 MB),
  `largura`, `altura` (até 2400 px), `criadaEm`. Fica no banco até o armazenamento da Etapa 4 (D-021).
- O HTML da mensagem guarda só `<img src="/atendimento/imagens/<id>" width="N" alt="...">` (largura inteira de 16 a 2400);
  o resto é descartado na gravação e na exibição (`texto-rico.ts`). Ao exibir, a largura vale sem passar da mensagem. O
  texto puro marca `[imagem]`; mensagem só com imagem é aceita.
- Quem vê: agente com `chamados.ver_todos` (`/atendimento/imagens/[id]`); cliente pelo portal (`/portal/imagens/[id]`, o
  endereço é trocado na exibição) só se a imagem estiver numa mensagem pública de chamado que ele pode ver. Nota interna
  nunca. Regras em `src/modulos/chamados/imagens.ts` e `imagens-regras.ts`.
- Conversa do agente (D-130): a primeira mensagem mostra data e canal; mensagem que veio ou foi pelo WhatsApp fica em
  balão verde, dos dois lados; o círculo de cada mensagem mostra a foto de perfil (hoje só de agente), senão as iniciais.
- Interações numeradas (D-131): número simples no balão (1 = descrição do pedido; depois mensagens públicas e ações
  internas, em ordem; eventos não contam). Na barra da conversa, um botão mostra o total e liga ou desliga os números.
- Quem está vendo (D-132): a tela do ticket e a do portal avisam a cada 15 s enquanto visíveis (tabela `presenca_chamado`);
  conta como vendo quem avisou nos últimos 45 s. Na barra da conversa, à esquerda do total, um olho fica verde quando mais
  alguém (agente ou cliente) está vendo; o clique lista "Só você" ou você e os demais. Cada visualização nova (primeira vez,
  ou volta depois de 45 s sem ver) vira o evento `CHAMADO_VISUALIZADO` ("visualizou o ticket"), só para o agente. O cliente
  não sabe quem mais está vendo. O histórico de alterações passou ao ícone de relógio com seta.
- Mudar entre público e interno (D-129) gera o evento `VISIBILIDADE_ALTERADA`.
- Clicar numa imagem da conversa (linha do tempo e portal) amplia no tamanho real, sem passar da janela; fecha com Esc,
  X ou clique (D-125, `AmpliarImagens`).
- Depois: apagar imagens enviadas e não usadas; levar ao armazenamento da Etapa 4; imagem no e-mail; imagem no portal.

### 3.3.1 Ticket pai e filho (D-112)

- Menu **Opções ⋮** no cabeçalho do ticket (quem tem `chamados.editar`): **Ticket pai** e **Ticket filho**, cada um com
  **Criar novo** e **Relacionar a um já existente** (número).
  Ticket que já tem pai não oferece outro pai: desvincula antes, no bloco **Tickets relacionados** (lateral), que lista o
  pai e os filhos diretos e desfaz a ligação de qualquer um dos dois lados.
- **Criar novo** (D-115) abre uma janela por cima do ticket, que continua ao fundo: assunto (o do ticket, editável) e o que
  levar — todas as interações, só a primeira, só a última, as selecionadas ou nenhuma (só mensagens públicas e ações
  internas contam). Ao confirmar, `criarRelacionado` abre na hora um ticket com os mesmos solicitante, empresa, serviço,
  campos adicionais (só os do serviço atual), urgência, interno e descrição, já ligado; a janela mostra o número, com
  "Abrir" ou "Ficar neste ticket". Ticket de origem sem serviço precisa do serviço antes.
- D-118: o ticket criado não passa pela fila de entrada: fica na fila e com o agente do de origem (Em atendimento), ou
  nos escolhidos na janela, pela mesma seleção única de fila e agente do bloco Atendimento.

### 3.3.2 Fila e agente numa seleção só (D-118, D-122)

No bloco Atendimento do ticket (e na janela Criar novo e no lote), um único campo **Fila e agente** com busca, em árvore:
cada fila ("Novos da fila") seguida dos seus agentes, recuados abaixo dela. Escolher a fila manda o ticket para os Novos
daquela fila, sem agente (D-079); escolher um nome abaixo da fila manda o ticket para aquela pessoa naquela fila
(`encaminhar`). A busca que acha um agente mantém a fila dele visível. Aparecem e podem receber tickets os agentes com
acesso ATIVA, SEM_ACESSO ou CONVIDADA (D-123, `AGENTE_QUE_RECEBE` em `destinos.ts`, também conferido em `validarDestino`);
bloqueados e excluídos nunca. Escolher a si mesmo num ticket de outro agente pede
confirmação (D-108).
- Ligar e desligar exigem `chamados.editar` e `chamados.ver_todos`; geram `PAI_DEFINIDO`/`PAI_REMOVIDO` no filho e
  `FILHO_ADICIONADO`/`FILHO_REMOVIDO` no pai, e mudam a versão dos dois. Na tela, a versão conferida é a do ticket aberto.
- Portal: em "Chamados relacionados", o cliente vê o pai e os filhos que ele também pode abrir (interno e de outra
  empresa não aparecem); a mensagem copiada aparece como "trazida de outro chamado", sem o número de origem.

### 3.4 Visões da lista de tickets (D-037)

**`visao_chamados`** — `nome`, `filtros` (JSON validado, seção 5.2), `colunas` (lista ordenada de chaves do
catálogo de colunas), `ordenacao` (coluna + sentido), `ordem` (posição no menu), `ativa`, `fabrica` (pode ser
restaurada ao padrão), `criadoPorId`, datas.

Só quem tem a permissão nova **`visoes.gerenciar`** (de fábrica só Administradores) cria, edita, reordena, desativa
ou exclui visões. Todo agente com `chamados.ver_todos` vê todas as visões ativas.

### 3.4.1 Filas (D-038)

**Fila = equipe.** Cada perfil de agente tem a lista de **filas visíveis** (`perfil_fila`: perfil ↔ equipe),
marcada na tela do perfil por quem tem `perfis.gerenciar`. O perfil Administradores vê sempre todas.

| Perfil (fábrica) | Filas visíveis |
| --- | --- |
| Suporte – N1 | Suporte – N1 |
| Suporte – N2, Supervisor, Administradores | Todas |
| CS | CS |
| Financeiro-ADM | Adm/Financeiro |

- **Fila atual** (`pessoa.filaAtualId`): escolhida no seletor embaixo do nome da pessoa, no menu lateral (mostra
  a fila atual, ex.: "Suporte – N2"; ao clicar abre a lista das filas visíveis do perfil). Padrão: a primeira fila
  visível de que a pessoa é membro; senão, a primeira visível. Fila que deixou de ser visível volta ao padrão.
  Perfis que veem todas as filas têm também a opção **"Todas as filas"**.
- A fila só decide **o que aparece em "Novos" e "Todos"**. **Não restringe o acesso ao ticket**: qualquer agente com
  `chamados.ver_todos` abre qualquer chamado pela busca ou por link, em qualquer fila.

### 3.5 Campos adicionais por serviço

**`campo_adicional`** — `nome`, `tipo` (`TEXTO`, `NUMERO`, `DATA`, `LISTA`), `opcoes` (para lista),
`visivelCliente`, `ativo`. **`servico_campo`** — serviço ↔ campo, `obrigatorio`, `ordem` (vale para os filhos).
**`chamado_valor_campo`** — valor por chamado. Campos com `visivelCliente = não` são internos (DB, CS responsável,
sequência...) e nunca vão ao cliente. Gerenciado com `catalogo.gerenciar`.

### 3.6 Permissões

| Chave | Situação | Uso |
| --- | --- | --- |
| `chamados.ver_todos` | já existe | Ver lista, visões e chamados (agente vê **todos**, seção 3.3 da documentação central) |
| `chamados.editar` | já existe | Abrir, responder, nota, atribuir, transferir, mudar status, ações em lote |
| `comentarios.editar_de_outros` | já existe | Editar nota interna de outro agente |
| `catalogo.gerenciar` | já existe | Serviços e campos adicionais |
| `visoes.gerenciar` | **nova** (grupo Configuração) | Configurar visões (filtros, colunas, ordem). Fábrica: Administradores |
| `chamados.exportar` | **nova** (grupo Atendimento) | Exportar CSV. Fábrica: Supervisor e Administradores |

## 4. Ciclo de status (regras no servidor)

```text
NOVO ──(assumir, atribuir ou responder)──► EM_ATENDIMENTO ◄──(cliente responde)── AGUARDANDO_CLIENTE
                                              │    └──(responder e aguardar cliente)──►┘
                                              └──(resolver)──► RESOLVIDO ──(reabrir)──► EM_ATENDIMENTO
                                                                   └──(aprovação do cliente: Etapa 3; pesquisa
                                                                       ou 30 dias: Etapa 5)──► FECHADO
(Não existe CANCELADO, D-117: o ticket só é encerrado como FECHADO e fica arquivado.)
```

- **Assumir** (responsável = eu) ou **atribuir** um chamado `NOVO` o passa a `EM_ATENDIMENTO`.
- **Resposta pública do agente**: `NOVO` → `EM_ATENDIMENTO`; grava `primeiraRespostaEm` se vazio; limpa
  `novoNaFilaDesde`; se quem respondeu é o responsável (ou não há responsável), limpa `aguardandoAgenteDesde`. O editor oferece
  "Responder" (→ Em atendimento, inclusive reabrindo um Resolvido), "Responder e aguardar cliente" e "Responder e
  resolver".
- **Mensagem do cliente** (função pronta e testada agora; usada pelo portal na Etapa 3 e pelo e-mail na Etapa 4):
  marca `aguardandoAgenteDesde`; em `AGUARDANDO_CLIENTE` volta a `EM_ATENDIMENTO`; em `RESOLVIDO` também reabre.
- **Resolver** exige responsável. `FECHADO` só aceita nota
  interna; não voltam (caso novo = chamado novo).
- **Entrada e encaminhamento:** todo chamado entra na fila **Suporte – N1** (o cliente não escolhe área). O N1
  define o serviço e encaminha para a área certa.
- **Seletor de responsável** (tela do ticket e ação em lote): lista agrupada por fila; cada agente ativo aparece
  sob **cada** equipe de que é membro (quem está em duas áreas aparece nas duas). Todos os agentes são listados,
  independentemente das filas visíveis de quem encaminha.
  - Escolher **só a fila** (ex.: "Suporte – N2"): equipe = essa fila, responsável vazio → o ticket aparece em
    "Novos" daquela fila, para toda a equipe (mesmo que alguém já o tivesse atendido).
  - Escolher **uma pessoa** sob uma fila (D-039): equipe = essa fila, responsável = a pessoa (o servidor confere
    que ela é agente ativo e membro da equipe). O ticket aparece **também em "Novos" da fila** (toda a equipe vê os
    mesmos novos, agora com o responsável na coluna) **e** em "Atribuídos a mim" e **"Aguardando agente"** da
    pessoa — mesmo que a última mensagem seja do N1, ela não é do novo responsável. Sai de "Novos" quando um
    agente responde ao cliente; sai de "Aguardando agente" quando o responsável responde. `NOVO` passa a
    `EM_ATENDIMENTO`.
- **Assumir** (responsável = eu) mantém a fila do ticket e marca "aguardando agente" até o agente responder.
- Toda mudança de status, responsável, equipe, serviço, urgência ou assunto gera `EVENTO` na linha do tempo.

## 5. Lista de tickets (D-037)

### 5.1 Menu lateral

```text
Dashboard
▾ Tickets                    ← grupo que abre/fecha ao clicar; lembra o estado por pessoa
    Novos              12    ← visões ativas, na ordem definida pelo administrador, com contador
    Atribuídos a mim    7
    Aguardando agente   3
    Concluídos          5
    Finalizados        40
    Todos                    ← todos os tickets da fila atual, de qualquer status
    + Novo ticket
▸ Configurações              ← também abre/fecha (cadastros dentro dela: pedido de 19/11/2026)
    Empresas
    ▸ Pessoas                ← subgrupo (D-044): Agentes · Clientes · Equipes · Perfis de acesso
    Aprovações · Regras de associação · Classificações · Serviços · Campos adicionais · Visões de tickets
─────────────
Ana Administradora
[ Suporte – N2  ▾ ]          ← fila atual; clicar abre as filas visíveis do perfil (seção 3.4.1)
Sair
```

- **Não há "Início" para o agente.** `/atendimento` leva ao **Dashboard** (`/atendimento/dashboard`), que nesta etapa
  é uma página vazia com o título e o aviso de que os indicadores serão definidos (o usuário vai passar os itens).
- O grupo da página atual fica aberto; o estado aberto/fechado dos grupos fica no navegador (conveniência, não dado).
- O "Início" passa a ser a página de entrada do **cliente** no portal (Etapa 3): seus tickets e outras informações.

### 5.2 Visões de fábrica e filtros

> **Atualizado pela D-079 (02/12/2026):** na lista ficam **Novos** (sem agente, na fila atual), **Cliente aguardando resposta**
> (antes "Aguardando agente"), **Concluídos**, **Finalizados** e **Todos** (todos os tickets do agente). Atribuídos a mim,
> Urgentes e Não assumidos ficam desativadas; Agendamentos fica só no menu lateral. As visões mostram só os tickets do agente,
> mas qualquer agente abre e edita qualquer ticket pelo número. Filas visíveis = equipes de que a pessoa é membro
> (Administradores veem todas); a configuração de filas do perfil não vale mais para isso. Ticket sem agente é sempre Novo: o
> status só muda com agente, quem responde ticket sem agente o assume e encaminhar só para a fila volta o status a Novo. O
> menu lateral mostra o total do Todos em Tickets e o total em Agendamentos. O texto abaixo é o desenho original.
>
> **D-099 (03/12/2026):** qualquer ação do agente num ticket Novo sem agente (nota interna, dados, solicitantes, agendamento,
> resposta) atribui o ticket a ele e o passa para Em atendimento. Urgência só o agente marca. Abrir o ticket não conta: o ticket aberto
> pelo agente entra Novo, sem agente, na fila de entrada.

Visões criadas pela inicialização (editáveis pelo administrador; "restaurar padrão" volta à versão de fábrica):

| Visão | Filtro de fábrica | Colunas de fábrica |
| --- | --- | --- |
| Novos | equipe = *fila atual* **e** novo na fila = sim **e** status aberto | Urgência, Número, Assunto, Organização, Solicitante, Serviço, Responsável, Criado em |
| Atribuídos a mim | responsável = *eu* **e** status ∈ {Em atendimento, Aguardando cliente} | Urgência, Número, Assunto, Organização, Status, Atualizado em |
| Aguardando agente | responsável = *eu* **e** aguardando resposta do agente = sim | Urgência, Número, Assunto, Organização, Aguardando desde |
| Concluídos | responsável = *eu* **e** status = Resolvido | Número, Assunto, Organização, Resolvido em |
| Finalizados | responsável = *eu* **e** status = Fechado (recebeu a avaliação ou fechou sozinho) | Número, Assunto, Organização, Fechado em |
| Todos | equipe = *fila atual* (qualquer status; com "Todas as filas", o sistema inteiro) | Urgência, Número, Assunto, Organização, Status, Responsável, Atualizado em |

"Novos" e "Todos" são por fila; as outras quatro mostram só os tickets do próprio agente.
"Aguardando agente" é um recorte de "Atribuídos a mim": a última interação não é do responsável (o cliente
respondeu, ou o ticket acabou de chegar a ele) e a bola está com ele.

**Campos de filtro** (cada filtro é uma lista de condições ligadas por **E**; dentro de uma condição, os valores
são **OU**): status, urgência, equipe (valores fixos, *fila atual* ou *minhas equipes*), responsável (agentes, *eu* ou *sem
responsável*), serviço (inclui os filhos), organização, solicitante, origem, tags, interno, novo na fila, aguardando resposta do
agente, criado em e atualizado em (últimos N dias ou intervalo). *Eu*, *fila atual* e *minhas equipes* são
resolvidos para quem está vendo a lista; *fila atual* só vale entre as filas visíveis do perfil.

O JSON do filtro é validado no servidor contra uma lista fechada de campos e operadores; a consulta é montada pelo
código (nada do filtro vira SQL direto). Filtro com campo, operador ou valor desconhecido é recusado ao salvar.

### 5.3 Colunas e ordem

Catálogo de colunas: Urgência (faixa colorida), Número, Assunto, Status, Solicitante, Organização, Responsável,
Equipe, Serviço, Tipo, Origem, Tags, Criado em, Atualizado em (tempo relativo), Aguardando desde, 1ª resposta em,
Resolvido em, Fechado em. Colunas de SLA entram na Etapa 4.

Na configuração da visão (`/atendimento/configuracoes/visoes/<id>`), o administrador:

- marca as colunas que aparecem e **arrasta para mudar a ordem** (também há botões ↑/↓, acessíveis por teclado);
- escolhe a ordenação padrão (coluna e sentido);
- monta os filtros (seção 5.2) e vê uma prévia de quantos tickets a visão traz;
- muda a ordem das visões no menu e ativa/desativa cada uma.

### 5.4 A lista em si

`/atendimento/tickets?visao=<id>`: título da visão, campo de busca (número, assunto, solicitante, organização, sem
diferenciar acento), tabela com as colunas da visão na ordem configurada, paginação. Clicar no cabeçalho ordena
**só naquele momento** (não altera a visão). Linha clicável abre o ticket. Caixa de seleção por linha e no
cabeçalho → barra de **ações em lote**: Assumir, Transferir (equipe/agente), Alterar status, Exportar CSV. Cada ticket vai com a versão que a lista mostrou (D-107): o que outra pessoa alterou nesse meio-tempo volta nas falhas; Assumir tickets de outro agente pede confirmação (D-108, também no botão e na lista Agente da tela do ticket).
Cada chamado do lote passa pelas mesmas regras da seção 4; o resultado diz quantos foram alterados e quais
falharam e por quê. CSV com proteção contra fórmula (`=`, `+`, `-`, `@` no início são escapados).

## 6. Telas

| Rota | Quem | Conteúdo |
| --- | --- | --- |
| `/atendimento` | Agentes | Redireciona para o Dashboard |
| `/atendimento/dashboard` | Agentes | Página reservada para indicadores (vazia nesta etapa) |
| `/atendimento/tickets?visao=` | `chamados.ver_todos` | Lista da seção 5.4 |
| `/atendimento/tickets/novo` | `chamados.editar` | Abertura pelo agente (D-119): **Como agente** (solicitante = quem está logado, ticket interno) ou **Para um cliente** (empresa "CNPJ - nome", pesquisável por nome ou CNPJ, e depois o cliente dela, pesquisável), em menus flutuantes (D-120); depois só assunto e descrição. Sem serviço, campos, urgência (Normal) nem outros solicitantes na abertura; entra em Novos na fila de entrada e abre numa aba |
| `/atendimento/tickets/<numero>` | `chamados.ver_todos` | Cabeçalho (assunto com lápis de edição, D-126; urgência, status, Opções); coluna lateral editável (serviço, urgência, equipe, responsável, campos adicionais, dados do solicitante e solicitantes adicionais, DB: e Nº; os outros tickets da empresa e da pessoa ficam só nas telas de Configurações, aba Tickets (D-061, D-073); layout atual em `05_implementacao_do_layout.md`); linha do tempo; editor com abas **Resposta pública** e **Nota interna** (fundo amarelo e cadeado, identidade visual seção 4) |
| `/atendimento/tickets/<numero>/empresa` e `/pessoa/<id>` | `chamados.ver_todos` + `organizacoes.ver` / `pessoas.ver` | Ficha da empresa ou de uma pessoa do ticket (solicitante principal ou adicional) aberta na aba do ticket, com a trilha empresa › pessoa › #N no topo (D-111) |
| `/atendimento/configuracoes/servicos` | `catalogo.gerenciar` | Árvore de serviços: criar, editar, mover, ordenar, desativar |
| `/atendimento/configuracoes/campos` | `catalogo.gerenciar` | Campos adicionais e em quais serviços aparecem |
| `/atendimento/configuracoes/visoes` (+ `/<id>`) | `visoes.gerenciar` | Lista e ordem das visões; edição de filtros, colunas e ordem das colunas |

Sem a permissão, o item some do menu e o servidor recusa de qualquer forma.

## 7. Dados fictícios (semente)

Catálogo de exemplo da seção 5.3 da documentação central (Conciliação bancária › Divergência de saldo, Falha de
leitura OFX/extrato; Mapeamento contábil › Plano de contas, Regras de rateio; Operacional › Treinamento, Dúvidas de
regra fiscal), dois campos adicionais (ex.: "Banco" e "Data do extrato" em Conciliação bancária) e cerca de
**40 chamados fictícios** em todos os status, com mensagens, notas e eventos, distribuídos entre os agentes de
demonstração, para cada visão de fábrica mostrar algo.

## 8. Critérios de aceite e testes

| # | Critério | Teste |
| --- | --- | --- |
| 1 | Número sequencial e único, mesmo com aberturas simultâneas | Integração |
| 2 | Assunto 10–150, serviço folha ativo obrigatório, solicitante vinculado à organização, campo adicional obrigatório exigido | Integração |
| 3 | Transições da seção 4 aceitas; as demais recusadas (ex.: Fechado → Em atendimento; resolver sem responsável) | Unitário + integração |
| 4 | Resposta do agente: Novo → Em atendimento, 1ª resposta gravada, "aguardando agente" limpo | Integração |
| 5 | Mensagem do cliente: Aguardando cliente/Resolvido → Em atendimento e marca "aguardando agente" | Integração |
| 6 | **Vazamento:** a leitura para cliente nunca devolve nota interna, campo interno nem chamado interno | Segurança |
| 7 | Eventos imutáveis no banco; nota interna editada só pelo autor ou com `comentarios.editar_de_outros`, com versão guardada | Segurança |
| 8 | Só `visoes.gerenciar` cria/edita visões; filtro com campo, operador ou valor desconhecido é recusado | Segurança |
| 9 | *Eu*, *fila atual* e *minhas equipes* resolvidos para quem vê; cada visão de fábrica traz exatamente o conjunto esperado | Integração |
| 9a | Fila atual só entre as filas visíveis do perfil (escolher outra é recusado); N1 abre por link um ticket da fila do CS | Segurança |
| 9b | Encaminhar só para a fila → "Novos" dela sem responsável; para pessoa → exige membro ativo da equipe e aparece em "Novos" da fila e em "Aguardando agente" da pessoa; sai de cada uma na resposta certa | Integração |
| 10 | Colunas só do catálogo; a lista respeita a ordem salva | Integração |
| 11 | Ações em lote aplicam as regras por chamado e informam falhas parciais | Integração |
| 12 | Exportar só com `chamados.exportar`; fórmula no CSV escapada | Segurança |
| 13 | Agente sem `chamados.editar` só lê; cliente não acessa nenhuma rota/ação de tickets | Segurança |
| 14 | Edição com versão desatualizada recusada | Integração |
| 15 | Menu: grupos Tickets e Configurações abrem/fecham; visões ativas aparecem na ordem definida, com contador | Manual (captura) |

Antes de integrar: revisão do **auditor** (vazamento de nota, permissões, filtros) e do **testador**.

## 9. Ordem de construção (um commit por passo)

1. ✅ Esquema (serviço, chamado, interação e versões, tags, observadores, visões, filas visíveis do perfil, fila
   atual da pessoa, campos adicionais), gatilho de imutabilidade da linha do tempo, permissões novas, semente
   (19/11/2026, migração `20261119131515_chamados`). Detalhes: `servicoId` é anulável no banco (chamado do cliente
   ainda não triado) e a regra "obrigatório" fica no servidor; "Todas as filas" = `pessoa.filaAtualTodas`;
   visões de fábrica em `src/modulos/chamados/visoes/definicoes.ts`, criadas pela inicialização; a migração
   acrescenta as permissões e filas de fábrica nos perfis já existentes (o N1 ganhou `chamados.ver_todos`). Os
   chamados fictícios entram no passo 2, gerados pelas próprias regras do servidor.
2. ✅ Regras do chamado no servidor (abrir, responder, nota, mensagem do cliente, atribuir, transferir, status,
   cancelar) e leitura para o cliente, com testes (critérios 1–7, 14); chamados fictícios na semente (19/11/2026).
   Código: `src/modulos/chamados/regras.ts` (puro), `servico.ts` (cada alteração trava a linha com
   `SELECT ... FOR UPDATE` e confere a versão, quando a tela a envia), `cliente.ts` (única leitura para o cliente,
   com lista fechada de campos). Nota interna não muda a versão (não conflita com a edição dos campos). Mensagem do
   cliente de quem não é solicitante (principal ou adicional), ou em chamado interno, responde "não encontrado". A semente
   cria 40 chamados pelas próprias regras; os FECHADOS são simulados direto no banco (aprovação vem na Etapa 3).
3. ✅ Menu lateral novo (Dashboard, grupos Tickets e Configurações expansíveis, seletor de fila atual), filas
   visíveis na tela do perfil, Dashboard vazio, `/atendimento` → Dashboard (19/11/2026). O grupo Tickets começa
   aberto; o grupo da página atual também; a escolha de abrir/fechar fica no navegador. Seletor de fila em
   `<details>` com um formulário por fila (funciona sem JavaScript); o servidor confere a fila em
   `src/modulos/chamados/filas.ts`. Editar perfil sem enviar filas mantém as atuais. Os links das visões e de
   "Novo ticket" levam a páginas dos passos 6 e 7; os contadores entram no passo 6.
4. ✅ Catálogo de serviços e campos adicionais (telas de configuração) (19/11/2026). Serviços: árvore com ↑/↓
   (troca com o irmão), editar em linha, desativar/reativar; nome único entre irmãos; ciclo e 4º nível recusados
   (`src/modulos/chamados/arvore.ts`). Campos: tipo não muda depois de preenchido em ticket; lista com 1 a 50
   opções; ligar de novo ao mesmo serviço atualiza "obrigatório".
5. ✅ Visões: validação do filtro, motor de consulta, visões de fábrica e tela de configuração (filtros, colunas,
   arrastar para ordenar) (critérios 8–10) (19/11/2026). Código em `src/modulos/chamados/visoes/`: `validacao.ts`
   (lista fechada; até 20 condições e 200 valores), `consulta.ts` (filtro → `where` do Prisma; busca sem acento
   limitada a 2.000 resultados; ordenação pedida inválida é ignorada), `servico.ts`. Visão de fábrica não é
   excluída (só desativada) e tem "Restaurar padrão". Datas do filtro no fuso de Brasília.
6. ✅ Lista de tickets: colunas configuradas, ordenação, busca, paginação, contadores no menu (19/11/2026).
   `/atendimento/tickets` sem visão abre a primeira ativa; visão com *fila atual* mostra a fila em uso; ponto âmbar no
   assunto = aguardando resposta do agente. A barra de lote e a exportação foram adiantadas para esta tela (passo 8).
7. ✅ Tela do ticket e abertura pelo agente (19/11/2026). Linha do tempo com descrição, mensagens, notas (editáveis
   por quem pode, com edições guardadas) e eventos em texto; editor com as três ações de resposta; coluna lateral com
   status, encaminhar (seletor agrupado por fila), dados (campos adicionais acompanham o serviço escolhido;
   solicitantes adicionais entre as pessoas da empresa, antes observadores, D-060) e outros tickets da empresa. Formulários mandam a versão (critério 14).
   Ticket interno para agente usa a empresa dos agentes quando ele só tem esse vínculo. Testado pela tela: abrir e
   responder.
8. ✅ Ações em lote e exportação CSV (critérios 11–13) (19/11/2026). Até 100 tickets por vez; cada um passa pelas
   regras da ação individual e as falhas voltam com número e motivo. CSV (separador ";", UTF-8 com BOM, fórmulas
   escapadas, sem notas) por POST em `/atendimento/tickets/exportar`, que recusa outra origem e quem não tem
   `chamados.exportar`. Equipe nova ou reativada entra nos perfis que acompanham todas as filas.
9. ✅ Testes de segurança, auditor, testador, documentação (19/11/2026). Achados do auditor corrigidos (D-043);
   o testador acrescentou testes de borda (leitura do cliente, visões, lote, empresa dos agentes) e achou a tag do
   filtro normalizada diferente da tag gravada (corrigido, com teste). Ficaram para depois: versão por ticket nas
   ações em lote e privilégios do banco sobre os gatilhos de interação (Etapa 6). Testes: 63 unitários e 252 de
   integração.

Arrastar colunas usa o recurso nativo do navegador (sem biblioteca nova).

## 10. Respostas do usuário (19/11/2026, D-038 e D-039)

1. Visões de fábrica: só os tickets do próprio agente, **exceto "Novos"**, que é por fila (seção 3.4.1).
2. Atribuição automática fica para a Etapa 5; nesta etapa o agente assume os tickets em "Novos".
3. Descrição e respostas em texto simples nesta etapa; editor com negrito e imagens depois.
4. Todo chamado entra na fila Suporte – N1; o N1 escolhe o serviço e encaminha para a área (seção 4).
5. Fila visível é configurada por perfil; a fila não restringe o acesso a um ticket específico (busca ou link).
6. Encaminhar para a fila → "Novos" da fila; para uma pessoa → "Atribuídos a mim" dela.

7. Encaminhado a uma pessoa: aparece em "Novos" da fila (todos veem os mesmos novos) e em "Aguardando agente" da
   pessoa, mesmo com a última mensagem sendo do N1 (D-039).
8. Visão "Todos": todos os tickets, de qualquer status (da fila atual; "Todas as filas" para quem vê todas).
