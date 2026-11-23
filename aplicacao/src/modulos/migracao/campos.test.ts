import { describe, expect, it } from "vitest";
import { corrigirCabecalhoMovidesk, fusoLocal, primeiroEmail, simNao, texto } from "./campos";

describe("corrigirCabecalhoMovidesk", () => {
  it("troca cada CustomField pelo rótulo correspondente, na ordem", () => {
    expect(corrigirCabecalhoMovidesk(["Tipo", "CustomField", "CustomField", "DB:", "Layout EXP_1:", ""])).toEqual([
      "Tipo",
      "DB",
      "Layout EXP_1",
      "DB:",
      "Layout EXP_1:",
      "",
    ]);
  });

  it("deixa como está se a quantidade de rótulos não bate", () => {
    const cabecalho = ["Tipo", "CustomField", "CustomField", "DB:"];
    expect(corrigirCabecalhoMovidesk(cabecalho)).toEqual(cabecalho);
    expect(corrigirCabecalhoMovidesk(["A", "B"])).toEqual(["A", "B"]);
  });
});

describe("conversões", () => {
  it("simNao, texto, primeiroEmail e fusoLocal", () => {
    expect([simNao("Sim"), simNao(" não "), simNao("Nao"), simNao("")]).toEqual([true, false, false, null]);
    expect(texto("  a   b  ", 100)).toBe("a b");
    expect(texto("abcdef", 3)).toBe("abc");
    expect(texto("   ", 10)).toBeNull();
    expect(primeiroEmail(" X@Exemplo.com; y@exemplo.com")).toBe("x@exemplo.com");
    expect(primeiroEmail("")).toBe("");
    expect([fusoLocal("Brazil/East"), fusoLocal(""), fusoLocal("America/Manaus"), fusoLocal("lixo")]).toEqual([
      null,
      null,
      "America/Manaus",
      null,
    ]);
  });
});
