import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { banco } from "@/lib/banco";
import { ErroValidacao } from "@/lib/erros";
import { inicializarFabrica } from "@/modulos/acesso/inicializacao";
import { carregarPessoaLogada } from "@/modulos/acesso/sessao";
import { criarRegra } from "@/modulos/configuracoes/servico";
import { completarCnpj } from "@/modulos/documentos/cnpj-cpf";
import { atualizarPerfil, criarPerfil, type DadosPerfil, excluirPerfil } from "./perfis";
import { ErroPermissao } from "./regras";

const perfis = new Map<string, string>();
beforeAll(async () => {
  await inicializarFabrica(banco, undefined);
  for (const p of await banco.perfilAcesso.findMany()) perfis.set(p.nome, p.id);
});
afterAll(() => banco.$disconnect());

async function agente(perfilId: string) {
  const p = await banco.pessoa.create({
    data: { nome: "Agente", email: `a-${randomUUID()}@teste.exemplo`, tipo: "AGENTE", perfilAcessoId: perfilId, situacaoAcesso: "ATIVA" },
  });
  return (await carregarPessoaLogada(p.id))!;
}

/** Perfil de teste com as permissões dadas, mais perfis.gerenciar. */
async function gestorDePerfis(chaves: string[]) {
  const perfil = await banco.perfilAcesso.create({
    data: { nome: `Gestor ${randomUUID()}`, tipo: "AGENTE", permissoes: { create: [...new Set(["perfis.gerenciar", ...chaves])].map((chave) => ({ chave })) } },
  });
  return agente(perfil.id);
}

const dados = (o: Partial<DadosPerfil> = {}): DadosPerfil => ({
  nome: `Perfil ${randomUUID()}`,
  descricao: null,
  tipo: "AGENTE",
  escopoChamadosCliente: null,
  padrao: false,
  chaves: [],
  ...o,
});

describe("perfis (critérios 7, 8 e 9)", () => {
  it("só quem tem perfis.gerenciar cria perfil (proteção 1)", async () => {
    const n2 = await agente(perfis.get("Suporte – N2")!);
    await expect(criarPerfil(n2, dados())).rejects.toThrow(ErroPermissao);
  });

  it("ninguém concede permissão que não possui (proteção 2)", async () => {
    const autor = await gestorDePerfis(["pessoas.ver"]);
    await expect(criarPerfil(autor, dados({ chaves: ["pessoas.ver", "pessoas.excluir"] }))).rejects.toThrow(ErroPermissao);
    const id = await criarPerfil(autor, dados({ chaves: ["pessoas.ver"] }));
    await expect(atualizarPerfil(autor, id, dados({ chaves: ["pessoas.ver", "relatorios.ver"] }))).rejects.toThrow(ErroPermissao);
  });

  it("ninguém edita o próprio perfil nem um perfil com permissões que não tem (proteção 3)", async () => {
    const autor = await gestorDePerfis(["pessoas.ver"]);
    await expect(atualizarPerfil(autor, autor.perfilAcessoId!, dados({ chaves: ["perfis.gerenciar"] }))).rejects.toThrow(ErroPermissao);
    await expect(atualizarPerfil(autor, perfis.get("Suporte – N2")!, dados())).rejects.toThrow(ErroPermissao);
  });

  it("Administradores não pode ser editado nem excluído (proteção 5, critério 8)", async () => {
    const admin = await agente(perfis.get("Administradores")!);
    await expect(atualizarPerfil(admin, perfis.get("Administradores")!, dados())).rejects.toThrow(ErroPermissao);
    await expect(excluirPerfil(admin, perfis.get("Administradores")!)).rejects.toThrow(ErroPermissao);
  });

  it("perfil em uso não é excluído (proteção 6)", async () => {
    const admin = await agente(perfis.get("Administradores")!);
    const id = await criarPerfil(admin, dados({ chaves: ["pessoas.ver"] }));
    const pessoa = await agente(id);
    await expect(excluirPerfil(admin, id)).rejects.toThrow(ErroValidacao);
    await banco.pessoa.update({ where: { id: pessoa.id }, data: { perfilAcessoId: perfis.get("Suporte – N1") } });
    await excluirPerfil(admin, id);
    expect(await banco.perfilAcesso.findUnique({ where: { id } })).toBeNull();
  });

  it("perfil usado por regra de associação também não é excluído", async () => {
    const admin = await agente(perfis.get("Administradores")!);
    const id = await criarPerfil(admin, dados({ tipo: "CLIENTE", escopoChamadosCliente: "PROPRIOS" }));
    const org = await banco.organizacao.create({
      data: { tipo: "EMPRESA", nomeFantasia: "Org Regra", razaoSocial: "Org Regra Ltda", cnpjCpf: completarCnpj(String(Math.floor(Math.random() * 1e8)).padStart(8, "0") + "0003") },
    });
    await criarRegra(admin, { dominio: `${randomUUID().slice(0, 8)}.exemplo`, organizacaoId: org.id, perfilAcessoId: id, classificacaoId: null });
    await expect(excluirPerfil(admin, id)).rejects.toThrow(ErroValidacao);
  });

  it("perfil de cliente não recebe permissão de agente (proteção 7)", async () => {
    const admin = await agente(perfis.get("Administradores")!);
    await expect(criarPerfil(admin, dados({ tipo: "CLIENTE", escopoChamadosCliente: "PROPRIOS", chaves: ["pessoas.ver"] }))).rejects.toThrow(ErroPermissao);
  });

  it("criar, alterar e excluir perfil ficam no histórico, que sobrevive à exclusão (critério 9)", async () => {
    const admin = await agente(perfis.get("Administradores")!);
    const id = await criarPerfil(admin, dados({ chaves: ["pessoas.ver"] }));
    await atualizarPerfil(admin, id, dados({ chaves: ["pessoas.ver", "organizacoes.ver"] }));
    await excluirPerfil(admin, id);
    const eventos = await banco.historicoAcesso.findMany({ where: { perfilAlvoId: id }, orderBy: { criadoEm: "asc" } });
    expect(eventos.map((e) => e.evento)).toEqual(["PERFIL_CRIADO", "PERFIL_ALTERADO", "PERFIL_EXCLUIDO"]);
    expect(eventos[1].antes).toMatchObject({ chaves: ["pessoas.ver"] });
    expect(eventos[1].depois).toMatchObject({ chaves: ["organizacoes.ver", "pessoas.ver"] });
  });

  it("regra de associação só aceita perfil de cliente", async () => {
    const admin = await agente(perfis.get("Administradores")!);
    const org = await banco.organizacao.findFirstOrThrow({ where: { tipo: "EMPRESA", excluidoEm: null } });
    await expect(
      criarRegra(admin, { dominio: `${randomUUID().slice(0, 8)}.exemplo`, organizacaoId: org.id, perfilAcessoId: perfis.get("Suporte – N1")!, classificacaoId: null }),
    ).rejects.toThrow(ErroValidacao);
  });
});
