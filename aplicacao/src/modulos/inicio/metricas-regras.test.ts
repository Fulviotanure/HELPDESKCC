import { describe, expect, it } from "vitest";
import { atingiu, diaEmBrasilia, formatarMinutos, inicioDaSemana, inicioDoDia, inicioDoMes, minutosEntre, prazoPrimeiraResposta, satisfacao } from "./metricas-regras";

describe("primeira resposta na fila N1", () => {
  it("até 7 minutos está no prazo; acima, fora", () => {
    expect(prazoPrimeiraResposta(0)).toBe("NO_PRAZO");
    expect(prazoPrimeiraResposta(7)).toBe("NO_PRAZO");
    expect(prazoPrimeiraResposta(8)).toBe("FORA_DO_PRAZO");
  });
  it("conta minutos inteiros e nunca negativos", () => {
    expect(minutosEntre(new Date("2026-12-02T10:00:00Z"), new Date("2026-12-02T10:07:59Z"))).toBe(7);
    expect(minutosEntre(new Date("2026-12-02T10:00:00Z"), new Date("2026-12-02T09:00:00Z"))).toBe(0);
  });
  it("formata minutos", () => {
    expect(formatarMinutos(7)).toBe("7 min");
    expect(formatarMinutos(65)).toBe("1 h 05 min");
  });
});

describe("períodos no horário de Brasília", () => {
  it("o dia começa às 03:00 UTC", () => {
    expect(inicioDoDia(new Date("2026-12-02T02:59:00Z")).toISOString()).toBe("2026-12-01T03:00:00.000Z");
    expect(inicioDoDia(new Date("2026-12-02T03:00:00Z")).toISOString()).toBe("2026-12-02T03:00:00.000Z");
  });
  it("a semana começa na segunda-feira (02/12/2026 é quarta)", () => {
    expect(inicioDaSemana(new Date("2026-12-02T15:00:00Z")).toISOString()).toBe("2026-11-30T03:00:00.000Z");
    // domingo 06/12 ainda é a mesma semana
    expect(inicioDaSemana(new Date("2026-12-06T20:00:00Z")).toISOString()).toBe("2026-11-30T03:00:00.000Z");
    // segunda 07/12 à 01:00 em Brasília (04:00 UTC) já é a semana nova
    expect(inicioDaSemana(new Date("2026-12-07T04:00:00Z")).toISOString()).toBe("2026-12-07T03:00:00.000Z");
  });
  it("o mês começa no dia 1 às 03:00 UTC", () => {
    expect(inicioDoMes(new Date("2026-12-02T15:00:00Z")).toISOString()).toBe("2026-12-01T03:00:00.000Z");
    expect(inicioDoMes(new Date("2026-12-01T02:00:00Z")).toISOString()).toBe("2026-11-01T03:00:00.000Z");
  });
  it("a data de Brasília", () => {
    expect(diaEmBrasilia(new Date("2026-12-02T02:00:00Z"))).toBe("2026-12-01");
  });
});

describe("CSAT e NPS", () => {
  it("sem avaliações não há valor", () => {
    expect(satisfacao([])).toEqual({ avaliados: 0, csat: null, nps: null });
    expect(atingiu(null, 95)).toBeNull();
  });
  it("CSAT é a % de notas 7 a 10; NPS, % de 9 e 10 menos % de 0 a 6", () => {
    // 10, 9, 8, 6 -> CSAT 3/4 = 75; NPS 2/4 - 1/4 = 25
    expect(satisfacao([10, 9, 8, 6])).toEqual({ avaliados: 4, csat: 75, nps: 25 });
    expect(satisfacao([10, 10])).toEqual({ avaliados: 2, csat: 100, nps: 100 });
    expect(satisfacao([0, 3])).toEqual({ avaliados: 2, csat: 0, nps: -100 });
  });
  it("meta atingida quando é igual ou maior", () => {
    expect(atingiu(95, 95)).toBe(true);
    expect(atingiu(94, 95)).toBe(false);
  });
});
