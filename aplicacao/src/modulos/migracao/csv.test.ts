import { describe, expect, it } from "vitest";
import { lerCsv, registrosCsv } from "./csv";

describe("lerCsv", () => {
  it("separa por ponto e vírgula e respeita aspas, aspas escapadas e quebra de linha no campo", () => {
    const texto = 'a;b;c\r\n1;"dois; e meio";3\n"linha\nquebrada";"diz ""oi""";\n';
    expect(lerCsv(texto)).toEqual([
      ["a", "b", "c"],
      ["1", "dois; e meio", "3"],
      ["linha\nquebrada", 'diz "oi"', ""],
    ]);
  });

  it("ignora o BOM e aceita arquivo sem quebra de linha no fim", () => {
    expect(lerCsv("﻿x;y\n1;2")).toEqual([
      ["x", "y"],
      ["1", "2"],
    ]);
  });
});

describe("registrosCsv", () => {
  it("usa o cabeçalho, fica com a primeira coluna repetida, completa células ausentes e pula linhas vazias", () => {
    const linhas = lerCsv("Nome;Extra;Extra;Fim\n Ana ;1;2\n;;;\n");
    expect(registrosCsv(linhas)).toEqual([{ Nome: "Ana", Extra: "1", Fim: "" }]);
  });

  it("planilha vazia não tem registros", () => {
    expect(registrosCsv([])).toEqual([]);
  });
});
