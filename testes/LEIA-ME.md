# testes/

Testes que atravessam o sistema inteiro. Testes unitários ficam junto do código em `aplicacao/`.

| Caminho | Conteúdo |
| --- | --- |
| `ponta_a_ponta/` | Fluxos completos no navegador (Playwright): cliente abre, agente responde, cliente aprova |
| `seguranca/` | Isolamento entre empresas, vazamento de nota interna, elevação de privilégio, edição de histórico |
| `telas/` | Teste de telas: fotografa e confere as telas nos dois temas (`npm run telas` em `aplicacao/`), D-072 |
| `roteiros_manuais/` | Passo a passo reproduzível para o que não puder ser automatizado (com o motivo) |

Regras: dados sempre fictícios; nunca apagar, ignorar ou enfraquecer um teste para obter execução verde; bug
corrigido ganha teste de regressão.
