import { describe, expect, it } from "vitest";
import { LeitorFormulario, emailValido, normalizarDominio } from "./validacao";

const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

describe("validação de formulário", () => {
  it("normaliza domínio e recusa inválidos (critério 11)", () => {
    expect(normalizarDominio("@Empresa.COM.br")).toBe("empresa.com.br");
    expect(normalizarDominio("https://empresa.com.br/contato")).toBe("empresa.com.br");
    expect(normalizarDominio("sem-ponto")).toBeNull();
    expect(normalizarDominio("a@b.com")).toBeNull();
    expect(normalizarDominio("-x.com")).toBeNull();
  });

  it("valida e-mail", () => {
    expect(emailValido("ana@empresa.com.br")).toBe(true);
    expect(emailValido("ana@empresa")).toBe(false);
  });

  it("junta erros por campo", () => {
    const l = new LeitorFormulario(form({ nome: "", email: "x", uf: "XX", cep: "123", tipo: "OUTRO" }));
    l.obrigatorio("nome");
    l.email("email");
    l.uf("uf");
    l.cep("cep");
    l.opcao("tipo", ["A", "B"] as const);
    expect(Object.keys(l.erros).sort()).toEqual(["cep", "email", "nome", "tipo", "uf"]);
    expect(l.valido).toBe(false);
  });

  it("aceita valores válidos e converte", () => {
    const l = new LeitorFormulario(form({ uf: "sp", cep: "01310-100", ext: "sim", vazio: "" }));
    expect(l.uf("uf")).toBe("SP");
    expect(l.cep("cep")).toBe("01310100");
    expect(l.simNao("ext")).toBe(true);
    expect(l.texto("vazio")).toBeNull();
    expect(l.valido).toBe(true);
  });
});
