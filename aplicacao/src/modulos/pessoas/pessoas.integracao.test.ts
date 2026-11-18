import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { autenticacao } from "@/lib/autenticacao";
import { banco } from "@/lib/banco";
import { ErroValidacao } from "@/lib/erros";
import { inicializarFabrica } from "@/modulos/acesso/inicializacao";
import { carregarPessoaLogada } from "@/modulos/acesso/sessao";
import { completarCnpj } from "@/modulos/documentos/cnpj-cpf";
import { excluirOrganizacao, listarOrganizacoes, salvarOrganizacao } from "@/modulos/organizacoes/servico";
import { ErroPermissao } from "@/modulos/permissoes/regras";
import {
  alterarPerfilDaPessoa,
  bloquearPessoa,
  criarPessoa,
  excluirPessoa,
  listarPessoas,
  vincularOrganizacao,
} from "./servico";

const perfis = new Map<string, string>();
beforeAll(async () => {
  await inicializarFabrica(banco, undefined);
  for (const p of await banco.perfilAcesso.findMany()) perfis.set(p.nome, p.id);
});
afterAll(() => banco.$disconnect());

const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

async function agente(perfil: string, senha?: string) {
  const p = await banco.pessoa.create({
    data: { nome: `Agente ${perfil}`, email: `a-${randomUUID()}@teste.exemplo`, tipo: "AGENTE", perfilAcessoId: perfis.get(perfil)!, situacaoAcesso: "ATIVA" },
  });
  if (senha) {
    await banco.contaAcesso.create({ data: { pessoaId: p.id, provedor: "credential", idContaProvedor: p.id, senha: await hashPassword(senha) } });
  }
  return (await carregarPessoaLogada(p.id))!;
}

let seq = Math.floor(Math.random() * 1e8);
const cnpjNovo = () => completarCnpj(String(++seq).padStart(8, "0") + "0001");

describe("N1 (critério 6)", () => {
  it("não cadastra agente, não exclui e não edita empresa", async () => {
    const n1 = await agente("Suporte – N1");
    await expect(criarPessoa(n1, form({ nome: "Novo Agente", perfilAcessoId: perfis.get("Suporte – N1")! }))).rejects.toThrow(ErroPermissao);
    await expect(salvarOrganizacao(n1, null, form({ nomeFantasia: "X", razaoSocial: "X Ltda" }))).rejects.toThrow(ErroPermissao);

    const n2 = await agente("Suporte – N2");
    const org = await salvarOrganizacao(n2, null, form({ nomeFantasia: "Org do N2", razaoSocial: "Org do N2 Ltda", cnpjCpf: cnpjNovo() }));
    if (!("id" in org)) throw new Error("falhou");
    await expect(excluirOrganizacao(n1, org.id)).rejects.toThrow(ErroPermissao);
    const cliente = await criarPessoa(n1, form({ nome: "Cliente do N1", perfilAcessoId: perfis.get("Clientes")! }));
    expect("id" in cliente).toBe(true);
    if ("id" in cliente) await expect(excluirPessoa(n1, cliente.id)).rejects.toThrow(ErroPermissao);
  });
});

describe("proteções de perfil (critérios 7 e 8)", () => {
  it("ninguém altera o próprio perfil nem atribui perfil com permissões que não tem", async () => {
    const admin = await agente("Administradores");
    await expect(alterarPerfilDaPessoa(admin, admin.id, perfis.get("Suporte – N1")!)).rejects.toThrow(ErroPermissao);

    const n2 = await agente("Suporte – N2");
    const alvo = await agente("Suporte – N1");
    await expect(alterarPerfilDaPessoa(n2, alvo.id, perfis.get("Administradores")!)).rejects.toThrow(ErroPermissao);
    await expect(alterarPerfilDaPessoa(n2, alvo.id, perfis.get("Supervisor")!)).rejects.toThrow(ErroPermissao);
    await alterarPerfilDaPessoa(n2, alvo.id, perfis.get("CS")!);
    expect((await banco.pessoa.findUniqueOrThrow({ where: { id: alvo.id } })).perfilAcessoId).toBe(perfis.get("CS"));
    expect(await banco.historicoAcesso.count({ where: { pessoaAlvoId: alvo.id, evento: "PESSOA_PERFIL_ALTERADO" } })).toBe(1);
  });

  it("N2 não rebaixa, bloqueia nem exclui um administrador", async () => {
    const n2 = await agente("Suporte – N2");
    const adm = await agente("Administradores");
    await expect(alterarPerfilDaPessoa(n2, adm.id, perfis.get("Suporte – N1")!)).rejects.toThrow(ErroPermissao);
    await expect(bloquearPessoa(n2, adm.id)).rejects.toThrow(ErroPermissao);
    await expect(excluirPessoa(n2, adm.id)).rejects.toThrow(ErroPermissao);
  });

  it("perfil de cliente não vai para agente", async () => {
    const admin = await agente("Administradores");
    const alvo = await agente("Suporte – N1");
    await expect(alterarPerfilDaPessoa(admin, alvo.id, perfis.get("Clientes")!)).rejects.toThrow(ErroValidacao);
  });

  it("Administradores nunca fica sem pessoa ativa (proteção 5)", async () => {
    // Só no banco de teste: deixa um único administrador ativo.
    await banco.pessoa.updateMany({
      where: { perfilAcessoId: perfis.get("Administradores"), situacaoAcesso: "ATIVA" },
      data: { situacaoAcesso: "BLOQUEADA" },
    });
    const unico = await agente("Administradores");
    // Perfil personalizado com todas as permissões (o único que poderia gerenciar um administrador).
    const tudo = await banco.perfilAcesso.findUniqueOrThrow({ where: { id: perfis.get("Administradores") }, include: { permissoes: true } });
    const superPerfil = await banco.perfilAcesso.create({
      data: { nome: `Tudo ${randomUUID()}`, tipo: "AGENTE", permissoes: { create: tudo.permissoes.map((p) => ({ chave: p.chave })) } },
    });
    perfis.set(superPerfil.nome, superPerfil.id);
    const autor = await agente(superPerfil.nome);

    await expect(bloquearPessoa(autor, unico.id)).rejects.toThrow(ErroValidacao);
    await expect(alterarPerfilDaPessoa(autor, unico.id, perfis.get("Suporte – N1")!)).rejects.toThrow(ErroValidacao);
    await expect(excluirPessoa(autor, unico.id)).rejects.toThrow(ErroValidacao);
    await expect(bloquearPessoa(unico, unico.id)).rejects.toThrow(ErroPermissao);

    // Com um segundo administrador ativo, o bloqueio passa.
    await agente("Administradores");
    await expect(bloquearPessoa(autor, unico.id)).resolves.toBeUndefined();
  });
});

