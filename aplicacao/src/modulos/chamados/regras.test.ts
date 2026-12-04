import { describe, expect, it } from "vitest";
import {
  numerarInteracoes,
  totalDeInteracoes,
  normalizarAssunto,
  normalizarTags,
  normalizarTexto,
  normalizarValorCampo,
  rotuloDoCanal,
  STATUS,
  statusAberto,
  transicaoPermitida,
} from "./regras";

describe("canal da mensagem na conversa (D-064)", () => {
  it("e-mail, WhatsApp e telefone aparecem pelo nome; o resto é Sistema", () => {
    expect(rotuloDoCanal("EMAIL")).toBe("E-mail");
    expect(rotuloDoCanal("WHATSAPP")).toBe("WhatsApp");
    expect(rotuloDoCanal("PORTAL")).toBe("Sistema");
    expect(rotuloDoCanal("INTERNO")).toBe("Sistema");
  });

  it("mensagem sem canal gravado (anterior à coluna) é Sistema", () => {
    expect(rotuloDoCanal(null)).toBe("Sistema");
    expect(rotuloDoCanal(undefined)).toBe("Sistema");
  });
});

describe("ciclo de status (critério 3)", () => {
  it("transições da especificação são aceitas", () => {
    expect(transicaoPermitida("NOVO", "EM_ATENDIMENTO")).toBe(true);
    expect(transicaoPermitida("EM_ATENDIMENTO", "AGUARDANDO_CLIENTE")).toBe(true);
    expect(transicaoPermitida("AGUARDANDO_CLIENTE", "EM_ATENDIMENTO")).toBe(true);
    expect(transicaoPermitida("EM_ATENDIMENTO", "RESOLVIDO")).toBe(true);
    expect(transicaoPermitida("RESOLVIDO", "EM_ATENDIMENTO")).toBe(true);
    // D-117: não existe Cancelado; o ticket só é encerrado (Fechado).
    expect(STATUS as readonly string[]).not.toContain("CANCELADO");
  });

  it("fechado não volta; ninguém escolhe Novo nem Fechado", () => {
    for (const para of STATUS) {
      expect(transicaoPermitida("FECHADO", para)).toBe(false);
    }
    for (const de of STATUS) {
      expect(transicaoPermitida(de, "NOVO")).toBe(false);
      expect(transicaoPermitida(de, "FECHADO")).toBe(false);
    }
  });

  it("abertos são Novo, Em atendimento e Aguardando cliente", () => {
    expect(STATUS.filter(statusAberto)).toEqual(["NOVO", "EM_ATENDIMENTO", "AGUARDANDO_CLIENTE"]);
  });
});

describe("validações de texto", () => {
  it("assunto de 10 a 150 caracteres, com espaços normalizados", () => {
    expect(normalizarAssunto("  Erro   no extrato  ")).toBe("Erro no extrato");
    expect(normalizarAssunto("curto")).toBeNull();
    expect(normalizarAssunto("x".repeat(151))).toBeNull();
  });

  it("texto vazio ou longo demais é recusado", () => {
    expect(normalizarTexto("   ")).toBeNull();
    expect(normalizarTexto("a".repeat(11), 10)).toBeNull();
    expect(normalizarTexto(" linha 1\r\nlinha 2 ")).toBe("linha 1\nlinha 2");
  });

  it("tags minúsculas, sem repetição, no máximo 10", () => {
    expect(normalizarTags(["OFX", "ofx ", " Banco  Alfa"])).toEqual({ tags: ["ofx", "banco alfa"] });
    expect("erro" in normalizarTags(Array.from({ length: 11 }, (_, i) => `t${i}`))).toBe(true);
    expect("erro" in normalizarTags(["x".repeat(51)])).toBe(true);
  });

  it("campos adicionais conforme o tipo", () => {
    expect(normalizarValorCampo("NUMERO", "12,5", [])).toBe("12.5");
    expect(normalizarValorCampo("NUMERO", "doze", [])).toBeNull();
    expect(normalizarValorCampo("DATA", "2026-02-30", [])).toBeNull();
    expect(normalizarValorCampo("DATA", "2026-11-19", [])).toBe("2026-11-19");
    expect(normalizarValorCampo("LISTA", "B", ["A", "B"])).toBe("B");
    expect(normalizarValorCampo("LISTA", "C", ["A", "B"])).toBeNull();
  });
});

describe("numeração das interações (D-131)", () => {
  it("descrição é a 1; mensagens e notas seguem em ordem; eventos não contam", () => {
    const lista = [
      { id: "a", tipo: "EVENTO" },
      { id: "b", tipo: "MENSAGEM_PUBLICA" },
      { id: "c", tipo: "EVENTO" },
      { id: "d", tipo: "NOTA_INTERNA" },
      { id: "e", tipo: "MENSAGEM_PUBLICA" },
    ];
    expect([...numerarInteracoes(lista)]).toEqual([["b", 2], ["d", 3], ["e", 4]]);
    expect(totalDeInteracoes(lista)).toBe(4);
    expect(totalDeInteracoes([])).toBe(1);
  });
});
