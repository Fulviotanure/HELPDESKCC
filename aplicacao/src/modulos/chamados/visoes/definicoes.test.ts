import { describe, expect, it } from "vitest";
import { CHAVES_COLUNAS, VISOES_DE_FABRICA } from "./definicoes";

describe("visões de fábrica", () => {
  it("usam só colunas do catálogo, sem repetir, e ordenam por uma coluna do catálogo", () => {
    for (const v of VISOES_DE_FABRICA) {
      expect(v.colunas.every((c) => CHAVES_COLUNAS.includes(c))).toBe(true);
      expect(new Set(v.colunas).size).toBe(v.colunas.length);
      expect(CHAVES_COLUNAS).toContain(v.ordenarPor);
    }
  });

  it("chaves, nomes e posições únicos", () => {
    for (const campo of ["chave", "nome", "ordem"] as const) {
      expect(new Set(VISOES_DE_FABRICA.map((v) => v[campo])).size).toBe(VISOES_DE_FABRICA.length);
    }
  });
});
