import { describe, expect, it } from "vitest";
import { formatarDataHora, tempoRelativo } from "./datas";

describe("datas na tela", () => {
  const agora = new Date("2026-11-19T15:00:00Z");
  it("tempo relativo", () => {
    expect(tempoRelativo(new Date("2026-11-19T14:59:30Z"), agora)).toBe("agora");
    expect(tempoRelativo(new Date("2026-11-19T14:55:00Z"), agora)).toBe("há 5 min");
    expect(tempoRelativo(new Date("2026-11-19T12:00:00Z"), agora)).toBe("há 3 h");
    expect(tempoRelativo(new Date("2026-11-18T15:00:00Z"), agora)).toBe("há 1 dia");
    expect(tempoRelativo(new Date("2026-09-01T15:00:00Z"), agora)).toBe("01/09/2026");
    expect(tempoRelativo(null, agora)).toBe("—");
  });

  it("data e hora no fuso de Brasília", () => {
    expect(formatarDataHora(new Date("2026-11-19T15:00:00Z"))).toBe("19/11/2026, 12:00");
  });
});
