import { describe, expect, it } from "vitest";
import { abrirAba, ESTADO_INICIAL_PORTAL, fecharAba, lerEstadoPortal, numeroDaRotaPortal, registrarGeralPortal, rotuloGeralPortal } from "./abas-portal";

describe("abas do portal", () => {
  it("reconhece só a página de um chamado", () => {
    expect(numeroDaRotaPortal("/portal/chamados/65")).toBe(65);
    expect(numeroDaRotaPortal("/portal/chamados/novo")).toBeNull();
    expect(numeroDaRotaPortal("/portal/chamados")).toBeNull();
    expect(numeroDaRotaPortal("/atendimento/tickets/65")).toBeNull();
  });
  it("guarda a página geral, sem chamado e sem sair do portal", () => {
    expect(registrarGeralPortal(ESTADO_INICIAL_PORTAL, "/portal/chamados?filtro=x").geral).toBe("/portal/chamados?filtro=x");
    expect(registrarGeralPortal(ESTADO_INICIAL_PORTAL, "/portal/chamados/65")).toBe(ESTADO_INICIAL_PORTAL);
    expect(registrarGeralPortal(ESTADO_INICIAL_PORTAL, "/atendimento")).toBe(ESTADO_INICIAL_PORTAL);
  });
  it("abre e fecha abas de chamado", () => {
    const e = abrirAba(abrirAba(ESTADO_INICIAL_PORTAL, 1, "A"), 2, "B");
    expect(e.abas.map((a) => a.numero)).toEqual([1, 2]);
    expect(fecharAba(e, 1).vizinha).toBe(2);
  });
  it("estado estranho vira o inicial e geral de fora do portal é descartada", () => {
    expect(lerEstadoPortal("lixo")).toEqual(ESTADO_INICIAL_PORTAL);
    expect(lerEstadoPortal(JSON.stringify({ abas: [], geral: "/atendimento" })).geral).toBe("/portal");
  });
  it("nomeia a primeira aba", () => {
    expect(rotuloGeralPortal("/portal").rotulo).toBe("Início");
    expect(rotuloGeralPortal("/portal/chamados?x=1").rotulo).toBe("Meus chamados");
    expect(rotuloGeralPortal("/portal/chamados/novo").rotulo).toBe("Abrir chamado");
    expect(rotuloGeralPortal("/portal/empresa").rotulo).toBe("Empresa");
    expect(rotuloGeralPortal("/portal/pessoas").rotulo).toBe("Pessoas");
  });
});
