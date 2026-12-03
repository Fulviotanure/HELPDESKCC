// Empresa e pessoas do Cliente admin no portal (D-092): só o gestor, só a própria empresa, funcionário entra como cliente comum.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { banco } from "@/lib/banco";
import { ErroValidacao } from "@/lib/erros";
import { inicializarFabrica } from "@/modulos/acesso/inicializacao";
import { escolherVisaoDoPortal } from "@/modulos/chamados/cliente";
import { completarCnpj } from "@/modulos/documentos/cnpj-cpf";
import { ErroPermissao } from "@/modulos/permissoes/regras";
import { atualizarEmpresaDoGestor, cadastrarFuncionario, desvincularFuncionario, listarPessoasDaEmpresa, obterEmpresaDoGestor } from "./empresa-gestor";

const perfis = new Map<string, string>();
const sufixo = () => randomUUID().slice(0, 6);
const form = (campos: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) f.set(k, v);
  return f;
};

interface Empresa {
  orgId: string;
  gestor: string;
  comum: string;
}
let A: Empresa;
let B: Empresa;
let agenteId = "";

async function pessoa(orgId: string, gestor: boolean) {
  return (
    await banco.pessoa.create({
      data: {
        nome: `Pessoa gestor ${sufixo()}`,
        email: `pg-${randomUUID()}@cliente.exemplo`,
        tipo: "CLIENTE",
        perfilAcessoId: perfis.get(gestor ? "Clientes Gestores" : "Clientes")!,
        situacaoAcesso: "ATIVA",
        vinculos: { create: { organizacaoId: orgId, gestor } },
      },
    })
  ).id;
}

async function empresa(): Promise<Empresa> {
  const org = await banco.organizacao.create({
    data: {
      tipo: "EMPRESA",
      nomeFantasia: `Empresa gestor ${sufixo()}`,
      razaoSocial: "Empresa Gestor Ltda",
      cnpjCpf: completarCnpj(String(Math.floor(Math.random() * 1e8)).padStart(8, "0") + "0001"),
      observacoesInternas: "NOTA_INTERNA_SECRETA",
    },
  });
  return { orgId: org.id, gestor: await pessoa(org.id, true), comum: await pessoa(org.id, false) };
}

beforeAll(async () => {
  await inicializarFabrica(banco, undefined);
  for (const p of await banco.perfilAcesso.findMany()) perfis.set(p.nome, p.id);
  A = await empresa();
  B = await empresa();
  agenteId = (
    await banco.pessoa.create({
      data: { nome: `Agente gestor ${sufixo()}`, email: `ag-${randomUUID()}@conciliadorcontabil.com.br`, tipo: "AGENTE", perfilAcessoId: perfis.get("Suporte – N1")!, situacaoAcesso: "ATIVA" },
    })
  ).id;
});
afterAll(() => banco.$disconnect());

describe("quem pode usar", () => {
  it("cliente comum, agente e quem não existe são recusados em tudo", async () => {
    for (const id of [A.comum, agenteId, randomUUID()]) {
      await expect(obterEmpresaDoGestor(id)).rejects.toBeInstanceOf(ErroPermissao);
      await expect(listarPessoasDaEmpresa(id)).rejects.toBeInstanceOf(ErroPermissao);
      await expect(cadastrarFuncionario(id, form({ nome: "Fulano", email: `x-${sufixo()}@cliente.exemplo` }))).rejects.toBeInstanceOf(ErroPermissao);
      await expect(atualizarEmpresaDoGestor(id, form({ nomeFantasia: "Troca" }))).rejects.toBeInstanceOf(ErroPermissao);
      await expect(desvincularFuncionario(id, A.comum)).rejects.toBeInstanceOf(ErroPermissao);
    }
  });

  it("gestor na visão de Cliente perde os poderes e recupera ao voltar a Cliente admin", async () => {
    await escolherVisaoDoPortal(A.gestor, true);
    await expect(obterEmpresaDoGestor(A.gestor)).rejects.toBeInstanceOf(ErroPermissao);
    await expect(listarPessoasDaEmpresa(A.gestor)).rejects.toBeInstanceOf(ErroPermissao);
    await escolherVisaoDoPortal(A.gestor, false);
    expect((await obterEmpresaDoGestor(A.gestor)).id).toBe(A.orgId);
  });
});

