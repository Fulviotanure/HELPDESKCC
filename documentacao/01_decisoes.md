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

### D-133 – Caixa de resposta cresce até o topo da conversa
- **Data:** 04/12/2026 · **Situação:** Vigente
- **Decisão:** Na tela do ticket (computador), a caixa de resposta aberta cresce com o texto ou a imagem sem o limite de ~85% (D-126): ocupa a conversa até a faixa dos botões do topo (quem está vendo, total, histórico, expandir); dali em diante o texto rola dentro do editor e a barra de formatação e o botão de envio continuam à vista. A conversa encolhe até essa faixa e segue rolando. No celular continua o limite antigo. Altera só esse ponto da D-126.
- **Motivo:** Pedido do usuário: respostas longas e prints grandes precisam de espaço até o topo, junto às abas.

### D-132 – Quem está vendo o ticket e evento visualizou no histórico
- **Data:** 04/12/2026 · **Situação:** Vigente
- **Decisão:** A tela do ticket (agente) e a do portal (cliente) avisam o servidor a cada 15 s enquanto a aba está visível (tabela presenca_chamado). Conta como vendo quem avisou nos últimos 45 s. Na barra da conversa, à esquerda do total de interações, um olho fica verde quando mais alguém, agente ou cliente, está vendo; o clique mostra Só você ou você e os demais (nome e se é agente ou cliente). Cada visualização nova (primeira vez, ou volta depois de 45 s sem ver) grava o evento CHAMADO_VISUALIZADO (visualizou o ticket) no histórico, que o cliente não vê; duas abas juntas geram um evento só (linha travada na transação). O cliente não recebe quem mais está vendo. O botão do histórico de alterações passa do olho para o ícone de relógio com seta.
- **Motivo:** Pedido do usuário: saber se outra pessoa está no mesmo ticket e registrar quem viu e quando.

### D-131 – Interações numeradas e total na barra da conversa
- **Data:** 04/12/2026 · **Situação:** Vigente
- **Decisão:** Cada interação do ticket tem um número, mostrado como número simples (sem '#', para não confundir com o número do ticket) no início do cabeçalho do balão: a descrição do pedido é a 1, depois as mensagens públicas e as ações internas na ordem em que aconteceram; mudanças automáticas (eventos) não contam. Na barra da conversa, ao lado do olho e do expandir, um botão mostra o total e liga ou desliga os números (escolha guardada no navegador, números à mostra por padrão). Contagem em regras.ts (numerarInteracoes, totalDeInteracoes).
- **Motivo:** Pedido do usuário: poder citar e localizar interações pelo número e ver de relance quantas há.

### D-130 – Conversa como no WhatsApp: canal na primeira mensagem, balão verde e fotos
- **Data:** 04/12/2026 · **Situação:** Vigente
- **Decisão:** A primeira mensagem (descrição do pedido) volta a mostrar data e canal (Sistema, E-mail, WhatsApp), revertendo nesse ponto a D-126. Mensagem que veio ou foi pelo WhatsApp fica num balão verde (tokens bolha-whatsapp e bolha-whatsapp-borda), do cliente e da equipe; o canal WhatsApp em si continua para depois (D-109). O círculo ao lado de cada mensagem mostra a foto de perfil da pessoa, senão as iniciais. Hoje só agente tem foto servida (lerFoto); a foto do cliente depende de ele poder enviar uma pelo portal, o que ainda não existe.
- **Motivo:** Pedido do usuário: ver por onde o pedido chegou e ter uma conversa com cara de WhatsApp, com as fotos de quem fala.

### D-129 – Ticket público ou interno escolhido no bloco do Solicitante
- **Data:** 04/12/2026 · **Situação:** Vigente
- **Decisão:** No topo do bloco Solicitante do ticket há a escolha Público | Interno, que salva ao escolher e vira evento VISIBILIDADE_ALTERADA no histórico. Público é o comum; 'abrir como agente' nasce interno (D-119). O servidor (alterarVisibilidade) exige chamados.editar e chamados.ver_todos, recusa ticket fechado e recusa deixar público o ticket que tem agente como solicitante principal ou adicional (agente só é solicitante de ticket interno).
- **Motivo:** Pedido do usuário: quase todo ticket é público; o agente precisa poder marcar ou desmarcar interno no próprio ticket, sem expor ao portal ticket de agente.

### D-128 – Serviço escolhido numa janela; fila sem "Novos da fila"
- **Data:** 04/12/2026 · **Situação:** Vigente
- **Decisão:** O campo Serviço (ticket e abertura no portal) abre uma janela: busca no topo, grupos com setinha para expandir e recolher (com a orientação do grupo, se houver) e cada serviço com a orientação embaixo; clicar no serviço escolhe e fecha. No ticket há também "A definir". Substitui a lista flutuante em árvore da D-127 (o resto da D-127 continua). Na seleção Fila e agente, a fila aparece só com o nome, sem "Novos da fila".
- **Motivo:** Pedido do usuário: ler os serviços com calma e escolher com um clique; nomes de fila limpos.

### D-127 – Catálogo real de serviços, seletor em árvore e serviço "a definir"
- **Data:** 04/12/2026 · **Situação:** Vigente
- **Decisão:** O catálogo passa a ser a lista real do usuário (6 grupos na raiz, 25 serviços dentro; `prisma/catalogo-servicos.ts`), com nome, lugar na árvore e orientação ("Categoria usada para…"); o asterisco de alguns itens não muda nada. Serviço não tem mais equipe responsável na configuração (não direcionava nada): quem define o serviço é o N1 ao pegar o ticket. No banco local, chamados e serviços de teste foram apagados e recriados (`banco:recriar-chamados-teste -- --gravar --catalogo`): os Novos ficam "a definir" e os demais com o serviço do assunto. A seleção de serviço virou janela (D-128). O serviço pode voltar para "A definir" a qualquer momento (os campos adicionais dele saem junto), menos em ticket Resolvido; Fechado continua sem alteração.
- **Motivo:** Pedido do usuário: catálogo igual ao real, escolha rápida por grupos e liberdade do N1 para desfazer a escolha.

### D-126 – Tela do ticket mais limpa e mais área para a conversa
- **Data:** 04/12/2026 · **Situação:** Vigente (data e canal do primeiro balão: substituída pela D-130)
- **Decisão:** Na tela do ticket (agente): sai a trilha empresa › solicitante › nº do topo (continua nas páginas de empresa e pessoa do ticket); o título fica fora do quadro da conversa, encostado nas abas, com urgência, status e Opções ao lado; saem a linha "Aberto por… para… em…", a "Orientação do serviço" e a barra "Visualizar" (ações públicas e internas aparecem sempre; o histórico de alterações liga e desliga por um botão de olho ao lado do expandir). A pílula Responder flutua sobre a conversa, sem faixa própria; aberta, a caixa cresce com o texto ou imagem até cerca de 85% da conversa (no computador, substituído pela D-133: cresce até o topo da conversa). Os balões ocupam a largura toda. Coluna esquerda mais estreita (20rem), letras menores: um só cartão com solicitante, e-mail, telefone e "EMPRESA - CLASSIFICAÇÃO"; no bloco Atendimento, Serviço e Urgência vêm antes de Fila e agente; "Aberto em" e "Aberto por (nome · via canal)" ficam no fim do bloco e saem do primeiro balão. O assunto sai da coluna: é editado pelo lápis ao lado do título (envia só o assunto; a ação dos dados passa a tratar assunto ausente como "não altera"). A tela inteira usa zoom 0,9 (como o navegador em 90%); a animação de expandir desconta o zoom.
- **Motivo:** Pedido do usuário: aproveitar o máximo da tela para ler e escrever, sem repetir informação e sem espaço em branco na coluna de dados.

### D-124 – Imagem dentro da conversa, com tamanho ajustável
- **Data:** 04/12/2026 · **Situação:** Vigente
- **Contexto:** Pedido: inserir imagem na caixa de resposta do ticket (colar, arrastar ou botão) e ajustar o tamanho com alças. O armazenamento de anexos (S3, D-021) só chega na Etapa 4; o usuário escolheu guardar no PostgreSQL por ora, com limites maiores que os propostos (04/12/2026).
- **Decisão:** 1) Tabela imagem_mensagem (bytea, migração 20261204170000), presa ao ticket e a quem enviou: só JPEG, PNG ou WebP conferidos pelos bytes, até 5 MB e 2400 px de lado (o banco confere tipo, tamanho e lados; o servidor confere de novo). O navegador reduz para 2400 px e regrava a imagem (some a localização da foto); PNG continua PNG, o resto vira WebP. 2) Envio: rota POST /atendimento/tickets/[numero]/imagens, só agente com chamados.editar e só da mesma origem; colar, arrastar ou o botão Imagem da caixa de resposta. A imagem entra com até 640 px e as alças nos quatro cantos mudam a largura mantendo a proporção (extensão oficial @tiptap/extension-image 3.32.3, MIT, mesma família do editor). 3) HTML guardado: só <img src=/atendimento/imagens/<id> width=N alt=...>; largura inteira de 16 a 2400 sem unidade; altura, estilo, classe e qualquer outro atributo ou endereço (externo, data:, javascript:) são descartados na gravação e na exibição (texto-rico.ts). Ao exibir, a largura vale mas nunca passa da mensagem (altura proporcional). Texto puro da mensagem marca [imagem]; mensagem só com imagem é aceita. Parágrafos vazios no fim são retirados. 4) Quem vê: agente com chamados.ver_todos (rota /atendimento/imagens/[id]); no portal o endereço vira /portal/imagens/[id] e o cliente só vê imagem que está numa mensagem pública de chamado que ele pode ver (nunca de nota interna); vale também para mensagem trazida de outro ticket (D-112). Respostas com nosniff, CSP sandbox e cache privado. 5) Fica para depois: apagar imagens enviadas e não usadas; levar as imagens ao armazenamento da Etapa 4; imagens no e-mail (Etapa 4); imagem na resposta do cliente pelo portal (o portal segue com caixa de texto simples, D-052).
- **Motivo:** Atende o pedido sem esperar a Etapa 4, no mesmo padrão já revisado da foto de perfil (D-069), e sem abrir o HTML a estilos ou endereços arbitrários (D-012).

### D-123 – Agente sem o primeiro login pode receber tickets
- **Data:** 04/12/2026 · **Situação:** Vigente
- **Decisão:** Pode receber tickets (aparecer no seletor Fila e agente e ser responsável) o agente não excluído com acesso ATIVA, SEM_ACESSO ou CONVIDADA. BLOQUEADA nunca. Regra única em AGENTE_QUE_RECEBE (src/modulos/chamados/destinos.ts), usada pelo seletor e por validarDestino. Quem pode entrar no sistema e agir continua exigindo ATIVA. A fila Supervisão fica sem agentes por ora (decisão do usuário).
- **Motivo:** Os agentes importados do Movidesk entram SEM_ACESSO até o primeiro login pelo Google (importação); exigir ATIVA deixava quase todas as filas sem nomes, embora sejam funcionários ativos.

### D-122 – Seletor de fila e agente em árvore
- **Data:** 04/12/2026 · **Situação:** Vigente
- **Decisão:** Na seleção única de fila e agente (D-118), cada fila aparece seguida dos seus agentes, recuados abaixo dela. Escolher a fila manda o ticket para os Novos daquela fila, sem agente; escolher um nome abaixo da fila manda o ticket para aquela pessoa naquela fila. A busca que acha um agente mantém a fila dele visível. Só aparecem agentes com acesso ATIVO (quem está sem acesso ou bloqueado não pode atender). O componente SelecaoFlutuante ganhou a opção 'pai' para isso.
- **Motivo:** A lista separada em 'Filas (sem agente)' e 'Agentes' confundia: parecia não haver agentes, e não deixava claro em que fila o agente receberia o ticket.

### D-121 – Busca no próprio campo em todo menu de lista
- **Data:** 04/12/2026 · **Situação:** Vigente
- **Decisão:** Padrão de todo o sistema: o campo da seleção é a própria busca (combobox com lupa). Fechado, mostra a opção escolhida; ao clicar ou digitar, a lista flutua filtrada; setas, Enter e Esc funcionam. Sem caixa de busca separada dentro do menu. Componente único: src/componentes/SelecaoFlutuante.tsx (com seções opcionais); SeletorFilaAgente usa ele. As listas nativas (select) que restam devem migrar para ele.
- **Motivo:** Pedido do usuário: todo menu de lista deve ter a barra de pesquisa no próprio campo, padrão a todo o site.

### D-120 – Toda seleção em menu flutuante
- **Data:** 04/12/2026 · **Situação:** Vigente
- **Decisão:** Escolher um item de uma lista é sempre por menu flutuante com busca (SelecaoFlutuante, ou SeletorFilaAgente para fila e agente): botão com a opção atual que abre a lista sobre a tela. Nunca uma lista fixa aberta na página.
- **Motivo:** Pedido do usuário ao ver a lista de empresas fixa na tela de Novo ticket.

### D-119 – Novo ticket só com assunto e descrição; como agente ou para um cliente
- **Data:** 04/12/2026 · **Situação:** Vigente
- **Decisão:** A tela Novo ticket pede só assunto e descrição. Primeiro o agente escolhe: Como agente (o solicitante é quem está logado e o ticket é interno) ou Para um cliente (escolhe a empresa, mostrada como CNPJ - nome e pesquisável por nome ou CNPJ, e depois o cliente dela, pesquisável por nome ou e-mail). Saem da abertura serviço, campos adicionais, urgência (Normal), outros solicitantes e a marcação de interno; o serviço passa a ser opcional na abertura pelo agente e continua obrigatório para resolver. O ticket entra em Novos na fila de entrada (Suporte – N1) e, criado, abre numa aba para quem abriu, que a fecha quando quiser.
- **Motivo:** Pedido do usuário: abertura simples, com os dados de empresa e cliente vindos da escolha ou de quem está logado.

### D-118 – Relacionado mantém fila e agente; fila e agente numa seleção só
- **Data:** 04/12/2026 · **Situação:** Vigente
- **Decisão:** O ticket criado pela janela Criar novo (pai/filho) não vai para a fila de entrada: fica na fila e com o agente do ticket de origem (Em atendimento, com os eventos de atribuição), ou nos escolhidos na própria janela. Manter o agente de origem vale mesmo se ele estiver fora da fila. Fila e agente passam a ser uma seleção só (SeletorFilaAgente), na janela e no bloco Atendimento do ticket: lista com as filas em cima e os agentes embaixo (cada um com a fila dele), com busca por nome de fila ou de agente; escolher só a fila deixa o ticket sem agente; escolher um agente leva a fila dele junto.
- **Motivo:** Pedido do usuário: não ir para Novo, manter fila e responsável, e evitar perder o agente ao trocar de fila (antes, trocar a fila tirava o agente).

