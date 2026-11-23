import { describe, expect, it } from "vitest";
import { mapearAgentes } from "./agentes";
import { nomeLocal } from "./campos";

const PERFIS = new Set(["Administradores", "CS", "Suporte – N1", "Suporte – N2"]);

function registro(campos: Record<string, string>): Record<string, string> {
  return {
    Tipo: "Pessoa",
    Perfil: "Agente",
    "Nome fantasia": "Agente Fictício",
    "E-mail": "ficticio@conciliadorcontabil.com.br",
    "Perfil de acesso": "Suporte - N1",
    Equipe: "Suporte - N1",
    Ativo: "Sim",
    ...campos,
  };
}

describe("nomeLocal", () => {
  it("troca hífen por travessão e corrige o erro de digitação conhecido do N2", () => {
    expect(nomeLocal("Suporte - N1")).toBe("Suporte – N1");
    expect(nomeLocal("Supore - N2")).toBe("Suporte – N2");
    expect(nomeLocal(" Adm/Financeiro ")).toBe("Adm/Financeiro");
  });
});

describe("mapearAgentes", () => {
  it("converte o agente com perfil, equipes, situação e códigos", () => {
    const { agentes, ignorados } = mapearAgentes(
      [
        registro({
          Perfil: "Agente, Cliente",
          "E-mail": " Ficticio@CONCILIADORCONTABIL.COM.BR ",
          Equipe: "Treinadores, Suporte - N1, Treinadores",
          Ativo: "Não",
          "Cód. Ref.": "123",
          Cargo: "Analista",
          "Fuso horário": "Brazil/East",
        }),
      ],
      PERFIS,
    );
    expect(ignorados).toEqual([]);
    expect(agentes).toEqual([
      {
        registro: 1,
        nome: "Agente Fictício",
        email: "ficticio@conciliadorcontabil.com.br",
        perfil: "Suporte – N1",
        equipes: ["Treinadores", "Suporte – N1"],
        ativo: false,
        cargo: "Analista",
        codigoReferencia: "123",
        codigoReferenciaAdicional: null,
        fusoHorario: null,
      },
    ]);
  });

  it("deixa de fora clientes e empresas sem motivo listado", () => {
    const r = mapearAgentes([registro({ Perfil: "Cliente" }), registro({ Tipo: "Empresa", Perfil: "Agente, Cliente" })], PERFIS);
    expect(r).toEqual({ agentes: [], ignorados: [] });
  });

  it("lista os agentes que não podem entrar e o motivo (D-035, perfil, e-mail repetido)", () => {
    const { agentes, ignorados } = mapearAgentes(
      [
        registro({ "E-mail": "" }),
        registro({ "E-mail": "alguem@outro.exemplo" }),
        registro({ "E-mail": "sem-arroba" }),
        registro({ "E-mail": "a@conciliadorcontabil.com.br", "Perfil de acesso": "Inexistente" }),
        registro({ "E-mail": "b@conciliadorcontabil.com.br" }),
        registro({ "E-mail": "B@conciliadorcontabil.com.br" }),
        registro({ "Nome fantasia": "", "E-mail": "c@conciliadorcontabil.com.br" }),
      ],
      PERFIS,
    );
    expect(agentes.map((a) => a.registro)).toEqual([5]);
    expect(ignorados).toEqual([
      { registro: 1, motivo: "sem e-mail" },
      { registro: 2, motivo: "Agentes precisam de e-mail @conciliadorcontabil.com.br." },
      { registro: 3, motivo: "e-mail inválido" },
      { registro: 4, motivo: 'perfil sem correspondente: "Inexistente"' },
      { registro: 6, motivo: "e-mail repetido na planilha" },
      { registro: 7, motivo: "sem nome" },
    ]);
  });
});
