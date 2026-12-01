# Módulo 03 – Portal do Cliente (Etapa 3)

Situação: **aprovada em 23/11/2026; construída e revisada em 24/11/2026 (passos 1 a 6, seção 8); visão de cliente (D-048) e avaliação (D-049) feitas.** Requisitos de origem: documentação central, seções 3.1,
5.1, 5.2, 7 e 18. Decisões: D-012, D-013, D-017, D-027, D-036, D-037, D-041, D-043, D-047, D-048.

No portal o chamado se chama **chamado** e aparece como "Chamado #N" (D-013, D-017); "ticket" é só das telas do
agente.

## 1. Objetivo

O cliente abre, acompanha e responde os próprios chamados, aprova a solução ou diz que não resolveu, sem nunca ver
nota interna, campo interno, chamado interno ou chamado de outra empresa. O Cliente Gestor acompanha os chamados de
toda a empresa. Pronto quando o **teste de isolamento entre empresas** estiver verde (seção 18 da documentação
central).

## 2. Escopo

| Entra | Fica para depois |
| --- | --- |
| Página **Início** do cliente (D-037): aguardando minha ação, abertos, resolvidos recentes | Anexos na abertura e na resposta (Etapa 4, com o armazenamento S3) |
| Lista "Meus chamados" com busca por número/assunto e filtro por status | E-mail de confirmação e notificações (Etapa 4) |
| Abertura pelo portal: serviço (com orientação), campos adicionais do serviço, assunto, descrição (sem urgência: entra Normal, D-050) | Pesquisa de satisfação por e-mail (Etapa 5). A nota 0–10 ao aprovar já existe (D-049) |
| Tela do chamado: conversa estilo chat (só mensagens públicas e mudanças de status), nova resposta | Cobranças 2/4/6/30 e fechamento automático (Etapa 5) |
| **"Aprovar solução e encerrar"** e **"Não resolvido"** (com comentário), só em Resolvido | Cancelamento pelo cliente: **não existe** (resposta do usuário, 23/11/2026) |
| Cliente Gestor: vê e responde os chamados da empresa | Gestor abrir chamado em nome de colega ou aprovar a solução do chamado de outra pessoa |
| Menu do portal e cabeçalho com nome, empresa e "Sair" | Base de conhecimento (Q-08) |

## 3. Quem vê o quê (regra única no servidor)

Uma só função de posse, `clientePodeVer` em `src/modulos/chamados/cliente.ts`, usada por **toda** leitura e ação do
portal (D-012). Cliente = pessoa `CLIENTE`, acesso `ATIVA`, não excluída. Chamado interno nunca aparece.

| Papel no chamado | Ver | Responder | Aprovar / Não resolvido |
| --- | --- | --- | --- |
| Solicitante, principal ou adicional (D-058, D-060, D-067) | Sim | Sim | **Sim** (qualquer um; vale a primeira decisão) |
| Gestor da empresa do chamado (perfil com escopo `ORGANIZACAO` **e** vínculo `gestor` com a empresa) | Sim | Sim | Não |
| Qualquer outro | Não | Não | Não |

**Observador não existe mais (D-060):** quem precisa acompanhar entra como solicitante adicional (tela do ticket,
`chamado_solicitante`) e passa a poder aprovar ou recusar também. O acesso do adicional vale só enquanto ele tem vínculo
com a empresa do chamado e está com acesso ativo; agente nunca é adicional de chamado de cliente (D-053).

- "Não existe" e "não é seu" têm a **mesma resposta** (404 / "Chamado não encontrado"), sem diferença de tempo
  perceptível que revele a existência.
- O portal identifica o chamado pelo **número** (`/portal/chamados/<numero>`); o servidor converte número → id e
  aplica a posse. Número inválido, interno ou alheio dá a mesma resposta.
