import { describe, expect, it } from "vitest";
import { lerPerfilIdToken } from "./google";
import { enderecoFotoGoogle, formatarNome, problemaDoNome } from "./meus-dados-regras";

describe("formatarNome (D-077)", () => {
  it("põe iniciais maiúsculas e deixa as partículas em minúscula", () => {
    expect(formatarNome("FULANO DE TAL DA SILVA")).toBe("Fulano de Tal da Silva");
    expect(formatarNome("  maria   dos santos e souza ")).toBe("Maria dos Santos e Souza");
    expect(formatarNome("joão d'ávila ana-clara")).toBe("João D'Ávila Ana-Clara");
  });
  it("a primeira palavra sempre começa maiúscula, mesmo se for partícula", () => {
    expect(formatarNome("de souza")).toBe("De Souza");
  });
  it("vazio fica vazio", () => {
    expect(formatarNome("   ")).toBe("");
  });
});

describe("problemaDoNome", () => {
  it("aceita nome comum e recusa curto, longo e com caracteres de controle ou tags", () => {
    expect(problemaDoNome("Ana Souza")).toBeNull();
    expect(problemaDoNome(" a ")).toMatch(/nome completo/);
    expect(problemaDoNome("x".repeat(121))).toMatch(/120/);
    expect(problemaDoNome("Ana <b>")).toMatch(/inválidos/);
    expect(problemaDoNome("Ana\u0007")).toMatch(/inválidos/);
  });
});

describe("enderecoFotoGoogle", () => {
  it("pede a foto em 256 px", () => {
    expect(enderecoFotoGoogle("https://lh3.googleusercontent.com/a/ABC123=s96-c")).toBe("https://lh3.googleusercontent.com/a/ABC123=s256-c");
    expect(enderecoFotoGoogle("https://lh3.googleusercontent.com/a/ABC123")).toBe("https://lh3.googleusercontent.com/a/ABC123=s256-c");
  });
  it("só aceita googleusercontent.com por HTTPS (o servidor baixa o endereço)", () => {
    for (const ruim of [
      "http://lh3.googleusercontent.com/a/x",
      "https://googleusercontent.com.exemplo/a/x",
      "https://exemplo.com/a/x",
      "https://user:senha@lh3.googleusercontent.com/a/x",
      "https://lh3.googleusercontent.com:8443/a/x",
      "file:///etc/passwd",
      "não é url",
      42,
      null,
    ]) {
      expect(enderecoFotoGoogle(ruim)).toBeNull();
    }
  });
});

describe("lerPerfilIdToken", () => {
  const token = (carga: object) => `x.${Buffer.from(JSON.stringify(carga)).toString("base64url")}.y`;
  it("lê nome e foto do id_token", () => {
    expect(lerPerfilIdToken(token({ name: "FULANO DE TAL", picture: "https://lh3.googleusercontent.com/a/x" }))).toEqual({
      nome: "FULANO DE TAL",
      foto: "https://lh3.googleusercontent.com/a/x",
    });
  });
  it("token ausente, malformado ou sem os campos: vazios", () => {
    expect(lerPerfilIdToken(null)).toEqual({ nome: null, foto: null });
    expect(lerPerfilIdToken("a.b")).toEqual({ nome: null, foto: null });
    expect(lerPerfilIdToken("a.@@@.c")).toEqual({ nome: null, foto: null });
    expect(lerPerfilIdToken(token({ name: 1 }))).toEqual({ nome: null, foto: null });
  });
});
