# Roteiro manual: portal do cliente, critérios 10 (parte visual) e 11

Especificação: `documentacao/modulos/03_portal_do_cliente.md`, seção 7. Decisões: D-047, D-048, D-050.

**Por que manual:** a parte de dados do critério 10 (blocos do Início, busca, filtro, seletor do gestor, paginação)
já é automática em `aplicacao/src/modulos/chamados/portal.integracao.test.ts`. O que falta é visual: disposição dos
blocos, rótulos, quebra de linha em 360 px e contraste no modo claro. O projeto ainda não tem teste de ponta a ponta
no navegador (`testes/ponta_a_ponta/` vazio), então a conferência é por captura de tela.

## Preparação (dados fictícios)

1. Docker local ligado; `npm run dev` em `aplicacao/`.
2. Entrar com um agente Administradores (tem `portal.usar_como_cliente`, D-048).
3. Gerar chamados de teste: `npm run banco:teste-portal -- --gravar` (tag `teste-portal`, assunto "[Teste]").
4. Pelo atendimento, deixar pelo menos: um chamado Novo, um Em atendimento, um Aguardando cliente, um Resolvido e
   um Fechado nos últimos 30 dias, todos com o administrador como solicitante; marcar um deles como Urgente.
5. Para o seletor do gestor: só é possível com um cliente gestor de verdade (agente na visão de cliente nunca é
   gestor). Usar apenas cliente fictício (`*.exemplo`) no banco de desenvolvimento, se existir; senão, registrar
   "não conferido" para os passos 10.5 e 10.6.

## Critério 10 – Início e lista

| Passo | Ação | Esperado |
| --- | --- | --- |
| 10.1 | Abrir `/portal` | Selo "visão de cliente" e "Voltar ao atendimento" no cabeçalho; botão "Abrir chamado" |
| 10.2 | Conferir os blocos do Início | "Aguardando sua resposta" (em destaque) com o Aguardando cliente e o Resolvido; "Em aberto" com Novo e Em atendimento; "Resolvidos recentemente" com o Fechado |
| 10.3 | Abrir `/portal/chamados`; buscar pelo número com e sem `#`, e por parte do assunto | Só o chamado buscado; nenhuma coluna ou selo de urgência, nem no marcado Urgente (D-050) |
| 10.4 | Filtrar por cada situação | Só chamados da situação escolhida, com o rótulo do portal ("Aguardando sua resposta", "Resolvido"...) |
| 10.5 | (Gestor) Alternar "Meus chamados / Todos da empresa" | Em "Todos", aparece a coluna Solicitante e os chamados dos colegas; nunca os de outra empresa |
| 10.6 | (Gestor) Abrir `/portal` | O Início mostra só os chamados dele, não os dos colegas |
| 10.7 | Com mais de 20 chamados, ir à página 2 e tentar `?pagina=999` na barra de endereço | Paginação funciona; página fora do fim mostra a última |

## Critério 11 – 360 px e modo claro

Capturar com o Chrome headless (regras da máquina: só `chrome.exe`, encerrar pelo PID em `try/finally`), largura
360 px e 1280 px, nas páginas `/portal`, `/portal/chamados`, `/portal/chamados/novo` e `/portal/chamados/<n>`
(um chamado Resolvido, para ver os botões de aprovar).

| Passo | Esperado |
| --- | --- |
| 11.1 | Sem rolagem horizontal em 360 px; cabeçalho com logo menor, nome truncado e link "Atendimento" curto |
| 11.2 | Lista em 360 px legível (colunas empilhadas ou rolagem só dentro da tabela, sem cortar o número) |
| 11.3 | Tela do chamado: mensagens da equipe à esquerda, do cliente à direita; caixa de resposta e botões "Aprovar solução e encerrar" / "Não resolvido" acessíveis sem zoom |
| 11.4 | Formulário de avaliação: nota de 0 a 10 clicável em 360 px; comentário exigido para nota 0 a 6 |
| 11.5 | Modo claro: texto, selos e bordas com contraste legível; nenhuma cor fora dos tokens (`04_identidade_visual.md`) |

## Registro

Anotar data, quem conferiu, as capturas (fora do repositório se tiverem nomes reais) e cada passo como
"ok" / "falhou (descrição)" / "não conferido (motivo)".
