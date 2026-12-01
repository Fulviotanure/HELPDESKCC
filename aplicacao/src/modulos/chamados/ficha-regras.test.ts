import { describe, expect, it } from "vitest";
import { FILTROS_TICKETS, lerFiltroTickets, STATUS_DO_FILTRO } from "./ficha-regras";
import { STATUS, statusAberto } from "./regras";

describe("filtro dos tickets na ficha da pessoa e da empresa (D-061, D-073)", () => {
  it("aceita só os três filtros e cai em Todos para qualquer outro valor", () => {
    for (const f of FILTROS_TICKETS) expect(lerFiltroTickets(f)).toBe(f);
    for (const ruim of [undefined, null, "", "ABERTOS", "fechados", ["abertos"], 3, "abertos "]) expect(lerFiltroTickets(ruim)).toBe("todos");
  });

  it("abertos e concluídos dividem os seis status sem sobra nem repetição", () => {
    const juntos = [...STATUS_DO_FILTRO.abertos, ...STATUS_DO_FILTRO.concluidos];
    expect([...juntos].sort()).toEqual([...STATUS].sort());
    expect(new Set(juntos).size).toBe(STATUS.length);
  });

  it("abertos é o mesmo conjunto de statusAberto", () => {
    for (const s of STATUS) expect(STATUS_DO_FILTRO.abertos.includes(s)).toBe(statusAberto(s));
  });
});
