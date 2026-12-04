import { describe, expect, it } from "vitest";
import { agruparServicos, filtrarServicos } from "./arvore-servicos";

const lista = [
  { id: "a", caminho: "Administrativo › 2ª via de boleto", orientacao: "Categoria usada para solicitar a 2ª via do boleto." },
  { id: "b", caminho: "Administrativo › Cancelamento", orientacao: null },
  { id: "c", caminho: "Open Finance › Conector indisponível", orientacao: "Sugerir a conexão com um novo conector." },
  { id: "r", caminho: "Avulso", orientacao: null },
];

describe("árvore de serviços da janela (D-128)", () => {
  it("agrupa pelo caminho do pai, na ordem do catálogo, e deixa o da raiz solto", () => {
    const a = agruparServicos(lista, { "Open Finance": "Problemas com o open finance" });
    expect(a.soltos.map((s) => s.id)).toEqual(["r"]);
    expect(a.grupos.map((g) => [g.nome, g.itens.map((i) => i.nome)])).toEqual([
      ["Administrativo", ["2ª via de boleto", "Cancelamento"]],
      ["Open Finance", ["Conector indisponível"]],
    ]);
    expect(a.grupos[1].orientacao).toBe("Problemas com o open finance");
  });

  it("busca sem acento pelo nome, pela orientação e pelo grupo", () => {
    const a = agruparServicos(lista);
    expect(filtrarServicos(a, "CONECTOR").grupos.map((g) => g.nome)).toEqual(["Open Finance"]);
    expect(filtrarServicos(a, "solicitar").grupos[0].itens.map((i) => i.id)).toEqual(["a"]);
    expect(filtrarServicos(a, "administrativo").grupos[0].itens).toHaveLength(2);
    expect(filtrarServicos(a, "indisponivel").grupos[0].itens[0].id).toBe("c");
    expect(filtrarServicos(a, "nada disso")).toEqual({ soltos: [], grupos: [] });
    expect(filtrarServicos(a, "  ")).toBe(a);
  });
});