### D-117 – Ticket nunca é cancelado: só encerrado (Fechado) e arquivado
- **Data:** 04/12/2026 · **Situação:** Vigente
- **Decisão:** O status Cancelado deixa de existir. Saem o "Cancelar ticket…" da tela do ticket, a opção Cancelado da ação em lote, o filtro Cancelados do portal e o campo canceladoEm. O ticket só é encerrado pelo caminho normal (Resolvido → aprovação do cliente), sem atalho no lugar do botão. Migração 20261204150000_sem_status_cancelado: os que estavam Cancelados viram Fechados (fechadoEm = data do cancelamento) e o valor sai do enum. A linha do tempo, imutável, continua mostrando "Cancelado" nos eventos antigos (agente e portal), sem o motivo para o cliente. Visão salva com Cancelado no filtro ignora esse valor. Mapeamento do Movidesk: Cancelado → Fechado.
- **Motivo:** Pedido do usuário: um ticket nunca é cancelado nem apagado, só encerrado e arquivado. Escolhas do usuário: só retirar o botão (sem "Encerrar ticket") e acabar com o status, convertendo os existentes.

### D-116 – Justificativa sai da tela do ticket
- **Data:** 04/12/2026 · **Situação:** Vigente
- **Decisão:** O campo "Justificativa (o cliente vê)" saiu do bloco de dados do ticket no atendimento. A ação de salvar os dados deixou de enviar a justificativa, então a que já está gravada fica como está (não é apagada); onde já existe, ela continua aparecendo só para leitura (ticket sem edição e portal). O campo no banco não muda.
- **Motivo:** Pedido do usuário: tirar o campo da tela.

### D-115 – Criar novo pai/filho em janela sobre o ticket
- **Data:** 04/12/2026 · **Situação:** Vigente
- **Decisão:** Opções → Ticket pai/filho → Criar novo abre uma janela por cima do ticket (que continua ao fundo) com o assunto (o do ticket, editável) e as interações a levar: todas, só a primeira, só a última, selecionar ou nenhuma, contando só mensagens públicas e ações internas. Ao confirmar, o servidor (criarRelacionado) abre o ticket na hora com os mesmos solicitante, empresa, serviço, campos adicionais, urgência, interno e descrição, já ligado ao de origem, e a janela mostra o número com Abrir ou Ficar neste ticket. A descrição deixa de ser item da escolha (o novo ticket já nasce com ela). Sai o caminho pelo formulário de novo ticket (?filhoDe/?paiDe).
- **Motivo:** Pedido do usuário: abrir como o ticket ao fundo, com uma janela pedindo o que levar, e ao confirmar o ticket ser aberto e relacionado na hora. Substitui só o item Criar novo da D-112.

### D-114 – Outros solicitantes: só o botão + e uma janela
- **Data:** 04/12/2026 · **Situação:** Vigente
- **Decisão:** No bloco Solicitante da tela do ticket, Outros solicitantes mostra só o título, um botão + e a lista dos que já foram acrescentados (com Remover); saíram os textos "Nenhum além do solicitante principal", "Não há outras pessoas desta empresa para acrescentar" e a explicação. O + abre uma janela (`dialog`, como a de Criar novo) com a lista de pessoas da empresa e Adicionar; se a empresa não tem outro cliente, a janela avisa isso. A janela fecha sozinha quando o servidor confirma. Regras e ação no servidor não mudaram.
- **Motivo:** Pedido do usuário: tirar os textos e deixar só um + que abre a janela para acrescentar solicitante ou avisa que a empresa não tem outro cliente.

### D-112 – Ticket pai e filho
- **Data:** 04/12/2026 · **Situação:** Vigente (o item "Criar novo" foi substituído pela D-115)
- **Decisão:** Menu Opções do ticket: Ticket pai e Ticket filho, cada um com Criar novo e Relacionar a um já existente (pelo número). Árvore de vários níveis (chamado.paiId): um pai por ticket, sem ciclo (conferido sob trava única da transação), sem ligação de status. Desvincular pelo bloco Tickets relacionados, de qualquer lado. Criar novo abre o formulário já preenchido com os dados do ticket de origem e deixa levar todas as interações, só a primeira (descrição do pedido), só a última, as selecionadas ou nenhuma; as cópias mantêm autor, texto e data e levam a marca do ticket de origem (interacao.copiadaDeChamadoId). Mensagem pública só continua pública se os dois tickets forem da mesma empresa e nenhum for interno; senão entra como ação interna. Ligar exige chamados.editar e chamados.ver_todos. Eventos PAI_DEFINIDO, PAI_REMOVIDO, FILHO_ADICIONADO e FILHO_REMOVIDO nos dois tickets. Portal: o cliente vê pai e filhos que também pode abrir; a cópia aparece como trazida de outro chamado, sem número.
- **Motivo:** Pedido do usuário (menu do Movidesk), com as respostas: vários níveis, nenhuma ligação de status, escolha das interações a levar e relação visível no portal. A regra da mensagem pública evita que o cliente de uma empresa leia a conversa de outra.

### D-111 – Empresa e pessoa abertas de dentro do ticket ficam na aba dele
- **Data:** 03/12/2026 · **Situação:** Vigente
- **Decisão:** Na tela do ticket, a trilha empresa › pessoa › #número e os nomes do solicitante e dos outros solicitantes abrem a ficha dentro do próprio ticket: /atendimento/tickets/<n>/empresa e /atendimento/tickets/<n>/pessoa/<id> (só o solicitante principal ou um adicional daquele ticket; outra pessoa dá 404). A aba do ticket continua ativa (numeroDaRota aceita esses sufixos), a barra lateral continua escondida, Configurações não é marcada, e a trilha fica no topo com o item atual marcado, para ir e voltar entre empresa, pessoa e ticket (o deslize segue a direção do clique). As fichas viraram componentes reaproveitados (organizacoes/FichaEmpresa.tsx e pessoas/FichaPessoa.tsx), usados também pelas telas de Configurações; abas, filtros e paginação ficam no endereço de dentro do ticket. Exige chamados.ver_todos mais a permissão da ficha (organizacoes.ver ou pessoas.ver). Links internos da ficha para outras pessoas ou empresas continuam indo para Configurações.
- **Motivo:** Pedido do usuário em 03/12/2026: ao estar num chamado e clicar numa pessoa ou empresa, manter-se no chamado, com a trilha empresa, pessoa, chamado para navegar sem abrir Configurações.

### D-110 – Ficha do agente: aba Atendimentos
- **Data:** 03/12/2026 · **Situação:** Vigente
- **Decisão:** Na tela da pessoa do tipo agente, além de Cadastro e Tickets (tickets em que ela é solicitante, D-061/D-073), há a aba Atendimentos (?aba=atendimentos) com os tickets em que o agente é o responsável, com contagem, filtros Todos/Abertos/Concluídos, paginação e a mesma tabela (coluna Empresa). Mesma permissão das outras listas: chamados.ver_todos (ficha.ts: contarTicketsDoAgente e ticketsDoAgente). Cliente não tem a aba.
- **Motivo:** Pedido do usuário (frente escolhida em 03/12/2026): ver na ficha do agente os tickets em que ele é o responsável; item do próximo passo 9.

### D-109 – Origem do chamado: só sistema, e-mail ou WhatsApp (API oficial)
- **Data:** 03/12/2026 · **Situação:** Vigente
- **Decisão:** Chamados só são abertos ou respondidos pelo sistema (portal ou atendimento) ou por e-mail; o WhatsApp entra como canal quando a API oficial for configurada. Telefone e API saem do enum OrigemChamado (migração 20261203160000_origem_sem_telefone: chamados com essas origens passam a INTERNO). INTERNO aparece como 'Sistema'. O formulário de novo ticket do agente não tem mais Origem: sempre Sistema; ticket interno só pela caixa 'Ticket interno' (a origem não decide mais). abrirChamado aceita origem só INTERNO, EMAIL ou WHATSAPP, reservada à entrada automática desses canais. O script de chamados de teste gera Sistema e E-mail. Na tela do ticket, o telefone do solicitante aparece logo abaixo do e-mail (o de WhatsApp primeiro; 'sem telefone' quando não há). A caixa de resposta ganha a aba WhatsApp desativada ('Em breve') ao lado de Ação pública e Ação interna, e Configurações ganha o item WhatsApp (esqueleto, permissão catalogo.gerenciar). A integração com a API oficial entra nos planos como fase própria.
- **Motivo:** Pedido do usuário em 03/12/2026: chamados só por e-mail ou sistema, sem telefone; WhatsApp pela API oficial para responder e receber respostas, com o telefone do usuário à vista no ticket.

### D-108 – Confirmar antes de se atribuir a ticket de outro agente
- **Data:** 03/12/2026 · **Situação:** Vigente
- **Decisão:** Na tela do ticket, 'Atribuir para mim' e escolher o próprio nome em Agente, quando o ticket já tem outro agente, perguntam: '<nome> já está atribuído a este ticket. Tem certeza de que quer se atribuir a ele?'. Cancelar não altera nada (a lista volta ao agente atual). No lote, 'Assumir' com tickets de outros agentes lista '#número (nome)' e pede a mesma confirmação. Usa a caixa de confirmação do navegador, como os demais botões do sistema; a versão do ticket continua protegendo contra mudanças nesse meio-tempo.
- **Motivo:** Pedido do usuário em 03/12/2026: tela de confirmação quando alguém se atribui a um chamado que já tem responsável.

### D-107 – Ações em lote conferem a versão de cada ticket
- **Data:** 03/12/2026 · **Situação:** Vigente
- **Decisão:** Resolve a auditoria B4. A lista envia, com o lote, a versão de cada ticket marcado (só os que ainda estão na lista). O servidor exige as versões (inteiro não negativo para cada ticket; senão recusa o lote inteiro sem alterar nada) e passa cada uma para assumir, encaminhar e alterar status. Ticket alterado por outra pessoa depois que a lista foi aberta não é tocado e volta nas falhas com a mensagem 'alterado por outra pessoa depois que a lista foi aberta; confira e tente de novo.'; os outros seguem. A lista se atualiza depois do lote.
- **Motivo:** Pedido do usuário (frente escolhida em 03/12/2026): evitar que o lote sobrescreva alteração feita por outra pessoa entre abrir a lista e enviar.

### D-106 – Troca de filtro desliza só a tabela
- **Data:** 03/12/2026 · **Situação:** Vigente
- **Decisão:** Complementa a D-105. Mudar só parâmetros de filtro da mesma página (visao, busca, ordenar, desc, pagina) não desliza a página: título, busca e pílulas ficam parados. Na lista de tickets, só a tabela desliza ao trocar de visão (DeslizeLocal em TransicaoDePagina.tsx, mesma direção do clique). Busca, ordenação e paginação trocam a tabela sem deslize. Outros parâmetros (ex.: ?tipo= de Agentes/Clientes) continuam como troca de página.
- **Motivo:** Pedido do usuário: ao clicar em filtros diferentes, só a tabela de dados deve mudar, sem a tela inteira se mexer.

### D-105 – Transições entre páginas: só deslizamento lateral na direção do clique
- **Data:** 03/12/2026 · **Situação:** Vigente
- **Decisão:** Substitui a parte de páginas da D-104 (o efeito gênio do ticket e o esmaecer saem; a animação dos menus suspensos continua). Toda troca de página, inclusive só de parâmetros do endereço (?visao=), é um deslize lateral de 320 ms: a página nova empurra a antiga, recortado na área do conteúdo. A direção segue o clique: link antes do item atual no mesmo grupo de navegação (nav, tablist, aside) entra pela esquerda e empurra para a direita; depois, o contrário. Fora de grupo (linha de tabela, botões) entra pela direita; o Voltar do navegador entra pela esquerda. Direção em html[data-direcao], lida pelo CSS no fim de globals.css. Reduzir movimento desliga.
- **Motivo:** Pedido do usuário: os efeitos anteriores ficaram ruins; quer só deslizamentos, no sentido do clique (de Finalizados para Concluídos empurra da esquerda para a direita e vice-versa).

### D-104 – Transições entre páginas e menus com animação
- **Data:** 03/12/2026 · **Situação:** Substituída por D-105 (na parte das páginas; a animação dos menus suspensos continua valendo)
- **Decisão:** Navegações usam o ViewTransition do React (sem dependência nova), num quadro em volta do conteúdo dos layouts do atendimento e do portal (TransicaoDePagina). Página comum: a que sai desliza um pouco e some, a que entra desliza e aparece; faixa de abas e barra lateral ficam paradas. Tela do ticket: abre crescendo a partir do ponto clicado e, ao sair dela, encolhe para dentro da aba do ticket (efeito gênio). Menus suspensos (pessoa; sino só ao abrir) abrem e fecham com escala e esmaecimento. Reduzir movimento desliga tudo. O usePathname fica dentro de Suspense para não travar a pré-renderização (Cache Components).
- **Motivo:** Pedido do usuário: animações suaves em todas as transições, com empurrões, deslizamentos e abertura e fechamento como na Apple.

### D-103 – Barra lateral desliza ao sumir e voltar
- **Data:** 03/12/2026 · **Situação:** Vigente
- **Decisão:** Na tela do ticket a barra lateral não some de uma vez: desliza para fora com margem negativa do tamanho dela (sem espremer o conteúdo) e volta deslizando, em 300 ms; no fim fica invisível para o teclado. Com reduzir movimento, sem animação.
- **Motivo:** Pedido do usuário: animação suave ao abrir a aba de um ticket ou voltar para Tickets.

### D-102 – Expandir a conversa: o quadro cresce e os vizinhos são empurrados para fora
- **Data:** 03/12/2026 · **Situação:** Vigente
- **Decisão:** Substitui o círculo da D-101. Ao expandir, o quadro da conversa cresce do lugar dele até a tela inteira em 1 s (posição e tamanho animados, o conteúdo se acomoda dentro), e os elementos marcados com data-empurrar (faixa de abas, trilha do ticket, coluna de dados) saem da tela pelo lado em que estão em relação à conversa. Minimizar faz o caminho inverso. Som só ao expandir (D-101). Com reduzir movimento, sem animação.
- **Motivo:** Pedido do usuário: em vez do círculo, o quadrado da conversa expandindo e os itens sendo empurrados para fora da tela.

### D-101 – Som e animação ao expandir a conversa do ticket
- **Data:** 03/12/2026 · **Situação:** Vigente
- **Decisão:** Expandir a conversa do ticket toca aplicacao/public/sons/expansao-de-dominio.mp3 (arquivo fornecido pelo usuário); minimizar não toca som e corta o da expansão, se ainda estiver tocando. Expandir e minimizar animam em 1 s um círculo que cresce a partir do botão até cobrir a tela (e encolhe de volta a ele). Com reduzir movimento no sistema, sem animação; se o navegador bloquear o som, a tela funciona igual. Durante a animação o botão espera. **A animação do círculo foi substituída pela D-102; o som continua valendo.**
- **Motivo:** Pedido do usuário: som e efeito de expansão sincronizados ao expandir e ao voltar.

