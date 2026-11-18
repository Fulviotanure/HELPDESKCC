import { describe, expect, it } from "vitest";
import { TODAS_PERMISSOES, ehChavePermissao } from "./catalogo";
import { PERFIS_DE_FABRICA } from "./fabrica";
import {
  ErroPermissao,
  motivoParaNaoAtribuirPerfil,
  permissoesQueNaoPodeConceder,
  validarChavesDoPerfil,
} from "./regras";

const n1 = new Set(PERFIS_DE_FABRICA.find((p) => p.nome === "Suporte – N1")!.permissoes);
const admin = new Set(TODAS_PERMISSOES);

describe("catálogo", () => {
  it("não tem chaves repetidas", () => {
    expect(new Set(TODAS_PERMISSOES).size).toBe(TODAS_PERMISSOES.length);
  });

  it("perfis de fábrica só usam chaves do catálogo", () => {
    for (const perfil of PERFIS_DE_FABRICA) {
      for (const chave of perfil.permissoes) expect(ehChavePermissao(chave)).toBe(true);
    }
  });

  it("aprovar agente vem de fábrica só em Administradores (proteção 8)", () => {
    const comAprovarAgente = PERFIS_DE_FABRICA.filter((p) => p.permissoes.includes("pessoas.aprovar_agente"));
    expect(comAprovarAgente.map((p) => p.nome)).toEqual(["Administradores"]);
  });

  it("N1 não cadastra agente nem exclui nada (critério 6)", () => {
    expect(n1.has("pessoas.cadastrar_agente")).toBe(false);
    expect(n1.has("organizacoes.cadastrar")).toBe(false);
    expect([...n1].some((c) => c.endsWith(".excluir"))).toBe(false);
  });
});

describe("proteções de perfil (critério 7)", () => {
  it("ninguém concede permissão que não possui (proteção 2)", () => {
    expect(permissoesQueNaoPodeConceder(n1, ["pessoas.ver", "perfis.gerenciar"])).toEqual(["perfis.gerenciar"]);
    expect(permissoesQueNaoPodeConceder(admin, TODAS_PERMISSOES)).toEqual([]);
  });

  it("recusa chave desconhecida", () => {
    expect(() => validarChavesDoPerfil("AGENTE", ["pessoas.ver", "tudo.liberado"])).toThrow(ErroPermissao);
  });

  it("perfil de cliente não recebe permissão de agente (proteção 7)", () => {
    expect(() => validarChavesDoPerfil("CLIENTE", ["pessoas.ver"])).toThrow(ErroPermissao);
    expect(validarChavesDoPerfil("CLIENTE", [])).toEqual([]);
  });

  it("ninguém altera o próprio perfil (proteção 3)", () => {
    const motivo = motivoParaNaoAtribuirPerfil({
      autorId: "a",
      permissoesDoAutor: admin,
      pessoaAlvoId: "a",
      perfil: { sistema: false, tipo: "AGENTE", permissoes: new Set() },
    });
    expect(motivo).not.toBeNull();
  });

  it("ninguém atribui perfil com permissões que não possui (proteções 4 e 8)", () => {
    const params = {
      autorId: "a",
      permissoesDoAutor: n1,
      pessoaAlvoId: "b",
      perfil: { sistema: true, tipo: "AGENTE" as const, permissoes: admin },
    };
    expect(motivoParaNaoAtribuirPerfil(params)).not.toBeNull();
    expect(motivoParaNaoAtribuirPerfil({ ...params, perfil: { ...params.perfil, permissoes: n1 } })).toBeNull();
  });
});