- Mudança necessária: `registrarMensagemDoCliente` passa a usar a mesma regra de posse (hoje recusa o gestor).
- Ação de agente (`/atendimento/**` e funções que exigem permissão de agente) continua recusada para cliente
  (critério 13 da Etapa 2).
- **Visão de cliente (D-048):** agente ativo com a permissão `portal.usar_como_cliente` (fábrica: só Administradores)
  usa o portal como **solicitante comum, nunca gestor**, com a empresa do seu vínculo (empresa dos agentes). Item
  "Portal do cliente" no menu do atendimento; no portal, selo "visão de cliente" e link "Voltar ao atendimento".
  Regra em `pessoaDoPortal` (`cliente.ts`) e `exigirPortal` (`sessao.ts`). Chamados de teste:
  `npm run banco:teste-portal [-- --gravar]` (tag `teste-portal`, assunto "[Teste]").

## 4. Regras das ações (no servidor)

### 4.1 Abertura pelo portal

Nova função `abrirChamadoPeloCliente(clienteId, dados)` (não reutiliza `abrirChamado`, que exige `chamados.editar`):

- Solicitante = o próprio cliente (o formulário não tem campo de solicitante). Origem = `PORTAL`; tipo =
  Requisição; `interno` = falso. Tags, solicitantes adicionais, equipe, responsável e campos internos **não** vêm do cliente:
  o servidor ignora qualquer valor enviado.
- Empresa: se o cliente tem um só vínculo, é ela; com vários, ele escolhe entre os **próprios** vínculos (o servidor
  confere).
- Mesmas validações da abertura do agente: assunto de 10 a 150, descrição obrigatória, serviço **folha ativo**,
  campos adicionais obrigatórios do serviço. O cliente **não escolhe urgência**: o chamado entra Normal e o servidor
  ignora qualquer valor enviado (D-050).
- Campos adicionais: o cliente só preenche os **visíveis ao cliente**. Valor enviado para campo interno é recusado;
  campo interno obrigatório não é cobrado do cliente (o N1 completa depois).
- Entra na fila **Suporte – N1** como `NOVO`, em "Novos" e "Aguardando agente" (D-038/D-039), igual à abertura do
  agente.
- Proteção contra envio duplo: botão desabilitado durante o envio e o servidor rejeita um segundo envio idêntico do
  mesmo cliente em até 10 s (devolve o chamado já criado).
- Depois de criado: mostra "Chamado #N aberto" e leva à tela do chamado.

### 4.2 Resposta do cliente

`registrarMensagemDoCliente` (já existe): marca "aguardando agente"; em Aguardando cliente ou Resolvido volta a Em
atendimento; recusada em Fechado/Cancelado ("Este chamado já foi encerrado. Abra um novo chamado.").

### 4.3 Aprovar solução e encerrar

**Avaliação (D-049):** ao aprovar, o solicitante dá **nota de 0 a 10** (obrigatória) ao atendimento do Conciliador e
pode deixar um **comentário de fechamento**, obrigatório para notas de 0 a 6 (`validarAvaliacao` em `regras.ts`,
`NOTA_BAIXA_MAX = 6`). Fica em `avaliacaoNota`, `avaliacaoComentario` e `avaliadoEm` (restrição 0–10 no banco) e na
nota do evento de fechamento; a equipe vê no bloco "Avaliação do cliente" do chamado. "Não resolvido" não pede nota.

Função `aprovarSolucao(clienteId, chamadoId, nota, comentario?)`: só o **solicitante**, só em `RESOLVIDO` → `FECHADO`, com evento
de status de motivo "Solução aprovada pelo cliente" (o agente vê o motivo; o cliente vê a linha "Fechado"). Em qualquer outro status, recusa
com mensagem clara (ex.: o agente reabriu enquanto o cliente olhava a página).

### 4.4 Não resolvido