### D-100 – Dados do ticket salvam sozinhos; conversa do ticket pode ser expandida
- **Data:** 03/12/2026 · **Situação:** Vigente
- **Decisão:** O bloco de dados do ticket (serviço, urgência, assunto, justificativa, campos adicionais) não tem mais botão Salvar dados: lista, urgência e caixa de marcar salvam ao mudar; texto e data salvam ao sair do campo, se o valor mudou; enquanto salva, os campos ficam travados. A regra continua no servidor (alterarDados, com versão). A coluna da conversa ganha um botão de expandir no canto superior direito: expandida, ocupa a tela inteira por cima das abas e da coluna de dados; o mesmo botão ou Esc volta. A escolha não fica guardada.
- **Motivo:** Pedido do usuário: toda modificação deve ser instantânea e a conversa precisa de mais espaço para leitura.

### D-099 – Interação de agente com ticket Novo atribui o ticket; selo Novo em verde forte
- **Data:** 03/12/2026 · **Situação:** Vigente
- **Decisão:** Qualquer ação de agente que mexe num ticket Novo e sem agente (nota interna, alterar dados como urgência ou serviço, acrescentar ou tirar solicitante, agendar retorno, além de responder, que já fazia isso pela D-079) atribui o ticket a quem agiu e o passa para Em atendimento, com os eventos no histórico. Ticket com agente não troca de agente; mudar status continua exigindo agente (D-079); encaminhar só para a fila continua deixando sem agente; ticket legado sem agente fora de Novo não é atribuído. Urgência só o agente marca: o portal não oferece o campo. Abrir o ticket não conta como interação: o ticket aberto pelo agente entra Novo, sem agente, na fila de entrada (confirmado pelo usuário). Selo Novo: fundo verde da marca #28db89 com texto índigo #1f0b5c.
- **Motivo:** Pedido do usuário: ticket Novo parado na fila depois de um agente já ter mexido nele não faz sentido; verde forte destaca o que ainda não tem dono.

### D-098 – Abas do atendimento encolhem até mostrar só o número
- **Data:** 03/12/2026 · **Situação:** Vigente
- **Decisão:** Na faixa de abas do topo do atendimento (`AbasAtendimento.tsx`), cada aba de ticket tem até 15rem e encolhe junto com as outras conforme se abrem mais tickets: o assunto vai sendo cortado com reticências e some quando a aba fica com menos de 8,5rem (consulta de contêiner); o número e o X ficam sempre. O mínimo é 5,5rem; só depois disso a faixa rola de lado. A aba geral (Início, Tickets...) e o + não encolhem.
- **Motivo:** Pedido do usuário: as abas de chamados devem ir diminuindo, conforme acumulam, até aparecer só o número.

### D-097 – Tempo limite dos testes de integração: 20 s
- **Data:** 03/12/2026 · **Situação:** Vigente
- **Decisão:** O projeto `integracao` do Vitest (`aplicacao/vitest.config.mts`) usa `testTimeout` e `hookTimeout` de 20 s (antes, o padrão de 5 s).
- **Motivo:** Três testes (pessoa excluída em cada fluxo; empresa dos agentes, dois) passavam sozinhos mas estouravam 5 s no encerramento da sessão, com a máquina carregada. Era tempo, não erro de lógica.

### D-096 – Fila N1 do Início: cartões encolhem conforme acumulam
- **Data:** 03/12/2026 · **Situação:** Revogada (pedido mal entendido: era a faixa de abas, ver D-098; a mudança na fila foi desfeita antes de ir para o código commitado)
- **Decisão:** O Início mostra toda a fila Suporte – N1 (até 40, do mais novo ao mais antigo; acima disso, "+N na fila" leva a Tickets). O tamanho do cartão depende da quantidade: até 3, cartão completo (número, empresa, assunto, cronômetro grande, barra e etiqueta); de 4 a 8, compacto (número, cronômetro e barra, dividindo a linha); acima de 8, só o número, com a cor e a faixa do prazo e o resto na dica. Regra em `densidadeDaFila` (`metricas-regras.ts`); `painelN1` passa a devolver `totalNaFila`. Substitui o limite de 3 cartões da D-093.
- **Motivo:** Pedido do usuário: a barra de chamados deve ir diminuindo até mostrar só o número conforme a fila acumula, sem esconder chamados.

### D-095 – Fora do prazo da N1 inclui quem ainda espera
- **Data:** 03/12/2026 · **Situação:** Vigente
- **Decisão:** No resumo da fila Suporte – N1 (Início), Fora do prazo soma as primeiras respostas de hoje dadas depois de 7 minutos e os chamados que ainda esperam na fila há mais de 7 minutos; o percentual no prazo usa esse total. A tela mostra quantos ainda estão sem resposta.
- **Motivo:** Pedido do usuário: o resumo mostrava 0 fora do prazo com chamados atrasados parados na fila.

### D-094 – Chamados de teste recriados nas empresas com DB
- **Data:** 03/12/2026 · **Situação:** Vigente
- **Decisão:** Os 65 chamados de teste antigos (54 ligados a fictícios excluídos e #55 a #65 do portal) foram apagados, com a linha do tempo, e a numeração voltou para #1. O script local npm run banco:recriar-chamados-teste (-- --gravar, --quantidade=N) apaga todos os chamados e abre N chamados de teste pelo serviço nas empresas importadas que têm DB (padrão cont_), com os contatos de cliente que elas já têm (sem acesso), variando status, fila, urgência, origem, agendamento e avaliação, tag teste. As travas de imutabilidade da linha do tempo são desligadas só dentro da transação do script e religadas antes do fim; o script recusa banco que não seja local. Fechado com avaliação para contato sem acesso é gravado direto (evento + campos), como a aprovação faria.
- **Motivo:** Pedido do usuário: chamados de teste nos tickets com banco de dados correto; escolhas do usuário: apagar todos os antigos, usar as empresas reais importadas, cerca de 50.

### D-093 – Início do agente igual ao desenho; meta de 20 por dia e gráfico do mês
- **Data:** 03/12/2026 · **Situação:** Vigente
- **Decisão:** O Início do agente segue o desenho Início: duas colunas; fila Suporte – N1 com só os 3 chamados que entraram por último na fila (do mais novo ao mais antigo), em cartões com cronômetro mm:ss (h:mm:ss até 24 h, depois dias e horas), barra até a meta de 7 min e etiqueta No prazo/Fora do prazo; Meu atendimento com Hoje, Esta semana e Este mês (atendidos e avaliados); Satisfação com CSAT e NPS por Dia/Semana/Mês (padrão Semana, ?periodo=); Atendidos por dia com o mês inteiro (dia 1 ao último, dias futuros vazios). A meta de atendidos passa a 20 por dia (substitui o exemplo de 15 da D-080). Base de conhecimento continua de fora até a Q-08.
- **Motivo:** Pedido do usuário: tela igual ao desenho, só os últimos 3 da fila, meta de 20 por dia e mês inteiro no gráfico.

### D-092 – Empresa e pessoas do Cliente admin no portal
- **Data:** 02/12/2026 · **Situação:** Vigente
- **Decisão:** O Cliente admin (gestor na visão Cliente admin) vê Empresa e Pessoas no grupo Minha empresa: edita só contato e endereço da própria empresa (razão social, CNPJ e dados da Receita ficam só leitura; nada interno sai), cadastra funcionário e remove o vínculo de funcionário. O funcionário nasce Cliente comum (perfil PROPRIOS), SEM_ACESSO, sem aprovação do atendimento, e fica ativo no primeiro login com o Google desse e-mail; e-mail já cadastrado ou de agente é recusado. A empresa vem sempre do vínculo de gestor, nunca da tela; na visão Cliente, agente e cliente comum a regra recusa. Não remove a si mesmo nem outro gestor. Histórico em HistoricoAcesso (PESSOA_CADASTRADA_PELO_GESTOR, PESSOA_DESVINCULADA_PELO_GESTOR, EMPRESA_ALTERADA_PELO_GESTOR).
- **Motivo:** Pedido do usuário: o Cliente admin cadastrar os funcionários da empresa; decisão do usuário: ativo na hora, cliente comum, sem convite por e-mail.

### D-091 – Filtros do Início e abas do portal
- **Data:** 02/12/2026 · **Situação:** Vigente
- **Decisão:** O Início do portal filtra por Todos, Abertos, Respondidos, A avaliar e Finalizados (contagens por filtro, links /portal?filtro=). O portal ganhou faixa de abas: a primeira mostra a última página geral e cada chamado aberto vira uma aba, com o estado no navegador (reaproveita abrirAba/fecharAba do atendimento).
- **Motivo:** Pedido do usuário para igualar o desenho e a navegação do atendimento; sem mudança de banco.

### D-090 – Visão Cliente / Cliente admin no menu da pessoa do portal
- **Data:** 02/12/2026 · **Situação:** Vigente
- **Decisão:** O gestor de empresa escolhe, no menu da pessoa do portal, entre Cliente (só os próprios chamados) e Cliente admin (chamados da empresa); só quem é gestor vê o seletor. Ajusta a D-087 (nome e lugar do seletor). Conta de teste do usuário promovida a gestor pelos serviços.
- **Motivo:** Pedido do usuário em 02/12/2026: ter as visões Cliente e Cliente admin no menu.

### D-089 – Início do portal igual ao desenho e chamados de teste por cliente
- **Data:** 02/12/2026 · **Situação:** Vigente
- **Decisão:** O Início do portal segue o desenho Cliente (saudação com empresa, Abrir chamado verde, aviso de solução, tabela com filtros Todos, Abertos e Concluídos; gestor vê a empresa com coluna Solicitante). A barra do portal tem Início e Meus chamados com contagem; Abrir chamado vira só o botão do Início. O script banco:teste-portal ganha --cliente=<e-mail> para abrir chamados de teste em nome de um cliente ativo.
- **Motivo:** Pedido do usuário em 02/12/2026: incluir chamados de teste e deixar o portal igual ao artefato.

### D-088 – Cargo só com filas: Ver como cliente sai do seletor
- **Data:** 02/12/2026 · **Situação:** Vigente
- **Decisão:** O seletor Cargo do menu da pessoa mostra só as filas; o grupo Ver como cliente e a opção Cliente saem do código e do Design. O portal segue acessível pelo endereço /portal para quem tem portal.usar_como_cliente. Substitui a opção Cliente da D-085 e da D-078.
- **Motivo:** Pedido do usuário em 02/12/2026: tirar Cliente da lista; o teste do portal será feito com conta de cliente real.

### D-087 – Cliente admin sai do Cargo; gestor alterna entre gestor e solicitante
- **Data:** 02/12/2026 · **Situação:** Vigente
- **Decisão:** O agente não tem mais o cargo Cliente admin (Cargo = filas e Cliente). O cliente gestor de empresa escolhe no portal entre Ver como gestor e Ver como solicitante; a escolha fica em pessoa.portalComoSolicitante e é aplicada no servidor (pessoaDoPortal), sem alterar permissões. Substitui a parte Cliente admin da D-078.
- **Motivo:** Pedido do usuário em 02/12/2026: o cargo era só teste dele; vai testar o portal com uma conta de cliente real e quer o gestor vendo também como solicitante.

### D-086 – Portal do cliente na casca do atendimento
- **Data:** 02/12/2026 · **Situação:** Vigente
- **Decisão:** O portal reaproveita EstruturaAtendimento: barra lateral com Início, Meus chamados e Abrir chamado e faixa superior com a pessoa; o cabeçalho com abas sai.
- **Motivo:** Cumpre o desenho da D-078 reutilizando componentes existentes, sem duplicar a barra.

### D-085 – Início do agente e seletor Cargo no código
- **Data:** 02/12/2026 · **Situação:** Vigente
- **Decisão:** Início com métricas pessoais, painel da fila Suporte – N1 com cronômetro de 7 min corridos e sem os cartões Tickets, Configurações e Dashboard; seletor Cargo no menu da pessoa com filas e, só com portal.usar_como_cliente, Ver como cliente (leva a /portal). Definições: atendido = chamado distinto com resposta pública da pessoa no período; CSAT = % notas 7 a 10; NPS = % 9 e 10 menos % 0 a 6; metas 15, 95 e 85 fixas em código. Cliente admin e Base de conhecimento ficam fora.
- **Motivo:** Implementa o desenho aprovado das D-078 e D-080 com a menor alteração; as metas editáveis e o Cliente admin dependem de decisões futuras (Q-08).

### D-084 – Login no formato do desenho e ticket sem folga na rolagem
- **Data:** 02/12/2026 · **Situação:** Vigente
- **Decisão:** A tela Entrar passa a ter painel da marca à esquerda (índigo, logo grande, texto da Central) e o formulário à direita; no celular o painel vira faixa no topo. As demais telas públicas seguem com o cartão central. Na tela do ticket, o botão Responder deixa de flutuar sobre a conversa na tela larga e ocupa uma faixa própria abaixo dela, e a lista de mensagens perde a folga de 96 px no fim (mantida só no celular, onde o botão é fixo). Início do agente com métricas, seletor Cargo e casca do portal do cliente continuam pendentes no código (D-078, D-080).
- **Motivo:** Pedido do usuário em 02/12/2026: levar as mudanças visuais do Design ao programa e ajustar o espaço em branco com rolagem nos chamados.

### D-083 – Só tema claro: o modo escuro e toda a sua configuração saem do sistema
- **Data:** 02/12/2026 · **Situação:** Vigente
- **Decisão:** O sistema passa a ter apenas o tema claro. Saem: o modo escuro grafite (D-071), o botão claro/escuro da faixa de abas e do menu da pessoa (AlternarTema), o cartão Aparência da aba Perfil (EscolherTema), o script de tema no layout, a escolha guardada no navegador (tema-escolhido) e o atributo data-tema, os ícones lua e sol e o logo alternativo para fundo escuro. O globals.css tem um valor por token (sem light-dark nem prefers-color-scheme) e color-scheme: light. O teste de cores (identidade-visual.test.ts) confere só o claro, que não sobrou modo escuro no CSS e a tabela de 04_identidade_visual.md; o npm run telas fotografa uma foto por tela, sem a checagem de roxo. O canvas de Design perde as telas escuras e os controles de tema. Substitui a D-071 e as partes de tema escuro de D-068, D-069 e D-072.
- **Motivo:** Pedido do usuário em 02/12/2026: retirar todo o modo escuro e trabalhar só com o claro, para o sistema ficar mais fácil e leve de mexer (um valor por cor, metade dos testes e das telas do Design).

### D-082 – Padrao do DB da empresa: cont_ + primeira palavra
- **Data:** 02/12/2026 · **Situação:** Vigente
- **Decisão:** O DB (organizacao.bancoDados) de todas as empresas segue cont_ + primeira palavra do nome fantasia, minuscula, sem acento, so letras e numeros (Alfa Contabilidade Ltda -> cont_alfa). Empate na primeira palavra: as empresas empatadas recebem mais palavras (cont_alfa_contabilidade); nomes iguais ganham _2, _3. DB 2 e a empresa dos agentes nao mudam; excluidas ficam de fora. Comando npm run banco:padronizar-db (previa) e -- --gravar (grava), com relatorio do valor antigo sempre fora do projeto. Aplicado no banco local em 02/12/2026 (10 empresas, 4 com empate; relatorio em dados-movidesk). Os tickets mostram o DB da empresa, entao passam a refletir o padrao sem mudar o chamado.
- **Motivo:** Pedido do usuario: reformular os chamados atuais no padrao cont_ nome reduzido; respostas: primeira palavra, padronizar todos.

### D-081 – Linha do ticket clicavel e Agendamentos como pagina propria
- **Data:** 02/12/2026 · **Situação:** Vigente
- **Decisão:** Na lista de tickets, clicar em qualquer ponto da linha abre o ticket (Ctrl/Cmd ou botao do meio abrem em nova aba; caixa de selecao, links e texto selecionado nao abrem). Agendamentos vira a pagina /atendimento/agendamentos (aba Agendamentos, item proprio no menu e destino do sino), com os meus tickets abertos com retorno marcado, a partir da visao de fabrica agendamentos; o link antigo ?visao= redireciona. Ticket agendado continua aparecendo nas visoes de status da lista de Tickets.
- **Motivo:** Pedido do usuario: seletor de clique em toda a linha e Agendamentos sem refletir a pagina Tickets.

### D-080 – Início do agente com métricas, fila N1 com cronômetro de 7 minutos e painéis; SLA só na primeira resposta da fila N1

*Meta de atendidos por dia alterada para 20 e gráfico do mês inteiro: ver D-093.*
- **Data:** 02/12/2026 · **Situação:** Vigente
- **Decisão:** 1) Início do agente: saem os cartões Tickets, Configurações e Dashboard (as métricas passam a ser o painel de números); ficam Avisos e Links úteis e entra Base de conhecimento (busca e artigos recentes). 2) Métricas pessoais, no modelo do relatório de performance de exemplo e sem SLA: chamados atendidos no dia, na semana e no mês; quantos dos atendidos foram avaliados pelo cliente (nota 0 a 10 da D-049); CSAT e NPS com meta e o indicador Meta atingida ou Abaixo da meta; gráfico de atendidos por dia com a linha da meta. Metas de exemplo: 15 atendidos por dia, CSAT de 95% ou mais, NPS de 85 ou mais. 3) SLA volta em um único ponto (ajusta a D-054, que dizia sem SLA): a primeira resposta de chamado novo na fila Suporte – N1, com meta de 7 minutos. O cronômetro mostra quantos minutos o chamado está na fila e para de correr assim que o agente responde. Embaixo do cronômetro vai o indicador No prazo (até 7 minutos) ou Fora do prazo (acima de 7). No Início, painel Fila Suporte – N1 com os chamados esperando e o resumo das primeiras respostas de hoje (quantas no prazo e fora do prazo, com a porcentagem no prazo); na lista de tickets, a visão Novos mostra o mesmo cronômetro e indicador. Nenhum outro prazo ou SLA existe. 4) O seletor Cargo do menu da pessoa fica como a caixa com seta que o menu já usa para a fila atual (decisão visual do usuário, 02/12/2026). 5) Para a conversa de código, a confirmar com o usuário antes de implementar: o tempo conta em minutos corridos ou só em horário de atendimento (feriados são a Q-05, em aberto); atendido = chamado distinto em que a pessoa deu ao menos uma resposta pública no período (dia, semana e mês em horário de Brasília); CSAT = porcentagem de avaliações com nota de 7 a 10 e NPS = porcentagem de notas 9 e 10 menos porcentagem de notas 0 a 6 (definições propostas); metas editáveis em Configurações; a Base de conhecimento depende da Q-08 (entra na primeira versão?), então por ora é só desenho. O cronômetro do navegador conta a partir do instante gravado no servidor (novoNaFilaDesde) e congela em primeiraRespostaEm.
- **Motivo:** Pedido do usuário em 02/12/2026 na conversa de layout: Início com painéis de avisos, links úteis e base de conhecimento, métricas próprias (atendidos por dia, semana e mês e avaliados) no modelo do relatório de exemplo sem SLA, e a única indicação de SLA no chamado novo da fila N1, com 7 minutos, cronômetro que para na resposta e indicador No prazo ou Fora do prazo.

