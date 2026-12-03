import { describe, expect, it } from "vitest";
import { nomeDoBanco, nomesDosBancos } from "./banco-dados";

describe("nomeDoBanco (D-082)", () => {
  it("cont_ + primeira palavra, minúscula e sem acento", () => {
    expect(nomeDoBanco("Alfa Contabilidade e Assessoria Ltda")).toBe("cont_alfa");
    expect(nomeDoBanco("  ÔMEGA   Serviços")).toBe("cont_omega");
    expect(nomeDoBanco("São-João Contábil")).toBe("cont_sao");
    expect(nomeDoBanco("3R Contadores")).toBe("cont_3r");
  });
  it("com mais palavras, junta por _", () => {
    expect(nomeDoBanco("Alfa Contabilidade Ltda", 2)).toBe("cont_alfa_contabilidade");
  });
  it("nome sem letra nem número: null", () => {
    expect(nomeDoBanco("  --  ")).toBeNull();
  });
});

describe("nomesDosBancos", () => {
  it("sem empate: primeira palavra", () => {
    const { nomes, ajustados } = nomesDosBancos([
      { id: "a", nomeFantasia: "Alfa Contabilidade" },
      { id: "b", nomeFantasia: "Beta Assessoria" },
    ]);
    expect([...nomes]).toEqual([["a", "cont_alfa"], ["b", "cont_beta"]]);
    expect(ajustados.size).toBe(0);
  });
  it("empate na primeira palavra: as duas ganham a segunda", () => {
    const { nomes, ajustados } = nomesDosBancos([
      { id: "a", nomeFantasia: "Alfa Contabilidade" },
      { id: "b", nomeFantasia: "Alfa Assessoria" },
      { id: "c", nomeFantasia: "Gama" },
    ]);
    expect(nomes.get("a")).toBe("cont_alfa_contabilidade");
    expect(nomes.get("b")).toBe("cont_alfa_assessoria");
    expect(nomes.get("c")).toBe("cont_gama");
    expect([...ajustados].sort()).toEqual(["a", "b"]);
  });
  it("nomes iguais: sufixo _2; sem nome válido: null", () => {
    const { nomes } = nomesDosBancos([
      { id: "a", nomeFantasia: "Delta" },
      { id: "b", nomeFantasia: "DELTA" },
      { id: "c", nomeFantasia: "!!" },
    ]);
    expect(nomes.get("a")).toBe("cont_delta");
    expect(nomes.get("b")).toBe("cont_delta_2");
    expect(nomes.get("c")).toBeNull();
  });
  it("nenhum nome final se repete", () => {
    const { nomes } = nomesDosBancos([
      { id: "a", nomeFantasia: "Alfa Beta" },
      { id: "b", nomeFantasia: "Alfa Beta Gama" },
      { id: "c", nomeFantasia: "Alfa" },
    ]);
    const valores = [...nomes.values()];
    expect(new Set(valores).size).toBe(valores.length);
  });
});
