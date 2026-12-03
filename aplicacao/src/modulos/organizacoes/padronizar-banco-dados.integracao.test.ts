// D-082: padronização do DB das empresas (prévia não grava; empresa dos agentes e excluídas ficam de fora).
import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { banco } from "@/lib/banco";
import { completarCnpj } from "@/modulos/documentos/cnpj-cpf";
import { padronizarBancoDados } from "./padronizar-banco-dados";

const empresa = (nomeFantasia: string, extra: object = {}) =>
  banco.organizacao.create({
    data: {
      tipo: "EMPRESA",
      nomeFantasia,
      razaoSocial: `${nomeFantasia} Ltda`,
      cnpjCpf: completarCnpj(String(Math.floor(Math.random() * 1e8)).padStart(8, "0") + "0001"),
      ...extra,
    },
  });

afterAll(() => banco.$disconnect());

describe("padronizarBancoDados", () => {
  it("prévia calcula cont_ + primeira palavra sem gravar; excluída fica de fora", async () => {
    const marca = `Zeta${randomUUID().slice(0, 6).replace(/-/g, "")}`;
    const viva = await empresa(`${marca} Contabilidade Ltda`, { bancoDados: "valor_antigo" });
    const excluida = await empresa(`${marca}x Assessoria`, { excluidoEm: new Date() });
    try {
      const linhas = await padronizarBancoDados({ gravar: false });
      const minha = linhas.find((l) => l.id === viva.id);
      expect(minha).toMatchObject({ antes: "valor_antigo", depois: `cont_${marca.toLowerCase()}` });
      expect(linhas.some((l) => l.id === excluida.id)).toBe(false);
      expect((await banco.organizacao.findUniqueOrThrow({ where: { id: viva.id } })).bancoDados).toBe("valor_antigo");
      const agentes = await banco.organizacao.findFirst({ where: { empresaDosAgentes: true }, select: { id: true } });
      if (agentes) expect(linhas.some((l) => l.id === agentes.id)).toBe(false);
    } finally {
      await banco.organizacao.deleteMany({ where: { id: { in: [viva.id, excluida.id] } } });
    }
  });
});
