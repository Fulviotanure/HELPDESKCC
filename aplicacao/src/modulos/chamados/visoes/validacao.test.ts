import { describe, expect, it } from "vitest";
import { VISOES_DE_FABRICA } from "./definicoes";
import { validarColunas, validarFiltro, validarOrdenacao } from "./validacao";

const id = "11111111-2222-4333-8444-555555555555";

describe("validação do filtro (critério 8)", () => {
  it("aceita as visões de fábrica", () => {
    for (const v of VISOES_DE_FABRICA) expect(validarFiltro(v.filtros)).toEqual({ ok: v.filtros });
  });

  it("aceita valores especiais e ids", () => {
    const f = {
      condicoes: [
        { campo: "equipe", valores: ["@fila_atual", id] },
        { campo: "responsavel", valores: ["@eu", "@nenhum"] },
        { campo: "criadoEm", ultimosDias: 7 },
        { campo: "atualizadoEm", de: "2026-01-01", ate: "2026-12-31" },
        { campo: "tags", valores: [" OFX ", "ofx"] },
      ],
    };
    const r = validarFiltro(f);
    expect("ok" in r && r.ok.condicoes[4]).toEqual({ campo: "tags", valores: ["ofx"] });
  });

  it("recusa campo, operador ou valor desconhecido", () => {
    expect(validarFiltro({ condicoes: [{ campo: "senha", valores: ["x"] }] })).toHaveProperty("erro");
    expect(validarFiltro({ condicoes: [{ campo: "status", valores: ["ABERTO"] }] })).toHaveProperty("erro");
    expect(validarFiltro({ condicoes: [{ campo: "status", valores: [] }] })).toHaveProperty("erro");
    expect(validarFiltro({ condicoes: [{ campo: "equipe", valores: ["'; DROP TABLE chamado; --"] }] })).toHaveProperty("erro");
    expect(validarFiltro({ condicoes: [{ campo: "responsavel", valores: ["@fila_atual"] }] })).toHaveProperty("erro");
    expect(validarFiltro({ condicoes: [{ campo: "interno", valor: "sim" }] })).toHaveProperty("erro");
    expect(validarFiltro({ condicoes: [{ campo: "criadoEm", ultimosDias: 0 }] })).toHaveProperty("erro");
    expect(validarFiltro({ condicoes: [{ campo: "criadoEm", de: "2026-02-30" }] })).toHaveProperty("erro");
    expect(validarFiltro({ condicoes: [{ campo: "criadoEm", de: "2026-05-01", ate: "2026-01-01" }] })).toHaveProperty("erro");
    expect(validarFiltro({ condicoes: Array.from({ length: 21 }, () => ({ campo: "interno", valor: true })) })).toHaveProperty("erro");
    expect(validarFiltro("{}")).toHaveProperty("erro");
  });

  it("colunas e ordenação só do catálogo (critério 10)", () => {
    expect(validarColunas(["numero", "assunto"])).toEqual({ ok: ["numero", "assunto"] });
    expect(validarColunas([])).toHaveProperty("erro");
    expect(validarColunas(["numero", "numero"])).toHaveProperty("erro");
    expect(validarColunas(["numero", "senha"])).toHaveProperty("erro");
    expect(validarOrdenacao("criadoEm")).toEqual({ ok: "criadoEm" });
    expect(validarOrdenacao("tags")).toHaveProperty("erro");
    expect(validarOrdenacao("id; DROP")).toHaveProperty("erro");
  });
});
