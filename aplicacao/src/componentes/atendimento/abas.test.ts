import { describe, expect, it } from "vitest";
import { abrirAba, ESTADO_INICIAL, fecharAba, LIMITE_ABAS, lerEstado, numeroDaRota, registrarGeral, rotuloGeral } from "./abas";

describe("abas do atendimento (D-051)", () => {
  it("reconhece só a página de um ticket", () => {
    expect(numeroDaRota("/atendimento/tickets/123")).toBe(123);
    expect(numeroDaRota("/atendimento/tickets/novo")).toBeNull();
    expect(numeroDaRota("/atendimento/tickets")).toBeNull();
    expect(numeroDaRota("/atendimento/tickets/123/extra")).toBeNull();
    // D-111: empresa e solicitante abertos de dentro do ticket ficam na aba dele.
    expect(numeroDaRota("/atendimento/tickets/123/empresa")).toBe(123);
    expect(numeroDaRota("/atendimento/tickets/123/pessoa/0f9c2c1e-4b7a-4d3e-9c1a-2b3c4d5e6f70")).toBe(123);
    expect(numeroDaRota("/atendimento/tickets/123/pessoa")).toBeNull();
    expect(numeroDaRota("/atendimento/tickets/123/empresa/x")).toBeNull();
    expect(numeroDaRota("/portal/chamados/123")).toBeNull();
  });

  it("abre sem duplicar e atualiza o assunto depois", () => {
    let e = abrirAba(ESTADO_INICIAL, 5);
    e = abrirAba(e, 7, "Outro");
    e = abrirAba(e, 5, "  Falha na importação  ");
    expect(e.abas).toEqual([
      { numero: 5, assunto: "Falha na importação" },
      { numero: 7, assunto: "Outro" },
    ]);
    expect(abrirAba(e, 7)).toBe(e);
  });

  it(`passando de ${LIMITE_ABAS} abas, fecha a mais antiga`, () => {
    let e = ESTADO_INICIAL;
    for (let n = 1; n <= LIMITE_ABAS + 2; n++) e = abrirAba(e, n);
    expect(e.abas).toHaveLength(LIMITE_ABAS);
    expect(e.abas[0].numero).toBe(3);
  });

  it("fechar devolve a vizinha da direita, senão a da esquerda", () => {
    const e = [1, 2, 3].reduce((acc, n) => abrirAba(acc, n), ESTADO_INICIAL);
    expect(fecharAba(e, 2).vizinha).toBe(3);
    expect(fecharAba(e, 3).vizinha).toBe(2);
    expect(fecharAba(fecharAba(fecharAba(e, 1).estado, 2).estado, 3).vizinha).toBeNull();
    expect(fecharAba(e, 99).estado).toBe(e);
  });

  it("guarda a última página geral, ignorando tickets e endereços de fora", () => {
    let e = registrarGeral(ESTADO_INICIAL, "/atendimento/tickets?visao=abc");
    expect(e.geral).toBe("/atendimento/tickets?visao=abc");
    expect(registrarGeral(e, "/atendimento/tickets/10")).toBe(e);
    expect(registrarGeral(e, "https://exemplo.com")).toBe(e);
    e = registrarGeral(e, "/atendimento/configuracoes/servicos");
    expect(rotuloGeral(e.geral)).toBe("Configurações");
  });

  it("estado guardado estragado ou adulterado vira o inicial ou é limpo", () => {
    expect(lerEstado(null)).toEqual(ESTADO_INICIAL);
    expect(lerEstado("{não é json")).toEqual(ESTADO_INICIAL);
    expect(lerEstado(JSON.stringify({ abas: [{ numero: -1, assunto: "x" }, { numero: 2, assunto: 3 }, { numero: 4, assunto: "ok" }, { numero: 4, assunto: "dup" }], geral: "javascript:alert(1)" }))).toEqual({
      abas: [{ numero: 4, assunto: "ok" }],
      geral: "/atendimento",
    });
  });

  it("rótulo da primeira aba conforme a seção", () => {
    expect(rotuloGeral("/atendimento")).toBe("Início");
    expect(rotuloGeral("/atendimento/tickets?visao=1")).toBe("Tickets");
    expect(rotuloGeral("/atendimento/pessoas?tipo=AGENTE")).toBe("Configurações");
    expect(rotuloGeral("/atendimento/dashboard")).toBe("Dashboard");
    expect(rotuloGeral("/atendimento/agendamentos")).toBe("Agendamentos");
  });
});