### D-079 – Tickets por agente: visoes, filas pelas equipes e status so com agente
- **Data:** 02/12/2026 · **Situação:** Vigente
- **Decisão:** Visoes de fabrica na lista: Novos (sem agente, fila atual), Cliente aguardando resposta (antes Aguardando agente), Concluidos, Finalizados e Todos (todos os tickets do agente). Atribuidos a mim, Urgentes e Nao assumidos desativadas; Agendamentos so no menu lateral. Cada agente ve nas visoes so os proprios tickets, mas qualquer agente abre e edita qualquer ticket pelo numero (assumir, responder, alterar). Filas visiveis = equipes de que a pessoa e membro (o 'cargo' N1, N2, CS...); Administradores (perfil de sistema) veem todas; a configuracao de filas do perfil deixa de valer para isso. Ticket sem agente e sempre Novo: o status so muda com agente (o servidor recusa), quem responde ticket sem agente o assume, e encaminhar so para a fila (sem agente) volta o status a Novo. Menu lateral com o total do Todos em Tickets e o total em Agendamentos. Migracao de dados 20261202140000_visoes_por_agente.
- **Motivo:** Pedido do usuario: nao ver tickets de outros nas listas, filas pelo cargo, status so depois de assumir.

### D-078 – Cargo no menu da pessoa (Cliente e Cliente admin), telas Login, Início e Cliente, sem Portal do cliente na barra e logo maior
- **Data:** 02/12/2026 · **Situação:** Vigente
- **Decisão:** 1) O item Portal do cliente sai da barra lateral. A visão de cliente (D-048) passa a ser escolhida no menu da pessoa (D-076), onde o seletor Fila atual vira Cargo: as equipes (Todas as filas, Suporte – N1, Suporte – N2, Customer Success, Financeiro) continuam como cargos de agente e entram duas opções, Cliente e Cliente admin, em um grupo Ver como cliente. Escolher uma delas mostra o portal do cliente naquele papel; escolher uma equipe volta ao atendimento. Cliente é o solicitante (vê os próprios chamados, abre, responde e aprova ou recusa a solução); Cliente admin é o Cliente Gestor (vê os chamados de toda a empresa, com a coluna Solicitante, e responde; aprovar ou recusar a solução continua sendo de quem abriu, D-060). Escolher Cliente ou Cliente admin só muda o que aparece na tela: as permissões seguem as de agente, nada é gravado em nome de cliente além do que o portal já grava, e só quem tem portal.usar_como_cliente vê as duas opções. 2) O portal do cliente segue o padrão do atendimento (barra lateral, faixa superior, tema claro e escuro, menu da pessoa) mas sem Configurações e bem mais simples: Início e a lista de chamados (Meus chamados ou Chamados da empresa) com filtro Todos, Abertos e Concluídos, botão Abrir chamado, aviso de chamado resolvido, situações no vocabulário do portal e menu com Meus dados, tema e Sair. 3) Três telas novas no Design, claro e escuro: Login (painel da marca com a logo grande e formulário: Entrar com Google, e-mail e senha, Esqueci a senha, mensagens de erro), Início do agente (como o código já tem, com o seletor de Cargo aberto no menu da pessoa) e Cliente (com os cargos Cliente e Cliente admin). 4) A logo do Conciliador na barra lateral passa de 30 para 48 px de altura (44 px o símbolo com a barra recolhida) e vira grande no Login. 5) Aplicado já no código, por ser só visual: item Portal do cliente fora de BarraLateral.tsx e logo maior em LogoBarra.tsx. Fica para a conversa de código: o seletor Cargo no menu da pessoa (substituir o SeletorFilaLista do menu, guardar o cargo escolhido no servidor e conferir portal.usar_como_cliente), a casca nova do portal (barra lateral e faixa superior) e o Login no formato novo. Enquanto o seletor não existe, o administrador só chega ao portal pelo endereço /portal. Ajusta a D-048 (acesso) e a D-076 (fila atual vira Cargo).
- **Motivo:** Pedido do usuário em 02/12/2026 na conversa de layout: tirar o portal da barra, aumentar a logo, trocar fila atual por cargo com Cliente e Cliente admin e criar as telas Login, Início e Cliente, com a decisão de levar isso ao código.

### D-077 – Meus dados: troca de nome, e-mail e senha; nome e foto do Google
- **Data:** 02/12/2026 · **Situação:** Vigente
- **Decisão:** A propria pessoa (agente na aba Perfil, cliente em /portal/meus-dados, link no nome do cabecalho) troca o nome; e-mail e senha so com a senha atual (quem so entra com o Google nao troca nenhum dos dois). Trocar o e-mail mantem a senha, tira o vinculo com o Google, derruba as outras sessoes, avisa o e-mail antigo e registra EMAIL_LOGIN_ALTERADO; agente so com e-mail do dominio (D-035). Trocar a senha derruba as outras sessoes e registra SENHA_ALTERADA (novo valor do enum). Rota /change-password do Better Auth desligada. Pessoa criada pelo Google recebe o nome em iniciais maiusculas (particulas de/da/dos/e em minuscula); nome vazio recebe o do Google no login; nome preenchido nao muda. Agente sem foto enviada recebe a foto do Google no login (baixada em 256 px de *.googleusercontent.com e guardada em foto_pessoa com origem GOOGLE); foto enviada nunca e sobrescrita e, se a pessoa remover a foto, a do Google nao volta (pessoa.fotoGoogleRecusada). Migracao 20261202120000_meus_dados.
- **Motivo:** Pedido do usuario; respostas: iniciais maiusculas so se vazio, foto do Google so sem foto propria, troca direta com senha, agentes e clientes.

### D-076 – Menu suspenso da pessoa no canto superior direito
- **Data:** 02/12/2026 · **Situação:** Vigente (o seletor Fila atual do menu vira Cargo, com Cliente e Cliente admin, pela D-078)
- **Decisão:** Clicar na foto/nome no canto superior direito abre um menu com nome, perfil de acesso e e-mail, o seletor de fila atual, Meu perfil (aba Perfil), alternar tema e Sair: o que ficava no rodapé da barra lateral antes da D-069. A fila continua também no cabeçalho da lista de tickets; o servidor confere a escolha (acaoEscolherFila).
- **Motivo:** Pedido do usuário: integrar ao perfil único do topo as funções que o perfil tinha na barra lateral.

### D-075 – Sem departamentos: o fluxo é empresa, pessoa, chamado
- **Data:** 02/12/2026 · **Situação:** Vigente
- **Decisão:** Departamento não existe no sistema. Saíram: o cartão Departamentos da tela da empresa, as ações e serviços criarDepartamento e excluirDepartamento, as três permissões departamentos.ver, cadastrar e excluir (do catálogo, dos perfis de fábrica e, pela migração, dos perfis já gravados), os departamentos da semente e da exclusão de dados fictícios, a exibição empresa › departamento na tela da pessoa e na busca de vínculo. Vínculo de pessoa e abertura de chamado só aceitam empresa (tipo EMPRESA). Sem apagar dados: o valor DEPARTAMENTO do tipo e a coluna organizacaoPaiId ficam no banco como legado, sem uso (precedente da D-067 com chamado_observador); a migração 20261202100000_sem_departamentos exclui logicamente qualquer departamento ainda ativo, faz o banco recusar departamento ativo (CHECK organizacao_sem_departamento_ativo) e apaga as linhas de permissão departamentos.%. No banco local havia só 2 departamentos fictícios, já excluídos. Resolve a dúvida B6 da D-074: não há tickets de departamento a mostrar na ficha da empresa. Importação do Movidesk: quando houver migração de pessoas com tipo Departamento, ela precisa mapear cada uma para a empresa ou ignorar.
- **Motivo:** Pedido do usuário em 02/12/2026: não deve existir departamento; o fluxo é empresa, pessoa, chamado. Mantém a cadeia simples (a pessoa pertence à empresa, o chamado é da pessoa) e tira cadastro e permissões que não serviam a nada.

### D-074 – Auditoria das fases 4 e 5: correções de acesso, foto e sino
- **Data:** 01/12/2026 · **Situação:** Vigente
- **Decisão:** Revisão do auditor (sem achado crítico nem alto) levou a: 1) abrir ticket com solicitantes adicionais exige também chamados.ver_todos (como adicionarSolicitante); a tela esconde a lista para quem não tem; 2) a foto de perfil só é entregue por endereço para agente ativo (não excluído, não bloqueado, não recusado), é apagada ao excluir a pessoa, recusa imagem que declare mais de 1024 px de lado (PNG, JPEG e WebP, só pelo cabeçalho, sem dependência nova) e a rota leva Content-Security-Policy default-src none com sandbox; 3) o sino mostra até 20 atrasados e até 20 próximos (muitos atrasados não escondem hoje e amanhã) e vai até 23:59:59 de amanhã; 4) o teste de proteção das rotas ignora comentários também em páginas e rotas; 5) a lista de pessoas da empresa diz N tickets nesta empresa; 6) teste compara a visão de fábrica Agendamentos do banco com a definição do código. Plano de reversão da migração 20261201170000 (não editada, para não mudar o checksum): DROP INDEX do índice responsavelId e agendadoPara; ALTER TABLE chamado DROP COLUMN agendadoPara; DELETE FROM visao_chamados WHERE chaveFabrica = 'agendamentos'. Fica para decisão do usuário: se qualquer agente pode agendar ticket de outro (I1). O B6 (tickets de departamentos na ficha da empresa) foi resolvido pela D-075: não existe departamento.
- **Motivo:** Pedido do usuário de seguir a ordem: auditor na fase 4 e depois as lacunas. O achado médio (M1) veio de mudança desta sessão e foi corrigido antes de commitar; os demais endurecem acesso a dado pessoal (foto) e evitam avisos perdidos.

### D-073 – Fase 5: aba Tickets nas telas da pessoa e da empresa, fim dos outros tickets no ticket
- **Data:** 01/12/2026 · **Situação:** Vigente
- **Decisão:** As telas da pessoa (Configurações, Pessoas) e da empresa (Configurações, Empresas) ganham as abas Cadastro (o que já havia, continua a padrão) e Tickets (?aba=tickets), com filtro Todos, Abertos e Concluídos (?filtro=, cada um com a contagem), tabela com Nº, Assunto, Solicitante (empresa) ou Empresa (pessoa), Status, Agente e Atualizado, o mais recentemente atualizado primeiro, 25 por página. Pessoa: tickets em que ela é solicitante, principal ou adicional (D-058, D-067); empresa: tickets da empresa. Concluídos = resolvido, fechado e cancelado. Só para quem tem chamados.ver_todos, a mesma regra da lista e da tela do ticket (D-038): sem a permissão a aba não aparece e o serviço recusa (src/modulos/chamados/ficha.ts). A lista Outros tickets abertos da empresa saiu da tela do ticket e outrosChamadosDaEmpresa foi removida. Ajusta a D-061.
- **Motivo:** Cumpre a D-061 (pedido do usuário em 30/11/2026). As duas colunas do desenho viraram abas porque as telas de pessoa e empresa já carregam os formulários de cadastro, que ficariam espremidos ao lado de uma tabela larga; cada aba é um link, então filtro e página sobrevivem a recarregar. Se preferir as duas colunas do desenho, é uma mudança só de layout.

