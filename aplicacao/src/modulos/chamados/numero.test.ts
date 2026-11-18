import { describe, expect, it } from "vitest";
import { assuntoEmailChamado, formatarNumeroChamado, lerNumeroChamado } from "./numero";

describe("formatarNumeroChamado", () => {
  it("exibe o número com #", () => {
    expect(formatarNumeroChamado(48211)).toBe("#48211");
    expect(formatarNumeroChamado(1)).toBe("#1");
  });

  it("recusa número inválido", () => {
    for (const invalido of [0, -5, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1]) {
      expect(() => formatarNumeroChamado(invalido)).toThrow(RangeError);
    }
  });
});

describe("lerNumeroChamado", () => {
  it("aceita as formas usadas em buscas e assuntos de e-mail", () => {
    expect(lerNumeroChamado("48211")).toBe(48211);
    expect(lerNumeroChamado("#48211")).toBe(48211);
    expect(lerNumeroChamado(" # 48211 ")).toBe(48211);
    expect(lerNumeroChamado("Chamado #48211")).toBe(48211);
    expect(lerNumeroChamado("[Chamado #48211]")).toBe(48211);
    expect(lerNumeroChamado("chamado 48211")).toBe(48211);
  });

  it("devolve null quando não há número de chamado válido", () => {
    expect(lerNumeroChamado("")).toBeNull();
    expect(lerNumeroChamado("abc")).toBeNull();
    expect(lerNumeroChamado("#0")).toBeNull();
    expect(lerNumeroChamado("#12a")).toBeNull();
    expect(lerNumeroChamado("Divergência de saldo")).toBeNull();
  });
});

describe("assuntoEmailChamado", () => {
  it("monta o assunto padrão e o número pode ser lido de volta", () => {
    const assunto = assuntoEmailChamado(48211, "  Divergência de saldo ");
    expect(assunto).toBe("[Chamado #48211] Divergência de saldo");
    expect(lerNumeroChamado(assunto.split("]")[0] + "]")).toBe(48211);
  });
});
