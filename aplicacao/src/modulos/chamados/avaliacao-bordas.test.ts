// Testador independente (24/11/2026): limites da avaliação ao aprovar a solução (D-049, especificação 03, seção 4.3).
import { describe, expect, it } from "vitest";
import { NOTA_BAIXA_MAX, normalizarTexto, validarAvaliacao } from "./regras";
import { prepararMensagem } from "./texto-rico";

describe("validarAvaliacao: limites (D-049)", () => {
  it("aceita as pontas 0 e 10 e a fronteira 6/7", () => {
    expect(validarAvaliacao(0, "Nada funcionou.")).toEqual({ nota: 0, comentario: "Nada funcionou." });
    expect(validarAvaliacao("10", "")).toEqual({ nota: 10, comentario: null });
    expect(NOTA_BAIXA_MAX).toBe(6);
    expect(() => validarAvaliacao(6, null)).toThrow(/notas de 0 a 6/);
    expect(validarAvaliacao(7, undefined)).toEqual({ nota: 7, comentario: null });
  });

  it("nota com espaços ou zero à esquerda é lida como inteiro", () => {
    expect(validarAvaliacao(" 8 ", null).nota).toBe(8);
    expect(validarAvaliacao("07", null).nota).toBe(7);
  });

  it("recusa nota ausente, negativa, fracionária, acima de 10 ou não numérica", () => {
    for (const nota of [null, undefined, "", " ", "-1", -1, "1.0", 7.5, "11", 11, "100", "abc", "1e1", "0x5", NaN, Infinity, true, {}]) {
      expect(() => validarAvaliacao(nota, "Comentário qualquer."), String(nota)).toThrow(/nota de 0 a 10/);
    }
  });

  it("comentário só de espaços conta como vazio; espaços nas pontas são removidos", () => {
    expect(() => validarAvaliacao(3, "   \r\n  ")).toThrow(/notas de 0 a 6/);
    expect(validarAvaliacao(9, "  Ótimo atendimento.  ").comentario).toBe("Ótimo atendimento.");
  });
});

describe("correções da revisão (24/11/2026)", () => {
  it("comentário longo demais é erro, com qualquer nota (não some em silêncio)", () => {
    expect(() => validarAvaliacao(9, "a".repeat(20_001))).toThrow(/até 20000/);
    expect(() => validarAvaliacao(2, "a".repeat(20_001))).toThrow(/até 20000/);
    expect(validarAvaliacao(9, "a".repeat(20_000)).comentario).toHaveLength(20_000);
  });

  it("texto só com caracteres invisíveis conta como vazio (auditoria B1)", () => {
    expect(normalizarTexto("​")).toBeNull();
    expect(normalizarTexto(" ​‌‍⁠﻿ ")).toBeNull();
    expect(normalizarTexto("oi​")).toBe("oi​");
    expect(prepararMensagem({ html: "<p>​</p>" })).toBeNull();
    expect(() => validarAvaliacao(3, "​")).toThrow(/notas de 0 a 6/);
  });
});