### D-072 – Teste de telas versionado em testes/telas
- **Data:** 01/12/2026 · **Situação:** Vigente (a parte de tema escuro foi substituída pela D-083)
- **Decisão:** O fotografador de telas sai do scratchpad e vira ferramenta do projeto: npm run telas (em aplicacao/) roda testes/telas/fotografar.mjs com o roteiro testes/telas/telas.json, nos dois temas, no Chrome headless (só chrome.exe, PID exato, taskkill por PID). Em cada tela confere: tema aplicado, nenhum roxo no escuro, sem erro do Next, 5xx, exceção ou console.error, sem rolagem horizontal e seletores que devem ou não aparecer (barra lateral visível no Início e ausente no ticket; Início depois do ticket pela navegação do app). Texto abaixo do contraste WCAG é aviso (falha com --estrito). Login só com conta fictícia .exemplo, reativada durante a execução e devolvida ao valor original no finally e no Ctrl+C. Fotos e relatório vão para a pasta temporária do sistema, fora do repositório (dados reais do banco local não entram no projeto).
- **Motivo:** As capturas eram scripts soltos no scratchpad, com caminhos fixos, feitas à mão e sem conferência automática; um defeito (Início sem barra lateral depois de abrir o ticket) só apareceu para o usuário. Agora a conferência é repetível e travou três textos reais abaixo do contraste (selo vermelho com texto branco, contagem da pílula ativa e selo visão de cliente), já corrigidos.

### D-071 – Tema escuro em grafite neutro, sem roxo
- **Data:** 01/12/2026 · **Situação:** Substituída por D-083
- **Decisão:** O tema escuro deixa de usar tons de roxo: superfícies em cinza azulado neutro (barra #101317, fundo #14171C, cartão #1C2027, menu #252A33), texto #E6E9EE (sem branco puro), botão primário azul calmo #3F6FC0 (hover #3566B5), link #8AB4F8, seleção #26344A, selo Novo em ciano, texto sobre o verde de destaque #062A1D. O tema claro, o índigo e o verde da marca ficam como estão. Valores em globals.css e na tabela de 04_identidade_visual.md; src/app/identidade-visual.test.ts confere o contraste dos pares nos dois temas, a ausência de roxo no escuro e se a tabela da documentação bate com o CSS. O canvas de Design foi reformulado com a mesma paleta e com a casca do app como está no código.
- **Motivo:** O roxo do tema escuro cansava a vista no uso prolongado (pedido do usuário em 01/12/2026). Grafite neutro com texto levemente abaixo do branco reduz o brilho; o contraste continua acima de 4,5:1 (texto) e 3:1 (bordas e botões).

### D-070 – Fase 4: retorno agendado ao cliente, sino e fila Agendamentos
- **Data:** 01/12/2026 · **Situação:** Vigente
- **Decisão:** 1) Campo chamado.agendadoPara (instante; a tela recebe e mostra em horario de Brasilia). So agente com chamados.editar e chamados.ver_todos agenda; so em ticket aberto e com agente responsavel; nao aceita passado nem mais de um ano a frente; cada mudanca gera evento (AGENDAMENTO_DEFINIDO, AGENDAMENTO_REMOVIDO) so no historico do agente. 2) O agendamento NAO some ao responder o cliente (decisao do usuario em 01/12/2026): so quando o agente retira, ou o ticket e resolvido, fechado ou cancelado, ou fica sem agente (encaminhado so para a fila); encaminhar para outra pessoa mantem. 3) Aviso: so para o agente responsavel, no sino da faixa de abas, com ponto vermelho quando o retorno chegou na hora (ate 15 min depois) ou esta atrasado; mostra atrasados e ate o fim de amanha; calculado ao ler (sem tarefa em segundo plano): a tela refaz as contas a cada 30 s e consulta a rota /atendimento/agendamentos/avisos a cada minuto. E-mail e outros avisos vem com a Etapa 4. 4) Fila Agendamentos: visao de fabrica (migracao 20261201170000) com os MEUS tickets abertos agendados (agente = eu, nao segue o seletor de fila), do retorno mais proximo ao mais distante (urgentes continuam primeiro); item Agendamentos no menu com contador, pilula na lista e cartao no Inicio; coluna Agendamento na lista com ponto e texto por nivel (futuro, hoje, agora, atrasado, este pulsando). 5) O cliente nunca ve o agendamento (nem na tela, nem na conversa). 6) Correcao no menu: o marcador de pagina sem barra lateral so vale enquanto a pagina esta a vista (o Next guarda a pagina anterior escondida), senao o Inicio ficava sem barra depois de abrir um ticket; o icone de Inicio saiu do canto superior direito (Inicio esta na barra lateral).
- **Motivo:** Pedido do usuario (D-054 e fase 4 do layout) e respostas dele em 01/12/2026 sobre quando o agendamento acaba e o que a fila mostra.

### D-069 – Menu so de navegacao, perfil no canto superior direito e foto de perfil
- **Data:** 01/12/2026 · **Situação:** Vigente (a parte de tema escuro foi substituída pela D-083)
- **Decisão:** 1) A barra lateral so navega (Inicio, Tickets, Dashboard, Portal do cliente para quem pode, e Configuracoes) e aparece em todas as paginas do atendimento, menos na tela do ticket (substitui a regra da D-064 de so aparecer na lista e muda a D-068: as opcoes de configuracoes saem do menu e ficam so dentro da tela Configuracoes, o cartao Configuracoes do Inicio vira so um atalho). A tela do ticket fica sem barra, so com a faixa de abas. 2) A pessoa fica so no canto superior direito da faixa de abas (foto ou iniciais e primeiro nome); clicar abre a aba Perfil (/atendimento/perfil), que traz foto (trocar e remover), aparencia (automatico, claro ou escuro), dados do cadastro em leitura (nome, e-mail, cargo, telefone; mudam com quem administra as pessoas), perfil de acesso e equipes, e o Sair (que saiu do menu). 3) Foto de perfil: tabela foto_pessoa (uma por pessoa, bytea, ate 300 KB, JPEG, PNG ou WebP; o banco confere tipo e tamanho; o servidor confere o tipo pelos bytes e recusa SVG e GIF); o navegador corta em quadrado de 256 px antes de enviar; cada pessoa so mexe na propria foto (id da sessao); a imagem sai por rota autenticada so para agentes, com nosniff. So agentes tem foto por enquanto.
- **Motivo:** Pedido do usuario em 01/12/2026: perfil so no canto superior direito com aba Perfil e opcoes (ate mudar a foto), painel esquerdo presente tambem no inicio e opcoes de configuracoes so dentro da pagina de configuracoes.

### D-068 – Visual do app igual ao desenho de Design (lista, menu, abas, conversa)
- **Data:** 01/12/2026 · **Situação:** Vigente (a parte de tema escuro foi substituída pela D-083)
- **Decisão:** O app passa a seguir o desenho aprovado, que a fase 1 so tinha aplicado em tokens e regras: texto base de 14 px na area de atendimento; barra lateral indigo com grupos de titulo pequeno, icones e marca verde no item ativo; faixa de abas branca com aba ativa de linha superior e botao claro/escuro (AlternarTema, preferencia no navegador, automatico por padrao); lista de tickets com titulo e subtitulo (Visao e Fila atual), busca com icone, seletor de fila no cabecalho (sai do rodape do menu), botao verde Novo ticket, visoes em pilulas com contador (saem do menu), cartao com tabela de cabecalho em caixa alta, assunto com empresa e solicitante embaixo, status com ponto, agente com circulo de iniciais (tracejado se nao assumido) e linha urgente com faixa vermelha; conversa do ticket em baloes com iniciais (cliente a esquerda, equipe a direita em lilas, acao interna amarela, mudancas em pilula tracejada). Visoes de fabrica passam a ter as colunas Nº, Assunto, Status, Agente e a data da visao (migracao 20261201150000 so atualiza a visao que ainda esta com as colunas de fabrica antigas). Tokens novos: barra-texto, barra-suave, destaque-hover, nota-texto, bolha-agente e sombra de cartao. Ficam de fora, por ainda nao existirem como funcao: Agendamentos, sino de notificacoes, e os botoes Filtros, Colunas e Exportar CSV da barra de ferramentas (no lugar, Personalizar visao para quem gerencia visoes; exportar continua na barra de lote).
- **Motivo:** O usuario comparou o app com o desenho em 01/12/2026 e disse que nao estava parecido.

### D-067 – Fase 3: vários solicitantes por chamado e fim do observador no código
- **Data:** 01/12/2026 · **Situação:** Vigente
- **Decisão:** 1) Tabela nova chamado_solicitante guarda os solicitantes adicionais; o principal continua em chamado.solicitanteId (quem abriu, mostrado na lista e no cabecalho). 2) Regra unica de quem entra (solicitantes.ts): pessoa nao excluida e sem bloqueio, recusa, aprovacao pendente ou primeiro acesso; cliente so da empresa do chamado; agente so em chamado interno (mesma regra do solicitante principal, D-053). Maximo de 20 alem do principal. 3) Qualquer solicitante, principal ou adicional, ve o chamado no portal, responde e aprova ou recusa a solucao; vale a primeira decisao e o autor do evento e da avaliacao e quem decidiu. O gestor da empresa continua so vendo e respondendo. O papel observador deixou de existir no codigo (PapelDoCliente e SOLICITANTE ou GESTOR). 4) Tela do ticket: no bloco Solicitante, Outros solicitantes com adicionar (pessoas da empresa) e remover; so com chamados.editar, chamado nao encerrado e versao atual; gera evento SOLICITANTE_ADICIONADO ou SOLICITANTE_REMOVIDO no historico do agente (nao vai ao portal). Filtro e busca da lista por solicitante consideram principal e adicionais. 5) Migracao 20261201120000: observadores que sao clientes da empresa do chamado publico viram solicitantes adicionais; agentes e clientes de outra empresa nao sao convertidos (agente nao pode ser solicitante de chamado de cliente) e seus registros ficam em chamado_observador, tabela legada sem uso. No banco local havia 1 observador (agente): nada foi convertido. Quando o e-mail entrar (Etapa 4), todos os solicitantes recebem os avisos. 6) Revisao do auditor (01/12/2026): o acesso do solicitante adicional vale so enquanto ele tem vinculo com a empresa do chamado e acesso ativo (quem sai da empresa perde o acesso aos chamados dela em que era adicional; uma linha inserida fora da regra nao abre chamado de outra empresa); a migracao 20261201130000 tirou dos adicionais quem esta bloqueado, recusado, aguardando aprovacao ou no primeiro acesso; adicionar e remover exigem tambem chamados.ver_todos; a conferencia de id passou a ser estrita (REGEX_UUID); na tela, a lista de candidatos mostra nome e e-mail e a avaliacao mostra quem a deu. Quem era observador e foi convertido passa a poder aprovar e recusar (consequencia de qualquer solicitante aprovar, confirmada em 30/11/2026). O solicitante principal segue sem a revalidacao do vinculo (como antes). Reversao: DROP TABLE chamado_solicitante; chamado_observador continua intacta.
- **Motivo:** Pedido do usuario em 30/11/2026 (varios solicitantes, qualquer um aprova) e fase 3 do layout; decisoes de elegibilidade e de migracao tomadas para nao dar acesso de cliente a agente e nao misturar empresas.

### D-066 – Override do effect para 3.22.5 (alerta do npm audit no CLI do Prisma)
- **Data:** 01/12/2026 · **Situação:** Vigente
- **Decisão:** O package.json da aplicacao ganha overrides com effect 3.22.5, a versao corrigida da falha de ReDoS (GHSA-7589-6fvf-x4pw) que o @prisma/config 7.10.1 traz fixada em 3.20.0. O Prisma continua na 7.10.1 (sem rebaixar para o 6 e sem ir para o 8). O override e so para o CLI do Prisma; a aplicacao nao usa o effect. Ao atualizar o Prisma 7, reconferir: se a nova versao do @prisma/config ja exigir effect corrigido, remover o override. O cross-spawn tambem subiu de 7.0.6 para 7.1.2 no package-lock.json (npm audit fix, 01/12/2026), sem mexer no package.json.
- **Motivo:** Pedido do usuario em 01/12/2026 para resolver o alerta do npm audit que bloqueava o fechamento das sessoes. Testado: npm audit sem vulnerabilidades, prisma generate, migrate status e validate funcionando, typecheck, lint, 111 unitarios, 327 de integracao e next build ok.

### D-065 – Fase 2: DB do cliente usa o campo da empresa; tags e observadores fora do servidor
- **Data:** 01/12/2026 · **Situação:** Vigente
- **Decisão:** 1) O DB: do ticket e o campo Banco de dados que a empresa ja tinha (organizacao.bancoDados, vindo do DB do Movidesk; DB 2 tambem existe): sem coluna nova e sem migracao. Na tela da empresa o rotulo passa a DB: banco de dados do cliente (so o nome, nunca a senha), com exemplo cont_alfa; o padrao cont_ mais o nome e so convencao, nao e validado (valores importados do Movidesk tem outros formatos). No ticket, bloco em destaque entre Solicitante e Atendimento com DB: e Nº: (so o numero), cada um com botao de copiar so com o icone; DB 2: aparece so quando preenchido; sem valor mostra nao informado. Os campos so saem na leitura do agente (obterChamadoParaAgente); o portal do cliente nunca os recebe. 2) Tags e observadores: o formulario de novo ticket nao tem mais tags; a abertura e a alteracao de dados do ticket ignoram tags e observadores vindos de formulario; a leitura do ticket para o agente nao carrega mais tags nem observadores; o portal do cliente deixa de receber e de mostrar tags (resolve a duvida sobre tags de uso interno visiveis ao cliente); o editor de visoes nao permite criar condicao nova por tag (as antigas continuam funcionando). Dados e API de servico mantidos (da para voltar, D-059). Observadores existentes ainda veem e acompanham o chamado no portal ate a fase 3 converte-los em solicitantes (D-060); quando o e-mail entrar (Etapa 4), observador nao recebe aviso.
- **Motivo:** Implementacao da fase 2 do layout (D-055, D-059, D-060, D-061). O campo de banco ja existia e e editavel; criar outro duplicaria dado real importado do Movidesk.