describe("empresa", () => {
  it("devolve só os campos do cliente (sem observações internas)", async () => {
    const e = await obterEmpresaDoGestor(A.gestor);
    expect(e.id).toBe(A.orgId);
    expect(JSON.stringify(e)).not.toContain("NOTA_INTERNA_SECRETA");
  });

  it("edita contato e endereço, não razão social nem CNPJ, e registra o histórico", async () => {
    const antes = await obterEmpresaDoGestor(A.gestor);
    await atualizarEmpresaDoGestor(
      A.gestor,
      form({ nomeFantasia: "Novo Nome Fantasia", emailPrincipal: "contato@cliente.exemplo", telefonePrincipal: "(11) 4000-0000", cep: "01310-100", cidade: "São Paulo", uf: "sp", razaoSocial: "HACK", cnpjCpf: "00000000000000" }),
    );
    const depois = await obterEmpresaDoGestor(A.gestor);
    expect(depois.nomeFantasia).toBe("Novo Nome Fantasia");
    expect(depois.emailPrincipal).toBe("contato@cliente.exemplo");
    expect(depois.uf).toBe("SP");
    expect(depois.razaoSocial).toBe(antes.razaoSocial);
    expect(depois.cnpjCpf).toBe(antes.cnpjCpf);
    const h = await banco.historicoAcesso.findFirst({ where: { evento: "EMPRESA_ALTERADA_PELO_GESTOR", autorId: A.gestor }, orderBy: { criadoEm: "desc" } });
    expect(h).not.toBeNull();
  });

  it("recusa nome vazio e e-mail inválido; salvar sem mudança não gera histórico", async () => {
    await expect(atualizarEmpresaDoGestor(A.gestor, form({ nomeFantasia: "" }))).rejects.toBeInstanceOf(ErroValidacao);
    await expect(atualizarEmpresaDoGestor(A.gestor, form({ nomeFantasia: "Nome", emailPrincipal: "sem-arroba" }))).rejects.toBeInstanceOf(ErroValidacao);
    const e = await obterEmpresaDoGestor(A.gestor);
    const antes = await banco.historicoAcesso.count({ where: { evento: "EMPRESA_ALTERADA_PELO_GESTOR", autorId: A.gestor } });
    await atualizarEmpresaDoGestor(
      A.gestor,
      form({ nomeFantasia: e.nomeFantasia, emailPrincipal: e.emailPrincipal ?? "", telefonePrincipal: e.telefonePrincipal ?? "", cep: e.cep ?? "", cidade: e.cidade ?? "", uf: e.uf ?? "" }),
    );
    expect(await banco.historicoAcesso.count({ where: { evento: "EMPRESA_ALTERADA_PELO_GESTOR", autorId: A.gestor } })).toBe(antes);
  });

  it("não mexe na empresa do outro gestor", async () => {
    const outraAntes = await banco.organizacao.findUniqueOrThrow({ where: { id: B.orgId } });
    await atualizarEmpresaDoGestor(A.gestor, form({ nomeFantasia: "Só da A" }));
    const outraDepois = await banco.organizacao.findUniqueOrThrow({ where: { id: B.orgId } });
    expect(outraDepois.nomeFantasia).toBe(outraAntes.nomeFantasia);
  });
});

