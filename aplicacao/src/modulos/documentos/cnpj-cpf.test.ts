import { describe, expect, it } from "vitest";
import {
  cnpjValido,
  completarCnpj,
  cpfValido,
  documentoValido,
  formatarDocumento,
  normalizarDocumento,
} from "./cnpj-cpf";

describe("CNPJ e CPF (critério 11)", () => {
  it("aceita CNPJ numérico com ou sem pontuação", () => {
    expect(cnpjValido("11.222.333/0001-81")).toBe(true);
    expect(cnpjValido("11222333000181")).toBe(true);
  });

  it("aceita CNPJ alfanumérico (exemplo oficial da Receita)", () => {
    expect(cnpjValido("12.ABC.345/01DE-35")).toBe(true);
    expect(cnpjValido("12abc34501de35")).toBe(true);
  });

  it("recusa dígito verificador errado, repetição e tamanho errado", () => {
    expect(cnpjValido("11.222.333/0001-82")).toBe(false);
    expect(cnpjValido("12.ABC.345/01DE-36")).toBe(false);
    expect(cnpjValido("00000000000000")).toBe(false);
    expect(cnpjValido("1122233300018")).toBe(false);
    expect(cnpjValido("12ABC34501DEAB")).toBe(false);
  });

  it("valida CPF", () => {
    expect(cpfValido("529.982.247-25")).toBe(true);
    expect(cpfValido("529.982.247-24")).toBe(false);
    expect(cpfValido("111.111.111-11")).toBe(false);
  });

  it("documentoValido normaliza e escolhe pelo tamanho", () => {
    expect(documentoValido("11.222.333/0001-81")).toBe("11222333000181");
    expect(documentoValido("529.982.247-25")).toBe("52998224725");
    expect(documentoValido("123")).toBeNull();
  });

  it("formata e completa", () => {
    expect(formatarDocumento("11222333000181")).toBe("11.222.333/0001-81");
    expect(formatarDocumento("52998224725")).toBe("529.982.247-25");
    expect(normalizarDocumento(" 12.abc.345/01de-35 ")).toBe("12ABC34501DE35");
    expect(completarCnpj("112223330001")).toBe("11222333000181");
  });
});