### D-064 – Cores aprovadas, origem em cada mensagem, esqueletos de macros e gatilhos
- **Data:** 30/11/2026 · **Situação:** Vigente (a regra da barra lateral só na lista de tickets foi substituída pela D-069; os valores do tema escuro foram substituídos pela D-071)
- **Decisão:** 1) Aprovados os cinco ajustes de contraste do canvas: token borda-forte para campos e botoes secundarios, anel de foco (indigo com halo verde no claro, verde no escuro), cores do agendamento no lugar do SLA, fundo suave na linha urgente com texto de erro proprio no escuro, e selos de status com mais contraste; entram em 04_identidade_visual.md e globals.css. 2) A origem (Sistema ou E-mail) aparece em cada mensagem da conversa, porque o cliente pode responder pelo sistema ou por e-mail; substitui a origem so no topo da D-055. 3) Macros, gatilhos e automacoes: por enquanto so as opcoes esqueleto (itens de menu e telas vazias); a funcionalidade sera decidida e implementada depois (reduz o escopo da D-056 por ora). 4) Abrir Configuracoes continua mostrando a pagina anterior na primeira aba, como na D-051.
- **Motivo:** Respostas do usuario em 30/11/2026 ao iniciar a fase 1 da implementacao do layout.

### D-063 – Texto de botao nunca preto em fundo escuro
- **Data:** 30/11/2026 · **Situação:** Vigente
- **Decisão:** O texto de todo botao vem do par de tokens do fundo (primaria e primaria-texto, destaque e destaque-texto, erro e erro-texto), nos dois temas; nunca texto preto ou escuro sobre botao escuro. O reset global de botao no CSS usa :where(), com especificidade zero, para nao sobrescrever a cor da classe do botao. Corrigido nas telas do canvas, onde o reset anterior deixava o texto escuro em botoes como o balao Responder.
- **Motivo:** Pedido do usuario em 30/11/2026, apos ver o balao Responder com texto preto sobre indigo.

### D-062 – Ticket: caixa de resposta em balao que expande
- **Data:** 30/11/2026 · **Situação:** Vigente
- **Decisão:** A caixa de resposta fica recolhida em um pequeno balao no canto inferior direito da conversa (Responder, ou Continuar resposta quando ha rascunho), para dar mais area de leitura. Ao clicar, abre a caixa completa (acao publica ou interna, macros, formatacao, anexos), que cresce conforme o tamanho do texto e as imagens anexadas (com pre-visualizacao) e rola por dentro quando passa do limite. Tem botao para minimizar e se recolhe depois de enviar. Abre somente ao clicar no balao, nunca sozinha quando chega uma resposta (confirmado em 30/11/2026). O nome da empresa aparece so na linha azul do topo, nao se repete no bloco Solicitante, e nessa linha o nome da empresa e o da pessoa levam as telas de Empresa e de Pessoa. Substitui a caixa fixa no rodape da D-051.
- **Motivo:** Pedido do usuario em 30/11/2026: mais espaco de tela para ler as conversas; caixa expande ao escrever e conforme texto e imagens.

### D-061 – Outros tickets so nas configuracoes da pessoa e da empresa
- **Data:** 30/11/2026 · **Situação:** Vigente
- **Decisão:** A lista de outros tickets sai da tela do ticket. Os tickets de uma pessoa aparecem apenas na tela da pessoa (Configuracoes, Pessoas) e os da empresa apenas na tela da empresa (Configuracoes, Empresas), cada uma com filtro Todos, Abertos e Concluidos. No ticket, o nome da pessoa e o da empresa levam a essas telas. A tela da empresa passa a ter o campo editavel DB: (banco de dados do cliente, padrao cont_ mais o nome, exemplo cont_alfa), que e o valor mostrado no ticket. Ajusta a D-058.
- **Motivo:** Pedido do usuario em 30/11/2026: outros tickets apenas dentro das configuracoes do usuario e da empresa.

### D-060 – Sem papel de observador: outro usuario adicionado como solicitante ve e acompanha
- **Data:** 30/11/2026 · **Situação:** Vigente
- **Decisão:** O observador deixa de existir como papel ou classificacao. Para outra pessoa ver e acompanhar o chamado basta adiciona-la como solicitante (varios solicitantes, D-058). Substitui o papel de observador das D-043, D-047 e D-053 e a parte de observadores da D-059. Vinculos de observador ja existentes: converter em solicitantes adicionais na implementacao (feito na D-067: so os clientes da empresa do chamado). Com varios solicitantes, qualquer um deles pode aprovar ou recusar a solucao (confirmado em 30/11/2026), o que ajusta a D-047, que reservava isso ao solicitante unico.
- **Motivo:** Pedido do usuario em 30/11/2026: nao precisa de classificacao de observador, adicionar outro usuario ja e suficiente.

### D-059 – Tags e observadores: esconder, manter os dados; observadores sem avisos
- **Data:** 30/11/2026 · **Situação:** Vigente (parte de observadores substituída por D-060)
- **Decisão:** Tags: ficam sem tela, com os dados mantidos no banco e no codigo (da para voltar). Observadores: ficam sem tela e deixam de receber avisos do ticket, com os dados mantidos. O papel de observador foi extinto depois pela D-060: quem precisa ver o chamado entra como solicitante.
- **Motivo:** Escolha do usuario em 30/11/2026, depois de tirar tags e observadores da tela do ticket (D-058).

### D-058 – Ticket: varios solicitantes, urgencia em Atendimento, sem tags e observadores
- **Data:** 30/11/2026 · **Situação:** Vigente
- **Decisão:** Na tela do ticket: o bloco Solicitante aceita mais de um solicitante (escolhidos entre as pessoas da empresa, com remover); o bloco Dados do ticket deixa de existir; a urgencia passa para o bloco Atendimento; tags e observadores saem da tela (tambem das macros); Os outros tickets saem da tela do ticket (pela D-061 ficam so nas configuracoes da pessoa e da empresa). Adicionar ou remover solicitante gera evento no historico.
- **Motivo:** Pedido do usuario em 30/11/2026. O destino dos dados de tags e observadores ja existentes no sistema foi decidido na D-059.

### D-057 – Ticket: Atendimento com fila, agente e servico editaveis
- **Data:** 30/11/2026 · **Situação:** Vigente
- **Decisão:** Na tela do ticket sai o bloco Status e encaminhamento. O bloco Atendimento passa a ter tres campos editaveis: Fila (escolhe entre as filas), Agente (lista so com os agentes da fila escolhida, com opcao Sem agente, e botao Atribuir para mim) e Servico (lista agrupada por area). Ao trocar a fila o ticket fica sem agente. O botao Atribuir para mim segue a regra de assumir ja existente (qualquer agente com chamados.editar; nao exige fazer parte da fila). O status passa a mudar so pela caixa de resposta (Ao enviar) e pelas macros. Encaminhar, atribuir e remover agente geram evento no historico.
- **Motivo:** Pedido do usuario em 30/11/2026: editar fila, agente e servico no proprio bloco Atendimento, sem bloco separado de encaminhamento.

### D-056 – Macros, gatilhos e automacoes em Configuracoes
- **Data:** 30/11/2026 · **Situação:** Vigente (a parte da barra lateral foi substituída pela D-069)
- **Decisão:** Configuracoes ganha tela propria com as opcoes do sistema (Atendimento, Cadastros e acesso, Comunicacao). Macros tem tela propria (lista, editor, variaveis e previa) e sao aplicadas pelo botao Macros da caixa de resposta do ticket, podendo mudar status, agendar retorno e adicionar tags. Gatilhos (na hora do evento) e automacoes (por tempo) ficam numa tela com regras no formato Quando, Se, Entao. Barra lateral so na aba Tickets; tela do ticket e de configuracoes sem ela.
- **Motivo:** Pedidos do usuario em 30/11/2026. Desenho no artefato de Design. Implementado so o esqueleto (menu e telas Em breve, D-064); a funcionalidade vem depois.