Nova função `recusarSolucao(clienteId, chamadoId, comentario)`: só o **solicitante**, só em `RESOLVIDO`; comentário
**obrigatório** (mesmos limites da mensagem). Grava o comentário como mensagem pública do cliente e passa a
`EM_ATENDIMENTO` com evento "Cliente informou que não foi resolvido"; marca "aguardando agente". (A seção 5.2 da
documentação central e a D-010 preveem isso. A nota 0–10 ao aprovar entrou com a D-049, seção 4.3.)

## 5. Telas

Visual pela identidade visual (`04_identidade_visual.md`), só com tokens. Funciona em celular (largura de 360 px).

| Rota | Conteúdo |
| --- | --- |
| `/portal` | **Início** (só chamados em que a pessoa é solicitante, principal ou adicional, também para o gestor): blocos "Aguardando sua resposta" (destaque; Aguardando cliente e Resolvido à espera de aprovação), "Em aberto" e "Resolvidos recentemente" (últimos 30 dias); botão "Abrir chamado" |
| `/portal/chamados` | Lista: Chamado #N, assunto, serviço, status (sem urgência, D-050) (rótulo do portal, seção 5.2 da documentação central), última atualização; busca por número/assunto; filtro por status; paginação. Gestor tem o seletor **"Meus chamados / Todos da empresa"** e a coluna Solicitante |
| `/portal/chamados/novo` | Abertura (seção 4.1): serviço em árvore e a orientação do serviço escolhido, campos adicionais, assunto, descrição |
| `/portal/chamados/<numero>` | Cabeçalho (Chamado #N, assunto, status); dados visíveis ao cliente (serviço, responsável, status, justificativa, tags, campos adicionais **não internos**); conversa estilo chat (mensagens da equipe à esquerda, do cliente à direita; mudanças de status como linhas discretas); caixa de resposta (some em Fechado/Cancelado); em Resolvido, para o solicitante, os botões "Aprovar solução e encerrar" e "Não resolvido" |

Menu do portal: Início, Meus chamados, Abrir chamado, Sair. A página provisória atual de `/portal` é substituída.

## 6. Dados de verificação

Sem semente fictícia nova neste banco (D-046: não rodar `banco:semente`). Os testes de integração criam os próprios
dados no banco `chamados_teste`: duas empresas, cliente comum, cliente gestor e solicitante adicional (antes observador) em cada uma, chamado
interno, nota interna e campo interno.

## 7. Critérios de aceite e testes

| # | Critério | Teste |
| --- | --- | --- |
| 1 | **Isolamento entre empresas:** cliente e gestor da empresa A não veem, listam, buscam, respondem nem aprovam chamado da empresa B (por número, por id e pela busca); resposta igual à de chamado inexistente | Segurança |
| 2 | Cliente comum vê só os chamados em que é solicitante (principal ou adicional); gestor vê os da empresa inteira; gestor sem vínculo `gestor` ou com perfil de escopo próprio não vê os de colegas | Segurança |
| 3 | **Vazamento:** nenhuma tela ou ação do portal devolve nota interna, evento interno, campo interno ou chamado interno | Segurança |
| 4 | Abertura: origem Portal, solicitante = o cliente, entra em Suporte – N1 como Novo; tags, solicitantes adicionais, equipe, responsável, interno e empresa alheia enviados pelo cliente são ignorados ou recusados | Integração + segurança |
| 5 | Abertura valida assunto 10–150, serviço folha ativo e campos adicionais obrigatórios; envio duplo em 10 s não cria dois chamados | Integração |
| 6 | Resposta: solicitante (principal e adicional) e gestor respondem; Aguardando cliente/Resolvido → Em atendimento; Fechado/Cancelado recusa | Integração |
| 7 | Aprovar: qualquer solicitante (principal ou adicional) e só em Resolvido → Fechado, com evento; gestor recusado; status mudado no meio recusado | Integração + segurança |
| 8 | Não resolvido: só o solicitante, só em Resolvido, comentário obrigatório; vira mensagem pública + Em atendimento + aguardando agente | Integração |
| 9 | Cliente não acessa rota nem ação de `/atendimento`; agente não usa as ações do portal | Segurança |
| 10 | Início mostra os blocos certos; a lista respeita busca, filtro e o seletor do gestor | Integração + manual (captura) |
| 11 | Telas funcionam em 360 px e em modo claro | Manual (captura) |

Antes de integrar: revisão do **auditor** (isolamento, posse, vazamento) e do **testador**.

## 8. Ordem de construção (um commit por passo)

1. ✅ Posse única (`papelDoCliente`, também dentro da transação): `registrarMensagemDoCliente` com a regra do gestor;
   leitura por número (`chamadoDoClientePorNumero`); testes 1, 2, 3 e 6 em `portal.integracao.test.ts`.
2. ✅ Ações do cliente (`servico.ts`): `abrirChamadoPeloCliente`, `aprovarSolucao`, `recusarSolucao`; consultas
   (`cliente.ts`): `listarChamadosDoCliente`, `inicioDoCliente`; testes 4, 5, 7, 8 e a parte automática do 10.
3. ✅ Layout e menu do portal (`app/portal/layout.tsx`, `componentes/portal/MenuPortal.tsx`); tela do chamado
   (`app/portal/chamados/[numero]`: conversa, resposta, aprovar/não resolvido); ações em `app/portal/acoes.ts`.
   `/portal` mostra uma lista simples até o passo 5. Conferência visual logado como cliente: no passo 6.
4. ✅ Abertura pelo portal (`app/portal/chamados/novo`): serviço, orientação, campos adicionais visíveis ao cliente
   (os internos nem chegam ao navegador), assunto e descrição (urgência saiu com a D-050); empresa só para quem tem
   mais de uma; depois
   leva ao chamado com o aviso "Chamado #N aberto".
5. ✅ Lista (`app/portal/chamados`: busca, filtro de situação, seletor "Meus / Todos da empresa" do gestor,
   paginação) e página Início (`app/portal`), com o componente `componentes/portal/ListaChamados.tsx`.
6. ✅ Teste 9 (`acesso/protecao-rotas.test.ts`: toda página, rota e ação do atendimento e do portal chama a guarda
   certa; acesso cruzado no `portal.integracao.test.ts`), conferência visual dos critérios 10 e 11 (360 px e modo
   claro, Chrome headless; roteiro em `testes/roteiros_manuais/portal_criterios_10_11.md`), revisão do auditor e do
   testador e correções:
   - agente com `portal.usar_como_cliente` que está ligado a chamado de cliente que não abriu (então como observador,
     hoje como solicitante adicional, que a regra nem aceita) não o vê nem responde pelo portal: no portal o agente é
     só solicitante dos que abriu (D-053);
   - rascunhos, abas e preferências do atendimento no navegador são apagados ao sair e quando outra pessoa entra no
     mesmo navegador (D-053);
   - texto só com caracteres invisíveis conta como vazio; comentário de avaliação longo demais dá erro;
   - mensagens do portal dizem "chamado" ("Chamado não encontrado.", "Este chamado já foi encerrado...");
   - regra de status e urgência das visões com fonte única em `regras.ts`; plano de reversão da migração de
     urgência (especificação 04, seção 2).
   Pontos levados ao usuário: tags visíveis ao cliente (B3, resolvido: o portal não mostra mais tags, D-065) e
   resposta de solicitante adicional/gestor reabrindo chamado Resolvido sem passar pela avaliação (B4).

## 9. Respostas do usuário (23/11/2026)

- Anexos e e-mail de confirmação ficam para a Etapa 4.
- Em Resolvido, o cliente pode aprovar ou dizer "Não resolvido" (com comentário), que reabre.
- O cliente **não** cancela chamado no portal.
- Cliente Gestor vê e responde os chamados da empresa; aprovar a solução é só do solicitante.
