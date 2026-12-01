// Critério 9 do portal (especificação 03) e regra geral de acesso (D-012): toda página, rota e ação de servidor da
// área de atendimento passa por exigirPermissao/exigirAlgumaPermissao/exigirArea("atendimento"); todas as do portal
// passam por exigirPortal. Verificação no código-fonte: uma página ou ação nova sem proteção quebra este teste.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const APP = join(process.cwd(), "src", "app");

function arquivos(pasta: string): string[] {
  return readdirSync(pasta).flatMap((nome) => {
    const caminho = join(pasta, nome);
    return statSync(caminho).isDirectory() ? arquivos(caminho) : [caminho];
  });
}

/** Comentários fora: a guarda citada num comentário não protege nada (auditoria da fase 5, B5: vale também para páginas e rotas). */
const semComentarios = (fonte: string) => fonte.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

/** Corpo de cada função exportada de um arquivo "use server" (`export async function` ou `export const x = async`). */
function acoesExportadas(fonte: string): { nome: string; corpo: string }[] {
  const partes = semComentarios(fonte).split(/\nexport (?:async function |const (?=\w+\s*=\s*async))/).slice(1);
  return partes.map((p) => ({ nome: p.match(/^\w+/)?.[0] ?? "?", corpo: p }));
}

const GUARDA_ATENDIMENTO = /exigirPermissao\(|exigirAlgumaPermissao\(|exigirArea\("atendimento"\)/;
const GUARDA_PORTAL = /exigirPortal\(\)/;
/** Rotas protegidas de outro jeito, conferido no teste "exceções". */
const EXCECOES: Record<string, string> = { "atendimento/tickets/exportar/route.ts": "exportarCsv confere chamados.exportar" };

describe("proteção das rotas e ações (critério 9)", () => {
  const atendimento = arquivos(join(APP, "atendimento"));
  const portal = arquivos(join(APP, "portal"));

  it("toda ação de servidor do atendimento exige agente com permissão (e nunca aceita a guarda do portal)", () => {
    const semGuarda: string[] = [];
    let conferidas = 0;
    for (const arquivo of atendimento.filter((a) => /\.tsx?$/.test(a))) {
      const fonte = readFileSync(arquivo, "utf-8");
      if (!fonte.startsWith('"use server"')) continue;
      for (const acao of acoesExportadas(fonte)) {
        conferidas++;
        if (!GUARDA_ATENDIMENTO.test(acao.corpo) || GUARDA_PORTAL.test(acao.corpo)) semGuarda.push(`${relative(APP, arquivo)} › ${acao.nome}`);
      }
    }
    expect(semGuarda).toEqual([]);
    // Sem isto, um erro no leitor (achar zero ações) passaria em silêncio. Eram 67 em 24/11/2026.
    expect(conferidas).toBeGreaterThan(50);
  });

  it("toda ação de servidor do portal passa por exigirPortal", () => {
    const semGuarda: string[] = [];
    for (const arquivo of portal.filter((a) => /\.tsx?$/.test(a))) {
      const fonte = readFileSync(arquivo, "utf-8");
      if (!fonte.startsWith('"use server"')) continue;
      for (const acao of acoesExportadas(fonte)) if (!GUARDA_PORTAL.test(acao.corpo)) semGuarda.push(`${relative(APP, arquivo)} › ${acao.nome}`);
    }
    expect(semGuarda).toEqual([]);
  });

  it("toda página e rota do atendimento e do portal chama a guarda da sua área", () => {
    const semGuarda: string[] = [];
    for (const [lista, guarda] of [
      [atendimento, GUARDA_ATENDIMENTO],
      [portal, GUARDA_PORTAL],
    ] as const) {
      for (const arquivo of lista.filter((a) => /(page|route)\.tsx?$/.test(a))) {
        const caminho = relative(APP, arquivo).replaceAll("\\", "/");
        if (caminho in EXCECOES) continue;
        if (!guarda.test(semComentarios(readFileSync(arquivo, "utf-8")))) semGuarda.push(caminho);
      }
    }
    expect(semGuarda).toEqual([]);
  });

  it('"use server" só no início do arquivo (ação embutida em componente escaparia desta verificação)', () => {
    const embutidas = [...atendimento, ...portal]
      .filter((a) => /\.tsx?$/.test(a))
      .filter((a) => {
        const fonte = readFileSync(a, "utf-8");
        return /["']use server["']/.test(fonte.replace(/^["']use server["'];?/, ""));
      })
      .map((a) => relative(APP, a));
    expect(embutidas).toEqual([]);
  });

  it("exceções: a rota de exportação responde 401/403 (download, sem redirecionar) e o serviço confere a permissão", () => {
    const rota = readFileSync(join(APP, "atendimento/tickets/exportar/route.ts"), "utf-8");
    expect(rota).toMatch(/if \(!pessoa\) return new Response\("Faça login\.", \{ status: 401 \}\)/);
    expect(rota).toMatch(/exportarCsv\(pessoa/);
    const lote = readFileSync(join(process.cwd(), "src/modulos/chamados/lote.ts"), "utf-8");
    expect(lote).toMatch(/export async function exportarCsv[\s\S]{0,200}garantirPermissao\(autor, "chamados\.exportar"\)/);
  });
});