### D-055 – Ticket: banco de dados do cliente em destaque e origem discreta
- **Data:** 30/11/2026 · **Situação:** Vigente (parte da origem substituída por D-064: a origem aparece em cada mensagem, não só no topo)
- **Decisão:** Na tela do ticket, entre Solicitante e Atendimento, um bloco em destaque mostra o campo DB: com o nome do banco do cliente no padrao cont_ mais o nome da empresa (exemplo: cont_alfa) e, embaixo, o numero do chamado (so o numero, sem #), cada um com botao de copiar so com o icone; so o nome, nunca senha ou credencial, e so para agentes (campos extras como servidor e versao foram descartados pelo usuario em 30/11/2026). O campo Origem sai dos dados do ticket: a origem (Sistema ou E-mail) aparece discretamente em cada mensagem da conversa (D-064).
- **Motivo:** Pedido do usuario em 30/11/2026: informacao muito importante para quem atende; a origem so precisa aparecer de forma discreta.

### D-054 – Sem SLA nem prazo: agendamento de retorno com fila Agendamentos
- **Data:** 30/11/2026 · **Situação:** Vigente (exceção da D-080: a primeira resposta de chamado novo na fila Suporte – N1 tem meta de 7 minutos, com cronômetro; nenhum outro prazo)
- **Decisão:** O sistema nao tem SLA nem prazo (substitui a D-008): saem a coluna e o campo de prazo, as cores de SLA e o motor de horas uteis da Etapa 4. Entra o agendamento de retorno: campo de data e hora no ticket, so o agente responsavel (confirmado pelo usuario em 30/11/2026) recebe uma notificacao na hora e o ticket aparece na fila Agendamentos (visao e item de menu), com atrasados em destaque.
- **Motivo:** Pedido do usuario em 30/11/2026: a equipe nao trabalha com prazo, precisa agendar quando voltar a falar com o cliente e ser avisada.

### D-053 – Revisão da Etapa 3: agente no portal só como solicitante; armazenamento do navegador por pessoa
- **Data:** 24/11/2026 · **Situação:** Vigente
- **Decisão:** Agente com portal.usar_como_cliente só tem papel SOLICITANTE no portal: ser observador de chamado de cliente (permitido no atendimento) não o faz ver nem responder pelo caminho do cliente (papelDoCliente e filtroVisivel em cliente.ts). O que o atendimento guarda no navegador (rascunhos de ação pública e interna, abas com assuntos, barra, filtros; chaves atendimento-* e menu-atendimento-*) é apagado ao clicar em Sair (BotaoSair) e quando outra pessoa entra no mesmo navegador (DonoDoArmazenamento, chave atendimento-dono). Texto só com caracteres invisíveis conta como vazio (normalizarTexto). Mensagens do portal usam 'chamado'.
- **Motivo:** Achados M1, M2 e B1 do auditor e defeito 1 do testador em 24/11/2026: D-048 diz solicitante comum; computador compartilhado não pode expor rascunho de nota interna de outro agente.

### D-052 – Texto formatado nas mensagens: Tiptap no navegador, HTML limpo no servidor
- **Data:** 24/11/2026 · **Situação:** Vigente (lista de marcações ampliada pela D-124: imagem da conversa com largura)
- **Decisão:** Respostas públicas e ações internas do agente usam editor Tiptap 3.32.3 (@tiptap/react, @tiptap/pm, @tiptap/starter-kit; MIT; só no navegador) com negrito, itálico, sublinhado, listas, citação, link e limpar formatação. O HTML vai ao servidor e é limpo com sanitize-html 2.18.1 contra lista fechada (p, br, strong, em, u, s, ul, ol, li, blockquote, a, code, pre; links só http/https/mailto, sempre target _blank e rel noopener noreferrer nofollow) antes de gravar e de novo ao exibir (componente de servidor ConteudoMensagem). Nova coluna interacao.html (opcional); interacao.texto continua sempre preenchido com a versão em texto puro (buscas, e-mail, telas antigas). Mensagem só com marcação ou script conta como vazia. Editar nota interna é em texto puro e apaga a versão formatada (a anterior fica no histórico). Portal do cliente continua com caixa de texto simples e exibe a versão formatada das respostas. Botão de anexo aparece desabilitado até a Etapa 4. Regras em src/modulos/chamados/texto-rico.ts.
- **Motivo:** Pedido do usuário em 24/11/2026 (ferramentas de texto padrão na caixa de resposta) e aprovação da instalação do Tiptap; sanitize-html porque limpar HTML com expressões próprias é frágil e o pacote roda no Node sem DOM.

### D-051 – Interface do atendimento no estilo Movidesk
- **Data:** 24/11/2026 · **Situação:** Vigente (parte da caixa de resposta substituída por D-062)
- **Decisão:** Abas de tickets no topo; página inicial com Tickets, Configurações, Dashboard, Avisos e Links úteis; lista e tela do ticket em largura total; coluna Agente na lista; barra lateral recolhível; caixa de resposta fixa no rodapé com editor de texto e anexos (anexos na Etapa 4). Plano em fases A a F em modulos/04_reformulacao_da_interface.md.
- **Impacto:** /atendimento deixa de redirecionar ao Dashboard e vira a página inicial (substitui esse ponto da D-037). Abas, barra recolhida, filtro "Visualizar" da conversa e rascunhos ficam só no navegador (localStorage, conveniência). Coluna "Responsável" passa a se chamar "Agente" ("Não assumido" quando vazia). Avisos e links úteis: tabelas aviso e link_util, permissão avisos.gerenciar (fábrica: Administradores), tela Configurações › Avisos e links úteis; só links http/https. Ícones próprios em SVG (sem biblioteca).
- **Motivo:** Pedido do usuário em 24/11/2026, mantendo a disposição que a equipe já usa no Movidesk.

### D-050 – Urgência com dois níveis: Normal e Urgente
- **Data:** 24/11/2026 · **Situação:** Vigente
- **Decisão:** UrgenciaChamado passa a ter só NORMAL e URGENTE (nessa ordem no banco: URGENTE vem antes). **Qualquer agente com chamados.editar** marca e desmarca urgente (resposta do usuário em 24/11/2026: "todos os agentes"; sem permissão nova); o cliente não escolhe urgência (portal sempre abre Normal e não mostra urgência). Migração: URGENTE e **ALTA → URGENTE**; MEDIA e BAIXA → NORMAL; visões salvas perdem a coluna "urgencia" e filtros por urgência passam aos valores novos. Urgente aparece em vermelho na lista (faixa à esquerda, número em vermelho, texto para leitor de tela), sem coluna de urgência, e **sempre no topo** de qualquer visão e ordenação. Visões de fábrica novas: Urgentes e Não assumidos. Eventos antigos com Alta/Média/Baixa continuam legíveis (ROTULO_URGENCIA_HISTORICO).
- **Impacto:** migração 20261124200000_urgencia_normal_urgente; regras.ts (URGENCIAS), consulta.ts (ordenação), definicoes.ts (catálogo de colunas, visões de fábrica), Selos.tsx, TabelaTickets.tsx, portal sem urgência. Especificação: modulos/04_reformulacao_da_interface.md, seção 2.
- **Motivo:** Pedido do usuário em 24/11/2026: simplificar a triagem e deixar a prioridade visível.

### D-049 – Avaliação do atendimento ao aprovar a solução
- **Data:** 24/11/2026 · **Situação:** Vigente
- **Decisão:** Ao aprovar a solução no portal, o solicitante dá nota obrigatória de 0 a 10 ao atendimento do Conciliador; comentário de fechamento opcional, obrigatório para notas de 0 a 6. Gravado no chamado (avaliacaoNota, avaliacaoComentario, avaliadoEm; restrição 0-10 no banco) e no evento de fechamento. A equipe vê no painel do chamado; alimenta relatórios/Dashboard. Não resolvido segue sem nota.
- **Motivo:** Pedido do usuário em 24/11/2026; escala 0-10 no estilo NPS (0-6 = detrator) para medir satisfação.

### D-048 – Visão de cliente para agente: portal.usar_como_cliente
- **Data:** 24/11/2026 · **Situação:** Vigente (o acesso pelo item de menu Portal do cliente foi substituído pela D-078: agora é o cargo Cliente ou Cliente admin no menu da pessoa)
- **Decisão:** Nova permissão portal.usar_como_cliente (grupo Atendimento; fábrica: só Administradores, via TODAS_PERMISSOES). Quem a tem vê o item 'Portal do cliente' no menu do atendimento e usa o portal como solicitante comum, nunca gestor, com a(s) empresa(s) do seu vínculo (empresa dos agentes, D-042). Regra única em pessoaDoPortal (cliente.ts) e exigirPortal (sessao.ts). Chamado aberto assim é normal: origem Portal, público, entra em Suporte - N1. Na conversa do portal, mensagem do agente que é o solicitante aparece do lado do cliente. Chamados de teste: npm run banco:teste-portal (tag teste-portal, assunto [Teste]). Exceção à regra da Etapa 2 'agente só é solicitante de chamado interno', que continua valendo para a abertura pelo atendimento.
- **Motivo:** Pedido do usuário em 24/11/2026: conferir o portal com o próprio login e abrir chamados fictícios como Conciliador, sem criar clientes fictícios nem ativar clientes reais (D-046).

### D-047 – Escopo e regras do portal do cliente (Etapa 3)
- **Data:** 23/11/2026 · **Situação:** Vigente
- **Decisão:** Etapa 3 sem anexos nem e-mail (ficam na Etapa 4). Em Resolvido o solicitante aprova (vira Fechado) ou diz Não resolvido com comentário obrigatório (vira Em atendimento). Cliente não cancela chamado. Cliente Gestor (escopo ORGANIZACAO + vínculo gestor) vê e responde os chamados da empresa; aprovar e recusar a solução é só do solicitante; observador vê e responde. Uma única regra de posse no servidor para toda leitura e ação do portal; abertura pelo portal ignora tags, observadores, equipe, responsável e interno vindos do cliente. Especificação: documentacao/modulos/03_portal_do_cliente.md.
- **Motivo:** Respostas do usuário em 23/11/2026; mantém a etapa pequena e o isolamento entre empresas verificável.

### D-046 – Empresas e clientes reais do Movidesk no banco local e exclusão dos fictícios
- **Data:** 19/11/2026 · **Situação:** Vigente
- **Decisão:** Pedido do usuário, nas mesmas regras da D-045 (planilha fora do projeto, simulação por padrão, saída sem dados pessoais, idempotente, quem já existe nunca é alterado). npm run migracao:empresas importa as N primeiras empresas de cliente da planilha (padrão 10; --limite N) e os clientes ligados a elas pela coluna Organizações (nome fantasia exato; nome repetido em outra empresa fica de fora). As colunas CustomField recebem os rótulos que vêm depois delas no cabeçalho, na mesma ordem (DB, Layout EXP_1, CNPJ/CPF da empresa contábil, CS responsável, DB_2, Extrato Automático, Layout EXP_2, Pacote + conhecimento, Vendedor responsável); Layout EXP_2 não tem coluna e fica de fora. CNPJ/CPF inválido fica vazio; empresa inativa vira INATIVO; CS responsável é o agente de mesmo nome completo ou, se único, de mesmo primeiro nome. Cliente: ativo SEM_ACESSO, inativo BLOQUEADA; vínculo gestor quando o perfil tem escopo ORGANIZACAO; cliente com e-mail do domínio dos agentes ou que também é agente fica de fora. npm run banco:excluir-ficticios faz exclusão LÓGICA (como a tela) de pessoas com e-mail e empresas com domínio terminados em .exemplo e dos departamentos delas; nunca a empresa dos agentes; não deixa Administradores sem ativo; histórico PESSOA_BLOQUEADA com origem exclusao_dados_ficticios. Chamados fictícios ficam (sem exclusão lógica e interações imutáveis).
- **Motivo:** Trabalhar com empresas e clientes reais facilita conferir telas e regras; exclusão física é impossível sem desligar as proteções de imutabilidade (histórico de acesso e interações), e a especificação manda exclusão lógica.

### D-045 – Agentes reais do Movidesk no banco local por planilha
- **Data:** 19/11/2026 · **Situação:** Vigente
- **Decisão:** Exceção controlada à D-006, pedida pelo usuário: os agentes reais da planilha 'Exportação de Pessoas' do Movidesk entram no banco LOCAL de desenvolvimento por npm run migracao:agentes (simula por padrão; grava com --gravar). A planilha fica fora do projeto (pasta irmã dados-movidesk/), é lida só em execução, e a saída mostra apenas contagens e números de registro. Nenhum dado real entra em código, testes, semente ou documentação. Regras: só Tipo=Pessoa com perfil Agente; e-mail obrigatório e do domínio da empresa (D-035); perfis e equipes casados por nome com hífen trocado por travessão e o erro 'Supore - N2' corrigido; ativo entra SEM_ACESSO (o login Google ativa) e inativo BLOQUEADA; vínculo com a empresa dos agentes (D-042); histórico PESSOA_PERFIL_ALTERADO sem autor com origem importacao_movidesk; idempotente, quem já existe (mesmo e-mail, até excluído) nunca é alterado. Leitor de CSV próprio, sem dependência nova. Clientes e empresas ficam para um pedido seguinte.
- **Motivo:** Trabalhar com os nomes reais da equipe facilita conferir filas, equipes e atribuições; a planilha fora do repositório e a saída sem dados pessoais mantêm a regra de não versionar nem expor dados reais. O código serve de base para o importador da Etapa 6.

### D-044 – Empresa no lugar de Organização nas telas e subgrupo Pessoas no menu
- **Data:** 19/11/2026 · **Situação:** Vigente
- **Decisão:** (Departamentos deixaram de existir na D-075.) Todo texto visível diz Empresa/Empresas (inclusive departamentos, permissões e mensagens); código, banco e rotas continuam "organizacao". Em Configurações, o subgrupo Pessoas reúne Agentes, Clientes, Equipes e Perfis de acesso; o menu aceita um nível de subgrupo, que abre sozinho na página ativa e some se a pessoa não puder usar nenhum item.
- **Motivo:** Pedido do usuário em 19/11/2026: o termo usado na empresa é Empresa, e o menu de Configurações ficou longo.

### D-043 – Correções da revisão de segurança da Etapa 2
- **Data:** 19/11/2026 · **Situação:** Vigente
- **Decisão:** Leitura do cliente (cliente.ts) recebe quem pede e confere a posse: solicitante, observador ou gestor (perfil com escopo ORGANIZACAO e vínculo de gestor) da empresa do chamado; mesma resposta para não existe e não é seu. Observador cliente só se vinculado à empresa do chamado (agente livre). Campo interno já preenchido não passa a visível ao cliente. Primeiro acesso de cliente recusa o CNPJ da empresa dos agentes. Abertura recusa solicitante bloqueado, recusado ou pendente. Nota interna travada na edição. Lote e exportação exigem também chamados.ver_todos; lote valida a forma do pedido e não para em erro inesperado. Exportação CSV exige Sec-Fetch-Site same-origin ou Origin igual à URL configurada. Consulta de CNPJ: sem redirecionamento, até 100 KB, https em produção, 10 consultas por minuto por pessoa (em memória). Busca avisa quando passa de 2.000 resultados. Equipe nova só entra nos perfis que veem todas quando há pelo menos 2 outras filas ativas. Ficam pendentes: versão por ticket nas ações em lote e privilégios do banco sobre os gatilhos de interacao (Etapa 6).
- **Motivo:** Achados do auditor em 19/11/2026 (4 médios, 12 baixos; nenhum alto).

### D-042 – Consulta de CNPJ na BrasilAPI e empresa dos agentes
- **Data:** 19/11/2026 · **Situação:** Vigente
- **Decisão:** Cadastro de empresa ganha o botão Buscar dados do CNPJ na Receita: o servidor consulta a BrasilAPI (pública, gratuita, sem chave; URL trocável por CNPJ_API_URL) e preenche o formulário, que o agente confere e salva; falha ou CNPJ com letras = preencher à mão. Campos novos na organização: situação cadastral, data de abertura, natureza jurídica, porte, CNAE principal (ramo de atividade = descrição do CNAE) e cnpjConsultadoEm. Nova marcação empresaDosAgentes (no máximo uma, só EMPRESA, não pode ser excluída), definida por quem tem conta.configurar: vincula todos os agentes atuais; agentes cadastrados, aprovados ou o administrador inicial passam a ser vinculados automaticamente. A empresa Conciliador (CONCILIADOR CONTABIL LTDA) foi cadastrada no banco local pela consulta e marcada; em produção será cadastrada pela tela (ou virá da migração) e marcada pelo administrador.
- **Motivo:** Pedido do usuário em 19/11/2026: preencher a empresa a partir do CNPJ e ter o Conciliador como empresa oficial de todos os agentes. BrasilAPI: sem custo nem chave, dados públicos da Receita.

### D-041 – Regras do chamado: detalhes de implementação
- **Data:** 19/11/2026 · **Situação:** Vigente
- **Decisão:** Alterações do chamado travam a linha (SELECT ... FOR UPDATE) e conferem a versão quando a tela envia; nota interna não incrementa a versão. Resposta pública limpa aguardandoAgente se quem responde é o responsável ou se não há responsável. Responder (sem aguardar/resolver) leva a Em atendimento, inclusive reabrindo Resolvido. Mensagem de cliente que não participa ou em chamado interno responde não encontrado (não revela existência). Leitura para o cliente só por cliente.ts, com select fechado.
- **Motivo:** Passo 2 da Etapa 2 (19/11/2026): evitar perda de alteração simultânea e vazamento, e fechar casos que a especificação não detalhava.

### D-040 – Esquema da Etapa 2: escolhas de implementação
- **Data:** 19/11/2026 · **Situação:** Vigente
- **Decisão:** Chamado com numero autoincremento (sequência do PostgreSQL) separado do id UUID; servicoId anulável no banco com a obrigatoriedade no servidor; filas visíveis em perfil_fila e 'Todas as filas' como pessoa.filaAtualTodas; linha do tempo em interacao com gatilho (nada apagado, evento e mensagem pública imutáveis, nota interna só muda texto) e interacao_versao somente inclusão; autor da interação com chave RESTRICT (não SET NULL, que conflitaria com o gatilho); visões de fábrica definidas no código e criadas pela inicialização (chaveFabrica); dados de fábrica para instalações já existentes (N1 com chamados.ver_todos, exportar, visoes.gerenciar, perfil_fila) gravados na própria migração; validação do filtro feita à mão, sem biblioteca nova.
- **Motivo:** Passo 1 da Etapa 2 (19/11/2026): mantém o padrão da Etapa 1 (CHECK e gatilhos escritos à mão, sem dependências novas) e faz instalações antigas e novas chegarem ao mesmo estado.

### D-039 – Novos por chegada na fila, Aguardando agente por responsável e visão Todos
- **Data:** 19/11/2026 · **Situação:** Vigente
- **Decisão:** Novos = tickets que chegaram à fila (abertura ou encaminhamento, com ou sem responsável) e ainda não tiveram resposta pública de agente depois da chegada (campo novoNaFilaDesde); toda a equipe vê os mesmos novos, com o responsável na coluna. Aguardando agente = a última interação não é do responsável: marcado quando o cliente responde e quando o ticket ganha novo responsável (encaminhado pelo N1 ou assumido), limpo quando o responsável responde (campo aguardandoAgenteDesde). Nova visão de fábrica Todos: todos os tickets da fila atual em qualquer status; perfis que veem todas as filas têm a opção Todas as filas no seletor. Altera a definição de Novos de D-038 (que era 'sem responsável').
- **Motivo:** Explicação do usuário em 19/11/2026: ticket encaminhado a uma pessoa do N2 deve aparecer nos Novos de todo o N2 e na fila de responder da pessoa, mesmo que a última mensagem seja do N1.

### D-038 – Filas por perfil, Novos por fila e encaminhamento pelo N1
- **Data:** 19/11/2026 · **Situação:** Vigente (definição de Novos substituída por D-039)
- **Decisão:** Fila = equipe. Cada perfil de agente tem a lista de filas visíveis (perfil_fila), configurada na tela do perfil; Administradores veem todas. Fábrica: N1 → Suporte – N1; N2, Supervisor e Administradores → todas; CS → CS; Financeiro-ADM → Adm/Financeiro. A pessoa escolhe a fila atual no seletor embaixo do nome no menu lateral. A visão Novos = tickets da fila atual sem responsável e abertos; as demais visões de fábrica são só do próprio agente. A fila não restringe o acesso: qualquer agente abre qualquer ticket por busca ou link. Todo chamado entra em Suporte – N1; o N1 define o serviço e encaminha. Seletor de responsável agrupado por fila, cada agente sob cada equipe de que é membro: escolher só a fila manda para Novos dela (sem responsável); escolher a pessoa atribui (exige membro ativo da equipe). Atribuição automática fica para a Etapa 5; texto simples nesta etapa (editor rico depois).
- **Motivo:** Respostas do usuário em 19/11/2026 às questões da especificação da Etapa 2.

### D-037 – Lista de tickets configurada pelo administrador, sem Kanban; menu com Dashboard e grupos expansíveis
- **Data:** 19/11/2026 · **Situação:** Vigente (o ponto "sem página Início para o agente" foi substituído pela D-051)
- **Decisão:** A tela principal do atendente é a lista de tickets em visões. Visões (filtros, colunas e ordem das colunas, ordenação padrão, ordem no menu) são definidas só por quem tem a permissão nova visoes.gerenciar (fábrica: Administradores); agentes usam e podem ordenar/buscar só no momento. Não haverá Kanban. Menu do agente: Dashboard (página reservada, itens a definir), grupo Tickets expansível com as visões (Novos, Atribuídos a mim, Aguardando agente, Concluídos, Finalizados) e grupo Configurações expansível; sem página Início para o agente (/atendimento leva ao Dashboard). Início passa a ser a página de entrada do cliente no portal. 'Aguardando agente' = chamados em que a última mensagem pública é do cliente (campo aguardandoAgenteDesde). Nas telas o chamado se chama ticket; código, banco, e-mail e portal continuam com chamado.
- **Motivo:** Pedido do usuário em 19/11/2026: configurar colunas, ordem e filtros de forma central e padronizada para a equipe; Kanban não é usado. Substitui D-011 (visões pessoais ou compartilhadas e Kanban opcional).

### D-036 – Cliente com CNPJ já cadastrado entra na hora (mantém D-027)
- **Data:** 19/11/2026 · **Situação:** Vigente
- **Decisão:** No primeiro acesso, o cliente que informa CNPJ de empresa já cadastrada continua sendo vinculado na hora como cliente comum (vê só os próprios chamados), sem conferir o domínio do e-mail e sem aprovação. Fica como está em D-027.
- **Motivo:** Escolha do usuário em 19/11/2026: prioriza não travar o cliente; o risco é limitado porque o cliente comum só enxerga os chamados que ele mesmo abrir. Alternativas descartadas: exigir domínio da empresa ou aprovação sempre.

### D-035 – E-mail de agente só do domínio da empresa
- **Data:** 19/11/2026 · **Situação:** Vigente
- **Decisão:** Pessoa do tipo AGENTE só tem e-mail de login @conciliadorcontabil.com.br. Vale no cadastro (perfil de agente), na troca de e-mail de um agente e no envio de convite (agente antigo com e-mail de fora não recebe convite; outros dados dele continuam editáveis). A conferência roda depois das de permissão. Pelo Google a regra já valia (D-027/D-034: hd do Workspace).
- **Motivo:** Fecha a brecha em que um N2 cadastrava um Gmail como agente e o convidava com senha, entrando na área de atendimento sem passar pela fila de aprovação de agentes. Escolha do usuário em 19/11/2026 (alternativa descartada: exigir pessoas.aprovar_agente para criar agente).

### D-034 – Correções da revisão de segurança da Etapa 1
- **Data:** 18/11/2026 · **Situação:** Vigente
- **Decisão:** Pessoas em PRIMEIRO_ACESSO, AGUARDANDO_APROVACAO ou RECUSADA só passam pela fila de aprovações (não se troca perfil, bloqueia, desbloqueia ou vincula por fora; só excluir). Trocar o e-mail de login apaga senha, Google, sessões e convites, volta a pessoa para SEM_ACESSO, avisa o endereço antigo e grava EMAIL_LOGIN_ALTERADO. Agente que entra pelo Google precisa ter, a cada login, id_token com e-mail do domínio verificado e hd. Mudança de gestor grava GESTOR_ALTERADO. Bloquear, excluir ou trocar perfil de administrador usa trava no banco (pg_advisory_xact_lock) para Administradores nunca ficar sem pessoa ativa. Login por senha recusado pelo gancho responde igual a senha errada; e-mail de redefinição é enviado sem aguardar. Reenvio de convite é condicional (não volta ATIVA para CONVIDADA). Aceite de convite confere o token antes de calcular o hash. BETTER_AUTH_URL obrigatória em produção. Cabeçalhos X-Frame-Options DENY, frame-ancestors none, Referrer-Policy same-origin e nosniff.
- **Motivo:** Achados do auditor (A1, M1, M3, B1-B4, B6, B8, B9) e do testador (D1-D6) na revisão independente.
- **Impacto:** pessoas/servico.ts, acesso/ganchos.ts, aprovacoes.ts, convite.ts, lib/autenticacao.ts, next.config.ts; migração eventos_email_gestor; testes bordas e auditoria.

### D-033 – Gerenciar pessoa exige ter as permissões dela
- **Data:** 18/11/2026 · **Situação:** Vigente
- **Decisão:** Além das proteções da D-026, só gerencia uma pessoa (editar dados, trocar perfil, bloquear, excluir, contatos, vínculos, equipes, convite) quem tem a permissão de cadastro do tipo dela (pessoas.cadastrar_agente ou pessoas.cadastrar_cliente) E todas as permissões do perfil atual dela; ninguém gerencia a si mesmo. Trocar o e-mail de login desfaz o vínculo com o Google, encerra as sessões e invalida convites pendentes. Exclusão de pessoa é lógica e encerra as sessões.
- **Motivo:** Sem essa regra um N2 poderia rebaixar, bloquear ou trocar o e-mail de um administrador e tomar a conta dele.
- **Impacto:** src/modulos/permissoes/regras.ts (motivoParaNaoGerenciarPessoa) e src/modulos/pessoas/servico.ts.

### D-032 – Login: detalhes de implementação do Better Auth
- **Data:** 18/11/2026 · **Situação:** Vigente
- **Decisão:** Login com senha, 'esqueci a senha' e Google chamados pelo cliente do Better Auth no navegador (rotas HTTP), não por server actions, porque o limite de tentativas só vale nas rotas HTTP. Pessoa SEM_ACESSO ou CONVIDADA que entra pelo Google (e-mail verificado pelo Google) vira ATIVA e mantém perfil e vínculos; por senha não entra. Link de redefinição de senha só é enviado a quem está ATIVA e já tem senha. Vínculo implícito do Google sem exigir e-mail local verificado (requireLocalEmailVerified=false), seguro porque não há cadastro público. 403 via forbidden() (experimental.authInterrupts do Next 16). E-mail por nodemailer 10.3.1 (SMTP; Mailpit local).
- **Motivo:** Cumprir os critérios 3, 4 e 17 com as regras no servidor (D-012) e sem abrir caminho de autocadastro.
- **Impacto:** src/lib/autenticacao.ts, src/modulos/acesso/, telas públicas, next.config.ts.

### D-031 – tsx para scripts e testes de integração em banco separado
- **Data:** 18/11/2026 · **Situação:** Vigente
- **Decisão:** Dependência de desenvolvimento tsx 4.23.15 roda inicialização e semente (com --conditions=react-server para o server-only). npm test roda só unitários; npm run test:integracao roda *.integracao.test.ts no banco chamados_teste, criado e migrado automaticamente. Testes de integração usam dados com sufixo aleatório em vez de apagar tabelas.
- **Motivo:** Scripts precisam do cliente único de src/lib/banco.ts fora do Next; testes de integração não podem tocar o banco de desenvolvimento nem exigir exclusões em massa.
- **Impacto:** package.json, vitest.config.mts, src/testes/.

### D-030 – Esquema da Etapa 1: escolhas de implementação
- **Data:** 18/11/2026 · **Situação:** Vigente
- **Decisão:** Colunas com o nome do campo Prisma (tabelas em snake_case). E-mail, tipo e perfil da pessoa são opcionais no esquema; restrição no banco exige tipo e perfil fora de PRIMEIRO_ACESSO, AGUARDANDO_APROVACAO e RECUSADA. Convite em tabela própria (convite, só hash do token). Histórico imutável por gatilho que recusa UPDATE, DELETE e TRUNCATE. Função sem_acento() IMMUTABLE para busca. Índices de busca por expressão ficam de fora até haver volume (o Prisma os trataria como divergência).
- **Motivo:** Pessoas sem login não têm e-mail; quem entra pelo Google ainda não tem perfil; as regras críticas ficam no banco além do servidor (D-012).
- **Impacto:** prisma/schema.prisma e migração 20261118172646_cadastros_e_acesso.

### D-029 – CNPJ alfanumérico aceito desde já
- **Data:** 18/11/2026 · **Situação:** Vigente
- **Decisão:** Validador e banco aceitam CNPJ numérico e alfanumérico (IN RFB 2.229/2024: 12 posições com letras ou dígitos + 2 dígitos verificadores, valor do caractere = ASCII − 48). Guardado sem pontuação e em maiúsculas; restrição organizacao_cnpj_cpf_formato no banco.
- **Motivo:** A Receita emite CNPJ alfanumérico desde julho de 2026; recusar esse formato impediria cadastrar empresas novas.
- **Impacto:** src/modulos/documentos/cnpj-cpf.ts e migração 20261118180000_cnpj_alfanumerico.

### D-028 – Administrador inicial: fulvio@conciliadorcontabil.com.br
- **Data:** 18/11/2026 · **Situação:** Vigente
- **Decisão:** A pessoa com e-mail definido em ADMINISTRADOR_INICIAL_EMAIL (fulvio@conciliadorcontabil.com.br) é criada pela semente/inicialização com o perfil Administradores e situação ATIVA, sem passar por aprovação. Só é criada se não existir; nunca rebaixa nem altera quem já existe.
- **Motivo:** Pedido do usuário; garante que o sistema nasce com alguém capaz de aprovar os demais.
- **Impacto:** Semente, inicialização em produção, .env.exemplo.

### D-027 – Login com Google e primeiro acesso de agentes e clientes
- **Data:** 18/11/2026 · **Situação:** Vigente
- **Contexto:** Pedido do usuário. Substitui em parte D-024 (acesso só por convite).
- **Decisão:** Login com Google (provedor social do núcleo do Better Auth) para todos, além do convite com senha para quem não tem Google. Quem entra pelo Google com e-mail @conciliadorcontabil.com.br verificado e conta do Google Workspace do domínio (declaração hd) vira AGENTE: no primeiro acesso escolhe o cargo (perfil de agente desejado, exceto Administradores) e fica AGUARDANDO_APROVACAO até um administrador aprovar (podendo trocar o perfil). Qualquer outro e-mail vira CLIENTE: no primeiro acesso informa nome da empresa e CNPJ (validado). CNPJ já cadastrado: vínculo imediato como cliente comum (só os próprios chamados; Cliente Gestor só por promoção de um agente) e a equipe vê o novo contato na fila de aprovações. CNPJ não cadastrado: AGUARDANDO_APROVACAO até um agente cadastrar a empresa e aprovar. Aprovar pessoas é a permissão pessoas.aprovar (de fábrica só em Administradores, para agentes; Administradores e N2 para clientes), sujeita às proteções de D-026. Vincular Google a uma conta com senha do mesmo e-mail só com e-mail verificado pelo Google.
- **Motivo:** Entrada sem atrito para quem tem Google, sem abrir mão de aprovação humana para agentes e para empresas desconhecidas.
- **Impacto:** D-024, especificação 01 (fluxos, telas, testes), Better Auth (socialProviders.google), credenciais Google no .env.

### D-026 – Perfis de acesso configuráveis, com proteção contra elevação de privilégio
- **Data:** 18/11/2026 · **Situação:** Vigente
- **Contexto:** O usuário escolheu perfis configuráveis como no Movidesk. Substitui a regra de D-012 de que só o Administrador altera perfis.
- **Decisão:** Perfis são registros editáveis (tipo Agente ou Cliente) que marcam permissões de um catálogo fixo definido no código; o catálogo só muda com alteração de código e teste. Perfil de cliente define também o escopo de visualização (só os próprios chamados ou os da organização). Proteções obrigatórias no servidor: (1) gerenciar perfis é uma permissão própria; (2) ninguém concede permissão que não tem; (3) ninguém altera o próprio perfil nem o perfil que está usando; (4) o perfil de sistema Administradores não pode ser editado nem excluído e precisa ter ao menos uma pessoa ativa; (5) toda alteração de perfil e de vínculo pessoa-perfil fica registrada em histórico imutável.
- **Motivo:** Flexibilidade pedida pelo usuário sem repetir a falha do Movidesk, onde perfis não administrativos podiam elevar os próprios privilégios.
- **Impacto:** Etapa 1 (perfis, permissões), D-012, testes de segurança.

### D-025 – Duplo fator não obrigatório e fora da Etapa 1
- **Data:** 18/11/2026 · **Situação:** Vigente
- **Contexto:** D-023 previa o plugin twoFactor (TOTP).
- **Decisão:** Duplo fator não é obrigatório para ninguém e não será construído na Etapa 1. Poderá entrar depois como opção da pessoa, com decisão própria. O plugin twoFactor do Better Auth não é instalado agora.
- **Motivo:** Escolha do usuário.
- **Impacto:** D-023 (parte do 2FA), documentação central seção 12.

### D-024 – Acesso de clientes só por convite
- **Data:** 18/11/2026 · **Situação:** Substituída em parte por D-027 (o convite com senha continua para quem não usa Google)
- **Decisão:** Cliente não se cadastra sozinho. Um agente com permissão cadastra a pessoa e envia convite por e-mail; o link (uso único, validade de 72 h) leva à tela de criar senha. Regras de associação por domínio servem para sugerir a organização ao cadastrar e para chamados abertos por e-mail (Etapa 4), não para criar acesso.
- **Motivo:** Escolha do usuário: controle de quem entra no portal.
- **Impacto:** Etapa 1 (convite, tela de definir senha), documentação central 4.3.

### D-023 – Autenticação com Better Auth (núcleo apenas)
- **Data:** 18/11/2026 · **Situação:** Vigente (a parte do duplo fator foi substituída por D-025)
- **Contexto:** Etapa 1 precisa de login. Comparadas em 18/11/2026: Auth.js (só correções de segurança desde set/2025, v5 em beta), Lucia/Arctic/Oslo (descontinuados), solução própria, Keycloak/Zitadel/Authentik (pesados), Clerk/Auth0/WorkOS (pagos, dados fora, contra D-007).
- **Decisão:** Better Auth (MIT), versão exata fixada, com adaptador Prisma e sessões no PostgreSQL. Só o núcleo: e-mail e senha, recuperação de senha, limite de tentativas e plugin twoFactor (TOTP). Login social Google/Microsoft só quando decidido. NÃO usar plugins organization, magic-link, email-otp, oidcProvider, mcp, sso nem api-key. Perfis, permissões e isolamento entre empresas são código nosso no servidor (D-012). Tabelas renomeadas para português (D-013). Telemetria desligada explicitamente (config + BETTER_AUTH_TELEMETRY=0). Atualizar só de forma deliberada; npm audit de produção no sessao.ps1; auditor revisa o login antes de integrar.
- **Motivo:** Única opção ativa, auto-hospedada e compatível com Next 16/Prisma 7 que cobre os requisitos; as falhas de 2026 concentraram-se em plugins que não serão usados e estão corrigidas na versão atual.
- **Impacto:** Etapa 1 (login, sessões), aplicacao/src/lib, prisma/schema.prisma, automacao/sessao.ps1.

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
- **Data:** 18/11/2026 · **Situação:** Vigente (os valores do tema escuro foram substituídos pela D-071; marca e tema claro seguem)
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
- **Data:** 18/11/2026 · **Situação:** Vigente (a regra "só o Administrador altera perfis" foi substituída por D-026)
- **Contexto:** o Movidesk permite que N2/CS/Financeiro alterem perfis de acesso; o Frappe permitia editar
  comentários de outros e registros de atividade.
- **Decisão:** só o Administrador altera perfis de acesso; agente edita apenas as próprias notas (Supervisor e
  Administrador editam as de outros); registros automáticos do chamado são imutáveis; toda regra vale no servidor.
- **Motivo:** impedir elevação de privilégio e adulteração do histórico.
- **Impacto:** módulo de permissões, linha do tempo, testes de segurança.

### D-011 – Grade com visões salvas como tela principal
- **Data:** 18/11/2026 (requisito desde 11/11/2026) · **Situação:** Substituída por D-037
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
- **Data:** 11/11/2026 (regra do GLPI, mantida no Frappe) · **Situação:** Substituída por D-054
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
