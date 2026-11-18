// Regressão dos achados do auditor na revisão da Etapa 1 (18/11/2026).
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { autenticacao } from "@/lib/autenticacao";
import { banco } from "@/lib/banco";
import { ErroValidacao } from "@/lib/erros";
import { completarCnpj } from "@/modulos/documentos/cnpj-cpf";
import { alterarPerfilDaPessoa, atualizarPessoa, bloquearPessoa, desbloquearPessoa, vincularOrganizacao } from "@/modulos/pessoas/servico";
import { antesDeCriarSessao } from "./ganchos";
import { inicializarFabrica } from "./inicializacao";
import { carregarPessoaLogada } from "./sessao";

const perfis = new Map<string, string>();
beforeAll(async () => {
  await inicializarFabrica(banco, undefined);
  for (const p of await banco.perfilAcesso.findMany()) perfis.set(p.nome, p.id);
});
afterAll(() => banco.$disconnect());

function idToken(carga: Record<string, unknown>) {
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
  return `${b64({ alg: "RS256" })}.${b64(carga)}.x`;
}

async function agente(perfil: string) {
  const p = await banco.pessoa.create({
    data: { nome: `Agente ${perfil}`, email: `a-${randomUUID()}@teste.exemplo`, tipo: "AGENTE", perfilAcessoId: perfis.get(perfil)!, situacaoAcesso: "ATIVA" },
  });
  return (await carregarPessoaLogada(p.id))!;
}

const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

describe("A1: a fila de aprovações não é contornada por trocar perfil + bloquear + desbloquear", () => {
  for (const situacao of ["AGUARDANDO_APROVACAO", "RECUSADA"] as const) {
    it(`agente ${situacao} não é gerenciado fora da fila`, async () => {
      const n2 = await agente("Suporte – N2");
      const pendente = await banco.pessoa.create({
        data: { nome: "Pendente", email: `p-${randomUUID()}@conciliadorcontabil.com.br`, tipo: "AGENTE", situacaoAcesso: situacao },
      });
      await banco.contaAcesso.create({ data: { pessoaId: pendente.id, provedor: "google", idContaProvedor: randomUUID() } });
      await expect(alterarPerfilDaPessoa(n2, pendente.id, perfis.get("Suporte – N1")!)).rejects.toThrow(ErroValidacao);
      await expect(bloquearPessoa(n2, pendente.id)).rejects.toThrow(ErroValidacao);
      await expect(desbloquearPessoa(n2, pendente.id)).rejects.toThrow(ErroValidacao);
      expect((await banco.pessoa.findUniqueOrThrow({ where: { id: pendente.id } })).situacaoAcesso).toBe(situacao);
    });
  }

  it("cliente aguardando não é vinculado como gestor por fora da fila", async () => {
    const n1 = await agente("Suporte – N1");
    const org = await banco.organizacao.findFirstOrThrow({ where: { tipo: "EMPRESA", excluidoEm: null } });
    const pendente = await banco.pessoa.create({
      data: { nome: "Cliente pendente", email: `c-${randomUUID()}@cliente.exemplo`, tipo: "CLIENTE", situacaoAcesso: "AGUARDANDO_APROVACAO" },
    });
    await expect(vincularOrganizacao(n1, pendente.id, org.id, true)).rejects.toThrow(ErroValidacao);
  });
});

describe("M1: trocar o e-mail de login tira o acesso", () => {
  it("senha antiga deixa de valer, pessoa volta a SEM_ACESSO e o histórico registra", async () => {
    const n1 = await agente("Suporte – N1");
    const emailAntigo = `cl-${randomUUID()}@cliente.exemplo`;
    const cliente = await banco.pessoa.create({
      data: { nome: "Cliente Ativo", email: emailAntigo, tipo: "CLIENTE", perfilAcessoId: perfis.get("Clientes")!, situacaoAcesso: "ATIVA" },
    });
    await banco.contaAcesso.create({
      data: { pessoaId: cliente.id, provedor: "credential", idContaProvedor: cliente.id, senha: await hashPassword("senha-do-cliente-1") },
    });
    const emailNovo = `invasor-${randomUUID()}@outro.exemplo`;
    const r = await atualizarPessoa(n1, cliente.id, form({ nome: "Cliente Ativo", email: emailNovo }));
    expect("id" in r).toBe(true);

    const depois = await banco.pessoa.findUniqueOrThrow({ where: { id: cliente.id }, include: { contas: true } });
    expect(depois.situacaoAcesso).toBe("SEM_ACESSO");
    expect(depois.contas).toHaveLength(0);
    const login = await autenticacao.api.signInEmail({ body: { email: emailNovo, password: "senha-do-cliente-1" }, asResponse: true });
    expect(login.status).toBe(401);
    const evento = await banco.historicoAcesso.findFirstOrThrow({ where: { pessoaAlvoId: cliente.id, evento: "EMAIL_LOGIN_ALTERADO" } });
    expect(evento.antes).toMatchObject({ email: emailAntigo });
    expect(evento.depois).toMatchObject({ email: emailNovo, situacaoAcesso: "SEM_ACESSO" });
  });
});