describe("funcionários", () => {
  it("cadastra cliente comum sem acesso, vinculado só à empresa do gestor, com histórico", async () => {
    const email = `novo-${sufixo()}@cliente.exemplo`;
    await cadastrarFuncionario(A.gestor, form({ nome: "Funcionária Nova", email: email.toUpperCase(), cargo: "Analista" }));
    const p = await banco.pessoa.findUniqueOrThrow({ where: { email }, include: { vinculos: true, perfilAcesso: true } });
    expect(p.tipo).toBe("CLIENTE");
    expect(p.situacaoAcesso).toBe("SEM_ACESSO");
    expect(p.perfilAcesso?.escopoChamadosCliente).toBe("PROPRIOS");
    expect(p.vinculos).toHaveLength(1);
    expect(p.vinculos[0]).toMatchObject({ organizacaoId: A.orgId, gestor: false });
    expect(await banco.historicoAcesso.count({ where: { evento: "PESSOA_CADASTRADA_PELO_GESTOR", pessoaAlvoId: p.id, autorId: A.gestor } })).toBe(1);
    expect((await listarPessoasDaEmpresa(A.gestor)).map((x) => x.id)).toContain(p.id);
    expect((await listarPessoasDaEmpresa(B.gestor)).map((x) => x.id)).not.toContain(p.id);
  });

  it("recusa e-mail já cadastrado (inclusive de outra empresa), e-mail de agente, e-mail ou nome inválidos", async () => {
    const dosOutros = await banco.pessoa.findUniqueOrThrow({ where: { id: B.comum }, select: { email: true } });
    await expect(cadastrarFuncionario(A.gestor, form({ nome: "Duplicado", email: dosOutros.email! }))).rejects.toBeInstanceOf(ErroValidacao);
    await expect(cadastrarFuncionario(A.gestor, form({ nome: "Agente Falso", email: `falso-${sufixo()}@conciliadorcontabil.com.br` }))).rejects.toBeInstanceOf(ErroValidacao);
    await expect(cadastrarFuncionario(A.gestor, form({ nome: "Sem Email", email: "" }))).rejects.toBeInstanceOf(ErroValidacao);
    await expect(cadastrarFuncionario(A.gestor, form({ nome: "", email: `v-${sufixo()}@cliente.exemplo` }))).rejects.toBeInstanceOf(ErroValidacao);
    await expect(cadastrarFuncionario(A.gestor, form({ nome: "Mau Email", email: "mau" }))).rejects.toBeInstanceOf(ErroValidacao);
  });

  it("lista só a empresa do gestor, gestores primeiro, sem agentes", async () => {
    const lista = await listarPessoasDaEmpresa(A.gestor);
    expect(lista[0].id).toBe(A.gestor);
    expect(lista.map((x) => x.id)).toContain(A.comum);
    expect(lista.map((x) => x.id)).not.toContain(B.comum);
    expect(lista.map((x) => x.id)).not.toContain(agenteId);
  });

  it("remove só o vínculo de funcionário da própria empresa; a pessoa continua cadastrada", async () => {
    await desvincularFuncionario(A.gestor, A.comum);
    expect(await banco.vinculoOrganizacao.count({ where: { pessoaId: A.comum } })).toBe(0);
    expect(await banco.pessoa.count({ where: { id: A.comum } })).toBe(1);
    expect(await banco.historicoAcesso.count({ where: { evento: "PESSOA_DESVINCULADA_PELO_GESTOR", pessoaAlvoId: A.comum } })).toBe(1);
  });

  it("não remove gente de outra empresa, nem a si mesmo, nem outro gestor", async () => {
    await expect(desvincularFuncionario(A.gestor, B.comum)).rejects.toBeInstanceOf(ErroValidacao);
    expect(await banco.vinculoOrganizacao.count({ where: { pessoaId: B.comum } })).toBe(1);
    await expect(desvincularFuncionario(A.gestor, A.gestor)).rejects.toBeInstanceOf(ErroValidacao);
    const outroGestor = await pessoa(A.orgId, true);
    await expect(desvincularFuncionario(A.gestor, outroGestor)).rejects.toBeInstanceOf(ErroValidacao);
    expect(await banco.vinculoOrganizacao.count({ where: { pessoaId: outroGestor } })).toBe(1);
  });
});