describe("bloqueio (critério 4)", () => {
  it("encerra todas as sessões na hora", async () => {
    const admin = await agente("Administradores");
    const alvo = await agente("Suporte – N1", "senha-do-alvo-123");
    const login = await autenticacao.api.signInEmail({ body: { email: alvo.email!, password: "senha-do-alvo-123" }, asResponse: true });
    const cookie = login.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
    expect(await autenticacao.api.getSession({ headers: new Headers({ cookie }) })).not.toBeNull();

    await bloquearPessoa(admin, alvo.id);
    expect(await banco.sessao.count({ where: { pessoaId: alvo.id } })).toBe(0);
    expect(await autenticacao.api.getSession({ headers: new Headers({ cookie }) })).toBeNull();
    expect(await banco.historicoAcesso.count({ where: { pessoaAlvoId: alvo.id, evento: "PESSOA_BLOQUEADA" } })).toBe(1);
  });
});

describe("busca e vínculos (critérios 10 e 12)", () => {
  it("acha 'Conciliação' digitando 'conciliacao' e CNPJ com ou sem pontuação", async () => {
    const n2 = await agente("Suporte – N2");
    const marca = randomUUID().slice(0, 8);
    const cnpj = cnpjNovo();
    const org = await salvarOrganizacao(n2, null, form({ nomeFantasia: `Conciliação ${marca}`, razaoSocial: `Razão ${marca} Ltda`, cnpjCpf: cnpj }));
    if (!("id" in org)) throw new Error(JSON.stringify(org));

    const porNome = await listarOrganizacoes(n2, { busca: `CONCILIACAO ${marca}` });
    expect(porNome.itens.map((i) => i.id)).toContain(org.id);
    const formatado = `${cnpj.slice(0, 2)}.${cnpj.slice(2, 5)}.${cnpj.slice(5, 8)}/${cnpj.slice(8, 12)}-${cnpj.slice(12)}`;
    expect((await listarOrganizacoes(n2, { busca: formatado })).itens.map((i) => i.id)).toContain(org.id);
    expect((await listarOrganizacoes(n2, { busca: cnpj })).itens.map((i) => i.id)).toContain(org.id);
  });

  it("CNPJ duplicado é recusado com mensagem", async () => {
    const n2 = await agente("Suporte – N2");
    const cnpj = cnpjNovo();
    await salvarOrganizacao(n2, null, form({ nomeFantasia: "Primeira", razaoSocial: "Primeira Ltda", cnpjCpf: cnpj }));
    const r = await salvarOrganizacao(n2, null, form({ nomeFantasia: "Segunda", razaoSocial: "Segunda Ltda", cnpjCpf: cnpj }));
    expect(r).toEqual({ erros: { cnpjCpf: expect.stringContaining("Já existe") } });
  });

  it("pessoa em duas organizações aparece nas duas; gestor marcado por vínculo", async () => {
    const n2 = await agente("Suporte – N2");
    const marca = randomUUID().slice(0, 8);
    const a = await salvarOrganizacao(n2, null, form({ nomeFantasia: `Alfa ${marca}`, razaoSocial: "Alfa Ltda", cnpjCpf: cnpjNovo() }));
    const b = await salvarOrganizacao(n2, null, form({ nomeFantasia: `Beta ${marca}`, razaoSocial: "Beta Ltda", cnpjCpf: cnpjNovo() }));
    if (!("id" in a) || !("id" in b)) throw new Error("falhou");
    const p = await criarPessoa(n2, form({ nome: `Cliente ${marca}`, email: `c-${marca}@teste.exemplo`, perfilAcessoId: perfis.get("Clientes Gestores")!, organizacaoId: a.id, gestor: "on" }));
    if (!("id" in p)) throw new Error(JSON.stringify(p));
    await vincularOrganizacao(n2, p.id, b.id, false);

    expect((await listarPessoas(n2, { busca: `Alfa ${marca}` })).itens.map((i) => i.id)).toContain(p.id);
    expect((await listarPessoas(n2, { busca: `beta ${marca}` })).itens.map((i) => i.id)).toContain(p.id);
    const vinculos = await banco.vinculoOrganizacao.findMany({ where: { pessoaId: p.id } });
    expect(vinculos.find((v) => v.organizacaoId === a.id)?.gestor).toBe(true);
    expect(vinculos.find((v) => v.organizacaoId === b.id)?.gestor).toBe(false);
  });
});
