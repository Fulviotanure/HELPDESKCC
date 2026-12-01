# testes/telas/

Teste de telas (D-072): fotografa as telas do atendimento e do portal nos dois temas com o Chrome headless e confere cada
uma. Complementa o teste de cores (`aplicacao/src/app/identidade-visual.test.ts`, que roda com `npm test`).

| Arquivo | Para quê |
| --- | --- |
| `fotografar.mjs` | O script. Faz login, abre cada tela, tira a foto e confere. |
| `telas.json` | O roteiro: nome, caminho, largura, seletores que devem ou não aparecer e ação opcional. |

## Como rodar

Com o servidor local no ar (`npm run dev` em `aplicacao/`, ou o painel de preview) e o Docker do banco ligado:

```powershell
npm run telas
```

Executar em `aplicacao/`. Opções (depois de `--`):

| Opção | Efeito |
| --- | --- |
| `--tema claro` ou `--tema escuro` | Só um tema (padrão: os dois) |
| `--telas lista,ticket` | Só essas telas do roteiro |
| `--ticket 54` | Número do ticket das telas `{ticket}` (padrão: o último de teste) |
| `--saida pasta` | Onde guardar as fotos (padrão: pasta temporária do sistema, `chamados-telas`) |
| `--espera 5000` | Espera, em ms, depois de abrir cada tela (padrão 3500; a primeira visita no dev compila a página) |
| `--detalhes` | Mostra também os textos abaixo do contraste |
| `--estrito` | Texto abaixo do contraste também reprova |
| `--roteiro arquivo.json` | Outro roteiro, por exemplo para um caso isolado |

Saída: uma linha por tela e tema (`ok`, `aviso` ou `FALHA`), as fotos `<tela>-<tema>.png` e `relatorio.json`. Termina com
código 1 se alguma tela reprovar.

## O que confere

Reprova: tema pedido não aplicado; qualquer elemento roxo no tema escuro (D-071); erro do Next, resposta 5xx, exceção ou
`console.error`; rolagem horizontal; seletor `deve` ausente ou `naoDeve` presente (por exemplo, barra lateral visível no
Início e ausente no ticket, e visível no Início quando se chega a ele pelo ticket sem recarregar, o defeito da D-070).
Aviso: texto abaixo do contraste WCAG (4,5:1; 3:1 em texto grande).

## Regras

- **Dados reais não vão para o repositório.** O banco local tem empresas e pessoas reais importadas (D-045, D-046); por
  isso as fotos vão para fora do projeto. Não copie fotos para `documentacao/`.
- **Login só com conta fictícia** (`.exemplo`, D-046). Como as fictícias estão excluídas, o script reativa a conta durante
  a execução e devolve o valor original no `finally` e no Ctrl+C. A senha vem de `SENHA_DEMONSTRACAO` no `.env` e nunca é
  exibida. Um login por execução (limite de 5 por minuto).
- **Chrome:** só `chrome.exe` (caminho em `CHROME_PATH`, padrão `C:\Program Files\Google\Chrome\Application\chrome.exe`),
  com `--user-data-dir` temporário, PID exato e `taskkill /PID` em `try/finally`; nunca matar pelo nome (derrubaria o
  Chrome do usuário). Nunca Edge.
- Depois de `prisma generate`, reiniciar o servidor de desenvolvimento antes de fotografar.
- Tela nova no app? Acrescente no `telas.json` (e `deve`/`naoDeve`/`semTexto` se a estrutura importa). No caminho, `{ticket}`,
  `{pessoa}` e `{empresa}` viram o ticket de teste (o último `[Teste]` de uma empresa, ou o de `--ticket`), o solicitante dele e a
  empresa dele.
