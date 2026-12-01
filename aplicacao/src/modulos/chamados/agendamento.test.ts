import { describe, expect, it } from "vitest";
import {
  deCampoLocal,
  diaEmBrasilia,
  fimDeAmanha,
  nivelDoAgendamento,
  paraCampoLocal,
  problemaDoAgendamento,
  rotuloDoAgendamento,
} from "./agendamento";

// Brasília é UTC-3 o ano todo (sem horário de verão desde 2019). 02/12/2026 14:00 em Brasília = 17:00 UTC.
const em = (iso: string) => new Date(iso);
const AGORA = em("2026-12-02T17:00:00Z"); // quarta, 02/12/2026, 14:00 em Brasília

describe("campo de data e hora (hora de Brasília)", () => {
  it("converte para o instante certo e de volta", () => {
    expect(deCampoLocal("2026-12-02T14:00")?.toISOString()).toBe("2026-12-02T17:00:00.000Z");
    expect(paraCampoLocal(em("2026-12-02T17:00:00Z"))).toBe("2026-12-02T14:00");
    // virada de dia: 23:30 em Brasília já é o dia seguinte em UTC
    expect(deCampoLocal("2026-12-02T23:30")?.toISOString()).toBe("2026-12-03T02:30:00.000Z");
    expect(paraCampoLocal(em("2026-12-03T02:30:00Z"))).toBe("2026-12-02T23:30");
  });

  it("recusa formato errado e data que não existe", () => {
    for (const ruim of ["", "2026-12-02", "02/12/2026 14:00", "2026-12-02T14:00:00", "2026-13-01T10:00", "2026-02-30T10:00", "2026-12-02T25:00", "lixo"]) {
      expect(deCampoLocal(ruim)).toBeNull();
    }
  });

  it("o dia é o de Brasília, não o de UTC", () => {
    expect(diaEmBrasilia(em("2026-12-03T02:30:00Z"))).toBe("2026-12-02");
    expect(diaEmBrasilia(em("2026-12-03T03:00:00Z"))).toBe("2026-12-03");
  });
});

describe("nível do agendamento", () => {
  it("futuro no mesmo dia é hoje; outro dia é futuro", () => {
    expect(nivelDoAgendamento(em("2026-12-02T20:30:00Z"), AGORA)).toBe("hoje");
    expect(nivelDoAgendamento(em("2026-12-03T12:00:00Z"), AGORA)).toBe("futuro");
  });

  it("na hora e até 15 minutos depois é agora; depois disso é atrasado", () => {
    expect(nivelDoAgendamento(AGORA, AGORA)).toBe("agora");
    expect(nivelDoAgendamento(em("2026-12-02T16:45:00Z"), AGORA)).toBe("agora");
    expect(nivelDoAgendamento(em("2026-12-02T16:44:59Z"), AGORA)).toBe("atrasado");
    expect(nivelDoAgendamento(em("2026-11-30T12:00:00Z"), AGORA)).toBe("atrasado");
  });
});

describe("texto do agendamento", () => {
  it("escreve o horário em cada caso", () => {
    expect(rotuloDoAgendamento(AGORA, AGORA)).toBe("Agora · 14:00");
    expect(rotuloDoAgendamento(em("2026-12-02T15:30:00Z"), AGORA)).toBe("Atrasado · 12:30");
    expect(rotuloDoAgendamento(em("2026-12-01T15:30:00Z"), AGORA)).toBe("Atrasado · 01/12 12:30");
    expect(rotuloDoAgendamento(em("2026-12-02T20:30:00Z"), AGORA)).toBe("Hoje, 17:30");
    expect(rotuloDoAgendamento(em("2026-12-03T12:00:00Z"), AGORA)).toBe("Amanhã, 09:00");
    expect(rotuloDoAgendamento(em("2026-12-07T17:00:00Z"), AGORA)).toBe("Seg 07/12, 14:00");
  });

  it("amanhã e virada de mês", () => {
    const fim = em("2026-12-31T20:00:00Z"); // quinta, 31/12, 17:00 em Brasília
    expect(rotuloDoAgendamento(em("2027-01-01T12:00:00Z"), fim)).toBe("Amanhã, 09:00");
  });
});

describe("limites", () => {
  it("o sino lembra até o fim de amanhã", () => {
    expect(fimDeAmanha(AGORA).toISOString()).toBe("2026-12-04T02:59:59.999Z"); // 03/12 23:59:59,999 em Brasília
  });

  it("não aceita passado nem mais de um ano à frente", () => {
    expect(problemaDoAgendamento(em("2026-12-02T16:00:00Z"), AGORA)).toMatch(/ainda não passaram/);
    expect(problemaDoAgendamento(em("2026-12-02T16:59:30Z"), AGORA)).toBeNull(); // folga de 1 minuto
    expect(problemaDoAgendamento(em("2026-12-03T12:00:00Z"), AGORA)).toBeNull();
    expect(problemaDoAgendamento(em("2028-01-01T12:00:00Z"), AGORA)).toMatch(/um ano/);
    expect(problemaDoAgendamento(new Date(Number.NaN), AGORA)).toMatch(/inválidas/);
  });
});
