// Não existe departamento (D-075): fluxo empresa, pessoa, chamado.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { banco } from "@/lib/banco";
import { inicializarFabrica } from "@/modulos/acesso/inicializacao";
import { GRUPOS_PERMISSAO, TODAS_PERMISSOES } from "@/modulos/permissoes/catalogo";
import { PERFIS_DE_FABRICA } from "@/modulos/permissoes/fabrica";

beforeAll(() => inicializarFabrica(banco, undefined));
afterAll(() => banco.$disconnect());

describe("sem departamentos", () => {
  it("o catálogo e os perfis de fábrica não têm permissão de departamento, e nenhum perfil do banco tem", async () => {
    expect(GRUPOS_PERMISSAO.map((g) => g.grupo)).not.toContain("Departamentos");
    expect(TODAS_PERMISSOES.filter((c) => c.startsWith("departamentos."))).toEqual([]);
    expect(PERFIS_DE_FABRICA.flatMap((p) => p.permissoes).filter((c) => c.startsWith("departamentos."))).toEqual([]);
    expect(await banco.permissaoPerfil.count({ where: { chave: { startsWith: "departamentos." } } })).toBe(0);
  });

  it("o banco recusa departamento ativo; só linha antiga, já excluída, é aceita", async () => {
    const empresa = await banco.organizacao.create({ data: { tipo: "EMPRESA", nomeFantasia: `Empresa sem depto ${randomUUID().slice(0, 6)}`, razaoSocial: "Empresa Ltda" } });
    // Com a empresa pai, a regra antiga (organizacao_tipo_coerente) fica satisfeita e só a nova pode recusar.
    const dados = { tipo: "DEPARTAMENTO" as const, nomeFantasia: `Departamento ${randomUUID().slice(0, 6)}`, organizacaoPaiId: empresa.id };
    await expect(banco.organizacao.create({ data: dados })).rejects.toThrow(/organizacao_sem_departamento_ativo/);
    await expect(banco.organizacao.create({ data: { ...dados, excluidoEm: new Date() } })).resolves.toBeTruthy();
  });

  it("nenhum departamento ativo existe no banco", async () => {
    expect(await banco.organizacao.count({ where: { tipo: "DEPARTAMENTO", excluidoEm: null } })).toBe(0);
  });
});
