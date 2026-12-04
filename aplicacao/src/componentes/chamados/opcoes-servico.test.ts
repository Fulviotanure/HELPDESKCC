import { describe, expect, it } from "vitest";
import { opcoesDeServico } from "./opcoes-servico";

describe("opcoesDeServico (D-127)", () => {
  it("cria um ramo por grupo, uma vez, com os serviços dentro dele", () => {
    const o = opcoesDeServico([
      { id: "a", caminho: "Administrativo › 2ª via de boleto" },
      { id: "b", caminho: "Administrativo › Cancelamento" },
      { id: "c", caminho: "Layout › Dúvidas gerais [sobre o layout]" },
    ]);
    expect(o.map((x) => x.valor)).toEqual(["ramo:Administrativo", "a", "b", "ramo:Layout", "c"]);
    expect(o[0]).toMatchObject({ rotulo: "Administrativo", ramo: true, nivel: 0, pai: undefined });
    expect(o[1]).toMatchObject({ rotulo: "2ª via de boleto", pai: "ramo:Administrativo", nivel: 1, rotuloEscolhido: "Administrativo › 2ª via de boleto" });
    expect(o[1].ramo).toBeUndefined();
  });

  it("serviço na raiz fica sem ramo e três níveis encadeiam os ramos", () => {
    const o = opcoesDeServico([
      { id: "r", caminho: "Avulso" },
      { id: "f", caminho: "A › B › C" },
    ]);
    expect(o[0]).toMatchObject({ valor: "r", rotulo: "Avulso", nivel: 0, pai: undefined });
    expect(o.find((x) => x.valor === "ramo:A › B")).toMatchObject({ pai: "ramo:A", nivel: 1, ramo: true });
    expect(o.find((x) => x.valor === "f")).toMatchObject({ pai: "ramo:A › B", nivel: 2 });
  });
});
