// Testador independente (Etapa 2): bordas da validação do filtro (critério 8) e coerência com as regras do chamado.
import { describe, expect, it } from "vitest";
import { normalizarTags } from "../regras";
import { validarColunas, validarFiltro, validarOrdenacao } from "./validacao";

const id = "11111111-2222-4333-8444-555555555555";
const condicao = (c: unknown) => validarFiltro({ condicoes: [c] });

describe("validação do filtro: bordas", () => {
  it("tag do filtro é normalizada como a tag gravada no ticket (espaços internos e maiúsculas)", () => {
    for (const bruta of ["Banco  Alfa", " OFX ", "Fechamento\tMensal"]) {
      const r = condicao({ campo: "tags", valores: [bruta] });
      const gravada = normalizarTags([bruta]);
      expect("ok" in r && "tags" in gravada).toBe(true);
      if ("ok" in r && "tags" in gravada) expect(r.ok.condicoes[0]).toEqual({ campo: "tags", valores: gravada.tags });
    }
  });

  it("período: últimos dias com intervalo, fora de 1..3650 ou fracionário é recusado; só 'de' ou só 'até' passa", () => {
    expect(condicao({ campo: "criadoEm", ultimosDias: 7, de: "2026-01-01" })).toHaveProperty("erro");
    expect(condicao({ campo: "criadoEm", ultimosDias: 3651 })).toHaveProperty("erro");
    expect(condicao({ campo: "criadoEm", ultimosDias: 1.5 })).toHaveProperty("erro");
    expect(condicao({ campo: "criadoEm", ultimosDias: "7" })).toHaveProperty("erro");
    expect(condicao({ campo: "atualizadoEm" })).toHaveProperty("erro");
    expect(condicao({ campo: "criadoEm", de: "2026-01-01" })).toEqual({ ok: { condicoes: [{ campo: "criadoEm", de: "2026-01-01" }] } });
    expect(condicao({ campo: "criadoEm", ate: "2026-01-31" })).toEqual({ ok: { condicoes: [{ campo: "criadoEm", ate: "2026-01-31" }] } });
    expect(condicao({ campo: "criadoEm", de: "01/01/2026" })).toHaveProperty("erro");
  });

  it("valores especiais só no campo certo; valores repetidos são unificados", () => {
    expect(condicao({ campo: "equipe", valores: ["@eu"] })).toHaveProperty("erro");
    expect(condicao({ campo: "equipe", valores: ["@minhas_equipes"] })).toHaveProperty("ok");
    expect(condicao({ campo: "servico", valores: ["@eu"] })).toHaveProperty("erro");
    expect(condicao({ campo: "organizacao", valores: ["@fila_atual"] })).toHaveProperty("erro");
    expect(condicao({ campo: "responsavel", valores: ["@minhas_equipes"] })).toHaveProperty("erro");
    expect(condicao({ campo: "status", valores: ["NOVO", "NOVO"] })).toEqual({ ok: { condicoes: [{ campo: "status", valores: ["NOVO"] }] } });
  });

  it("listas: mais de 200 valores, não-lista e tipos errados são recusados", () => {
    expect(condicao({ campo: "solicitante", valores: Array.from({ length: 201 }, () => id) })).toHaveProperty("erro");
    expect(condicao({ campo: "solicitante", valores: id })).toHaveProperty("erro");
    expect(condicao({ campo: "urgencia", valores: [1] })).toHaveProperty("erro");
    expect(condicao({ campo: "tags", valores: ["   "] })).toHaveProperty("erro");
    expect(condicao({ campo: "tags", valores: ["x".repeat(51)] })).toHaveProperty("erro");
    expect(condicao(null)).toHaveProperty("erro");
    expect(condicao({ campo: "__proto__", valores: [id] })).toHaveProperty("erro");
    expect(validarFiltro({ condicoes: "status" })).toHaveProperty("erro");
  });

  it("campos extras na condição não passam adiante (a saída é montada pelo validador)", () => {
    const r = condicao({ campo: "interno", valor: true, sql: "1=1" });
    expect(r).toEqual({ ok: { condicoes: [{ campo: "interno", valor: true }] } });
  });
});

describe("urgência com dois níveis (D-050)", () => {
  it("filtro aceita só Normal e Urgente; níveis antigos são recusados", () => {
    expect(validarFiltro({ condicoes: [{ campo: "urgencia", valores: ["URGENTE", "NORMAL"] }] })).toHaveProperty("ok");
    for (const antigo of ["ALTA", "MEDIA", "BAIXA"]) {
      expect(validarFiltro({ condicoes: [{ campo: "urgencia", valores: [antigo] }] })).toHaveProperty("erro");
    }
  });

  it("não existe mais coluna de urgência na lista (nem para ordenar)", () => {
    expect(validarColunas(["numero", "urgencia"])).toHaveProperty("erro");
    expect(validarOrdenacao("urgencia")).toHaveProperty("erro");
    expect(validarColunas(["numero", "responsavel"])).toHaveProperty("ok");
  });
});
