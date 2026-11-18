import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { banco } from "@/lib/banco";
import { TODAS_PERMISSOES } from "@/modulos/permissoes/catalogo";
import { inicializarFabrica } from "./inicializacao";

afterAll(() => banco.$disconnect());

const emailUnico = () => `adm-${randomUUID()}@teste.exemplo`;

describe("inicialização (critério 18)", () => {
  it("cria o administrador inicial uma única vez, ativo e no perfil Administradores", async () => {
    const email = emailUnico();
    const primeira = await inicializarFabrica(banco, email.toUpperCase());
    const segunda = await inicializarFabrica(banco, email);
    expect(primeira.administradorCriado).toBe(true);
    expect(segunda.administradorCriado).toBe(false);

    const pessoas = await banco.pessoa.findMany({ where: { email }, include: { perfilAcesso: true } });
    expect(pessoas).toHaveLength(1);
    expect(pessoas[0].situacaoAcesso).toBe("ATIVA");
    expect(pessoas[0].tipo).toBe("AGENTE");
    expect(pessoas[0].perfilAcesso?.nome).toBe("Administradores");
  });

  it("não altera quem já existe com o mesmo e-mail", async () => {
    await inicializarFabrica(banco, undefined);
    const clientes = await banco.perfilAcesso.findUniqueOrThrow({ where: { nome: "Clientes" } });
    const email = emailUnico();
    await banco.pessoa.create({
      data: { nome: "Já existia", email, tipo: "CLIENTE", perfilAcessoId: clientes.id, situacaoAcesso: "BLOQUEADA" },
    });
    const resultado = await inicializarFabrica(banco, email);
    const pessoa = await banco.pessoa.findUniqueOrThrow({ where: { email } });
    expect(resultado.administradorCriado).toBe(false);
    expect(pessoa.tipo).toBe("CLIENTE");
    expect(pessoa.situacaoAcesso).toBe("BLOQUEADA");
    expect(pessoa.perfilAcessoId).toBe(clientes.id);
  });

  it("Administradores sempre tem o catálogo inteiro", async () => {
    await inicializarFabrica(banco, undefined);
    const adm = await banco.perfilAcesso.findUniqueOrThrow({
      where: { nome: "Administradores" },
      include: { permissoes: true },
    });
    expect(adm.permissoes.map((p) => p.chave).sort()).toEqual([...TODAS_PERMISSOES].sort());
  });
});

describe("regras do banco", () => {
  it("histórico de acesso não aceita alteração nem exclusão (critério 9)", async () => {
    const registro = await banco.historicoAcesso.create({ data: { evento: "PERFIL_ALTERADO", depois: { teste: true } } });
    await expect(
      banco.historicoAcesso.update({ where: { id: registro.id }, data: { depois: { adulterado: true } } }),
    ).rejects.toThrow();
    await expect(banco.historicoAcesso.delete({ where: { id: registro.id } })).rejects.toThrow();
  });

  it("pessoa ativa sem perfil é recusada pelo banco", async () => {
    await expect(
      banco.pessoa.create({ data: { nome: "Sem perfil", email: emailUnico(), situacaoAcesso: "ATIVA" } }),
    ).rejects.toThrow();
  });

  it("e-mail com maiúscula é recusado pelo banco", async () => {
    await expect(
      banco.pessoa.create({ data: { nome: "Maiúscula", email: `X${emailUnico()}`, situacaoAcesso: "PRIMEIRO_ACESSO" } }),
    ).rejects.toThrow();
  });
});