describe("M3: agente pelo Google precisa ser conta do Workspace a cada login", () => {
  async function agenteComGoogle(carga: Record<string, unknown>) {
    const email = `ag-${randomUUID()}@conciliadorcontabil.com.br`;
    const p = await banco.pessoa.create({
      data: { nome: "Agente Google", email, tipo: "AGENTE", perfilAcessoId: perfis.get("Suporte – N1")!, situacaoAcesso: "ATIVA" },
    });
    await banco.contaAcesso.create({
      data: { pessoaId: p.id, provedor: "google", idContaProvedor: randomUUID(), tokenIdentidade: idToken({ email, email_verified: true, ...carga }) },
    });
    return p;
  }

  it("com hd do domínio entra; conta Google pessoal (sem hd) não entra", async () => {
    expect(await antesDeCriarSessao((await agenteComGoogle({ hd: "conciliadorcontabil.com.br" })).id, "/callback/:id")).toBe(true);
    expect(await antesDeCriarSessao((await agenteComGoogle({})).id, "/callback/:id")).toBe(false);
  });

  it("cliente pelo Google não depende de hd", async () => {
    const email = `cl-${randomUUID()}@gmail.exemplo`;
    const p = await banco.pessoa.create({
      data: { nome: "Cliente", email, tipo: "CLIENTE", perfilAcessoId: perfis.get("Clientes")!, situacaoAcesso: "ATIVA" },
    });
    await banco.contaAcesso.create({
      data: { pessoaId: p.id, provedor: "google", idContaProvedor: randomUUID(), tokenIdentidade: idToken({ email, email_verified: true }) },
    });
    expect(await antesDeCriarSessao(p.id, "/callback/:id")).toBe(true);
  });
});

describe("D3: empresa excluída com o CNPJ informado", () => {
  it("dá mensagem clara em vez de erro do banco", async () => {
    const { aprovarCliente } = await import("./aprovacoes");
    const cnpj = completarCnpj(String(Math.floor(Math.random() * 1e8)).padStart(8, "0") + "0009");
    await banco.organizacao.create({ data: { tipo: "EMPRESA", nomeFantasia: "Excluída", razaoSocial: "Excluída Ltda", cnpjCpf: cnpj, excluidoEm: new Date() } });
    const p = await banco.pessoa.create({
      data: { nome: "Cliente", email: `x-${randomUUID()}@c.exemplo`, tipo: "CLIENTE", situacaoAcesso: "AGUARDANDO_APROVACAO", cnpjInformado: cnpj, empresaInformada: "Excluída" },
    });
    await expect(aprovarCliente(await agente("Suporte – N2"), p.id)).rejects.toThrow(/foi excluída/);
  });
});

describe("critério 17 com SEM_ACESSO (apontado pelo testador)", () => {
  it("cadastrada sem convite que entra pelo Google vira ATIVA e mantém o perfil", async () => {
    const p = await banco.pessoa.create({
      data: { nome: "Sem convite", email: `s-${randomUUID()}@cliente.exemplo`, tipo: "CLIENTE", perfilAcessoId: perfis.get("Clientes")!, situacaoAcesso: "SEM_ACESSO" },
    });
    expect(await antesDeCriarSessao(p.id, "/callback/:id")).toBe(true);
    const depois = await banco.pessoa.findUniqueOrThrow({ where: { id: p.id } });
    expect(depois.situacaoAcesso).toBe("ATIVA");
    expect(depois.perfilAcessoId).toBe(perfis.get("Clientes"));
  });
});
