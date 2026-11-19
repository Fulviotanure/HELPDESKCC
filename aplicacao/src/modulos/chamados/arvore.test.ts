import { describe, expect, it } from "vitest";
import { folhasEscolhiveis, montarArvore, motivoParaNaoMover } from "./arvore";

const s = (id: string, paiId: string | null, ordem = 0, ativo = true) => ({ id, nome: id.toUpperCase(), paiId, ordem, ativo });
// A > B > C (3 níveis); A > D; E (raiz sozinha)
const catalogo = [s("a", null, 1), s("b", "a", 2), s("c", "b"), s("d", "a", 1), s("e", null, 2)];

describe("árvore do catálogo", () => {
  it("ordem de árvore, nível e caminho", () => {
    expect(montarArvore(catalogo).map((n) => `${n.nivel}:${n.caminho}`)).toEqual([
      "1:A",
      "2:A › D",
      "2:A › B",
      "3:A › B › C",
      "1:E",
    ]);
  });

  it("recusa ciclo e quarto nível", () => {
    expect(motivoParaNaoMover("a", "c", catalogo)).toMatch(/dentro dele mesmo/);
    expect(motivoParaNaoMover("b", "b", catalogo)).toMatch(/dentro dele mesmo/);
    expect(motivoParaNaoMover(null, "c", catalogo)).toMatch(/3 níveis/); // filho de C seria o 4º nível
    expect(motivoParaNaoMover("b", "e", catalogo)).toBeNull(); // E > B > C = 3 níveis
    expect(motivoParaNaoMover("b", "d", catalogo)).toMatch(/3 níveis/); // A > D > B > C
    expect(motivoParaNaoMover(null, "x", catalogo)).toMatch(/não encontrado/);
  });

  it("escolhíveis: folhas ativas com ancestrais ativos", () => {
    expect(folhasEscolhiveis(catalogo).map((n) => n.id)).toEqual(["d", "c", "e"]);
    const comInativo = catalogo.map((n) => (n.id === "b" ? { ...n, ativo: false } : n));
    // B inativo: C some (ancestral inativo); B não é folha escolhível (inativo).
    expect(folhasEscolhiveis(comInativo).map((n) => n.id)).toEqual(["d", "e"]);
    const semFilhosAtivos = catalogo.map((n) => (n.id === "c" ? { ...n, ativo: false } : n));
    // C inativo: B passa a ser folha.
    expect(folhasEscolhiveis(semFilhosAtivos).map((n) => n.id)).toEqual(["d", "b", "e"]);
  });
});
