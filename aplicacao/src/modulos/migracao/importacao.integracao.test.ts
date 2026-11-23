import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { banco } from "@/lib/banco";
import { inicializarFabrica } from "@/modulos/acesso/inicializacao";
import type { AgenteMovidesk } from "./agentes";
import { importarAgentes } from "./importacao";

beforeAll(() => inicializarFabrica(banco, undefined));
afterAll(() => banco.$disconnect());

function agente(campos: Partial<AgenteMovidesk> = {}): AgenteMovidesk {
  return {
    registro: 1,
    nome: "Agente Importado",
    email: `imp-${randomUUID()}@conciliadorcontabil.com.br`,
    perfil: "Suporte – N1",
    equipes: ["Suporte – N1", "Treinadores"],
    ativo: true,
    cargo: null,
    codigoReferencia: "999",
    codigoReferenciaAdicional: null,
    fusoHorario: null,
    ...campos,
  };
}

describe("importarAgentes", () => {
  it("cria ativo SEM_ACESSO e inativo BLOQUEADA, com equipes, empresa dos agentes e histórico", async () => {
    const ativo = agente();
    const inativo = agente({ ativo: false, equipes: ["Equipe Que Não Existe"] });
    const r = await importarAgentes([ativo, inativo]);
    expect(r).toEqual({ criados: 2, jaExistiam: 0, bloqueados: 1, equipesNaoEncontradas: { "Equipe Que Não Existe": 1 } });

    const p = await banco.pessoa.findUniqueOrThrow({
      where: { email: ativo.email },
      include: { perfilAcesso: true, equipes: { include: { equipe: true } }, vinculos: true, historicoComoAlvo: true },
    });
    expect(p).toMatchObject({ tipo: "AGENTE", situacaoAcesso: "SEM_ACESSO", codigoReferencia: "999", fusoHorario: "America/Sao_Paulo" });
    expect(p.perfilAcesso?.nome).toBe("Suporte – N1");
    expect(p.equipes.map((e) => e.equipe.nome).sort()).toEqual(["Suporte – N1", "Treinadores"]);
    const empresa = await banco.organizacao.findFirst({ where: { empresaDosAgentes: true, excluidoEm: null } });
    expect(p.vinculos.map((v) => v.organizacaoId)).toEqual(empresa ? [empresa.id] : []);
    expect(p.historicoComoAlvo).toHaveLength(1);
    expect(p.historicoComoAlvo[0]).toMatchObject({ evento: "PESSOA_PERFIL_ALTERADO", autorId: null });
    expect(p.historicoComoAlvo[0].depois).toMatchObject({ origem: "importacao_movidesk" });

    const b = await banco.pessoa.findUniqueOrThrow({ where: { email: inativo.email }, include: { equipes: true } });
    expect(b.situacaoAcesso).toBe("BLOQUEADA");
    expect(b.equipes).toEqual([]);
  });

  it("rodar de novo não duplica nem altera quem já existe (inclusive excluído)", async () => {
    const a = agente();
    await importarAgentes([a]);
    const existente = await banco.pessoa.update({
      where: { email: a.email },
      data: { nome: "Nome Alterado Depois", situacaoAcesso: "ATIVA", excluidoEm: new Date() },
    });

    const r = await importarAgentes([a, { ...a, perfil: "Administradores" }]);
    expect(r).toMatchObject({ criados: 0, jaExistiam: 2 });
    const depois = await banco.pessoa.findUniqueOrThrow({ where: { email: a.email } });
    expect(depois).toMatchObject({ nome: "Nome Alterado Depois", situacaoAcesso: "ATIVA", perfilAcessoId: existente.perfilAcessoId });
    expect(await banco.pessoa.count({ where: { email: a.email } })).toBe(1);
  });
});
