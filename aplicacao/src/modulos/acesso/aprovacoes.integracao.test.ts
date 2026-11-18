import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { banco } from "@/lib/banco";
import { ErroValidacao } from "@/lib/erros";
import { completarCnpj } from "@/modulos/documentos/cnpj-cpf";
import { ErroPermissao } from "@/modulos/permissoes/regras";
import { aprovarAgente, aprovarCliente, conferirContato, listarFila, recusar } from "./aprovacoes";
import { inicializarFabrica } from "./inicializacao";
import { concluirPrimeiroAcessoAgente, concluirPrimeiroAcessoCliente } from "./primeiro-acesso";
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

/** Simula quem acabou de entrar pelo Google (o gancho do Better Auth cria assim). */
async function novaPessoaGoogle(opcoes: { agente: boolean }) {
  const email = opcoes.agente ? `ag-${randomUUID()}@conciliadorcontabil.com.br` : `cl-${randomUUID()}@cliente.exemplo`;
  const pessoa = await banco.pessoa.create({ data: { nome: "Pessoa Google", email, situacaoAcesso: "PRIMEIRO_ACESSO" } });
  await banco.contaAcesso.create({
    data: {
      pessoaId: pessoa.id,
      provedor: "google",
      idContaProvedor: randomUUID(),
      tokenIdentidade: idToken({
        email,
        email_verified: true,
        ...(opcoes.agente ? { hd: "conciliadorcontabil.com.br" } : {}),
      }),
    },
  });
  return pessoa;
}

async function agenteAtivo(perfil: string) {
  const p = await banco.pessoa.create({
    data: {
      nome: `Agente ${perfil}`,
      email: `a-${randomUUID()}@teste.exemplo`,
      tipo: "AGENTE",
      perfilAcessoId: perfis.get(perfil)!,
      situacaoAcesso: "ATIVA",
    },
  });
  return (await carregarPessoaLogada(p.id))!;
}

let sequencia = Math.floor(Math.random() * 1e8);
async function empresaNova() {
  const cnpj = completarCnpj(String(++sequencia).padStart(8, "0") + "0001");
  return banco.organizacao.create({ data: { tipo: "EMPRESA", nomeFantasia: "Empresa Teste", razaoSocial: "Empresa Teste Ltda", cnpjCpf: cnpj } });
}
const cnpjLivre = () => completarCnpj(String(++sequencia).padStart(8, "0") + "0002");

describe("primeiro acesso do agente (critérios 13 e 15)", () => {
  it("escolhe o cargo e fica aguardando aprovação", async () => {
    const p = await novaPessoaGoogle({ agente: true });
    await concluirPrimeiroAcessoAgente(p.id, perfis.get("Suporte – N2")!);
    const depois = await banco.pessoa.findUniqueOrThrow({ where: { id: p.id } });
    expect(depois.situacaoAcesso).toBe("AGUARDANDO_APROVACAO");
    expect(depois.tipo).toBe("AGENTE");
    expect(depois.perfilAcessoId).toBeNull();
    expect(depois.perfilSolicitadoId).toBe(perfis.get("Suporte – N2"));
  });

  it("não pode escolher Administradores nem perfil de cliente", async () => {
    const p = await novaPessoaGoogle({ agente: true });
    await expect(concluirPrimeiroAcessoAgente(p.id, perfis.get("Administradores")!)).rejects.toThrow(ErroValidacao);
    await expect(concluirPrimeiroAcessoAgente(p.id, perfis.get("Clientes")!)).rejects.toThrow(ErroValidacao);
  });

  it("conta sem hd do Workspace não escolhe cargo", async () => {
    const p = await novaPessoaGoogle({ agente: false });
    await expect(concluirPrimeiroAcessoAgente(p.id, perfis.get("Suporte – N1")!)).rejects.toThrow(ErroValidacao);
  });
});

describe("primeiro acesso do cliente (critério 16)", () => {
  it("CNPJ existente: vira cliente comum ativo, nunca gestor", async () => {
    const empresa = await empresaNova();
    const p = await novaPessoaGoogle({ agente: false });
    const r = await concluirPrimeiroAcessoCliente(p.id, { empresa: "Qualquer nome", cnpj: empresa.cnpjCpf! });
    expect(r).toBe("VINCULADO");
    const depois = await banco.pessoa.findUniqueOrThrow({ where: { id: p.id }, include: { vinculos: true, perfilAcesso: true } });
    expect(depois.situacaoAcesso).toBe("ATIVA");
    expect(depois.perfilAcesso?.escopoChamadosCliente).toBe("PROPRIOS");
    expect(depois.vinculos).toEqual([expect.objectContaining({ organizacaoId: empresa.id, gestor: false })]);
  });

  it("CNPJ novo: fica aguardando, sem perfil e sem vínculo", async () => {
    const p = await novaPessoaGoogle({ agente: false });
    expect(await concluirPrimeiroAcessoCliente(p.id, { empresa: "Nova Ltda", cnpj: cnpjLivre() })).toBe("AGUARDANDO");
    const depois = await banco.pessoa.findUniqueOrThrow({ where: { id: p.id }, include: { vinculos: true } });
    expect(depois.situacaoAcesso).toBe("AGUARDANDO_APROVACAO");
    expect(depois.perfilAcessoId).toBeNull();
    expect(depois.vinculos).toHaveLength(0);
  });

  it("CNPJ inválido é recusado no servidor", async () => {
    const p = await novaPessoaGoogle({ agente: false });
    await expect(concluirPrimeiroAcessoCliente(p.id, { empresa: "X Ltda", cnpj: "11.222.333/0001-82" })).rejects.toThrow(ErroValidacao);
  });

  it("não conclui duas vezes", async () => {
    const p = await novaPessoaGoogle({ agente: false });
    await concluirPrimeiroAcessoCliente(p.id, { empresa: "Nova Ltda", cnpj: cnpjLivre() });
    await expect(concluirPrimeiroAcessoCliente(p.id, { empresa: "Nova Ltda", cnpj: cnpjLivre() })).rejects.toThrow(ErroValidacao);
  });
});

describe("aprovações (critério 15 e proteção 8)", () => {
  it("só quem tem aprovar_agente aprova agente; o administrador aprova", async () => {
    const p = await novaPessoaGoogle({ agente: true });
    await concluirPrimeiroAcessoAgente(p.id, perfis.get("Suporte – N1")!);
    const n2 = await agenteAtivo("Suporte – N2");
    await expect(aprovarAgente(n2, p.id, perfis.get("Suporte – N1")!)).rejects.toThrow(ErroPermissao);

    const admin = await agenteAtivo("Administradores");
    await aprovarAgente(admin, p.id, perfis.get("Suporte – N1")!);
    const depois = await banco.pessoa.findUniqueOrThrow({ where: { id: p.id } });
    expect(depois.situacaoAcesso).toBe("ATIVA");
    expect(depois.perfilAcessoId).toBe(perfis.get("Suporte – N1"));
    expect(depois.aprovadoPorId).toBe(admin.id);
    expect(await banco.historicoAcesso.count({ where: { pessoaAlvoId: p.id, evento: "PESSOA_APROVADA" } })).toBe(1);
  });

  it("aprovador não confirma perfil com permissão que ele não tem", async () => {
    const aprovador = await banco.perfilAcesso.create({
      data: {
        nome: `Aprovador ${randomUUID()}`,
        tipo: "AGENTE",
        permissoes: { create: [{ chave: "pessoas.aprovar_agente" }, { chave: "pessoas.ver" }] },
      },
    });
    perfis.set(aprovador.nome, aprovador.id);
    const autor = await agenteAtivo(aprovador.nome);
    const p = await novaPessoaGoogle({ agente: true });
    await concluirPrimeiroAcessoAgente(p.id, perfis.get("Suporte – N2")!);
    await expect(aprovarAgente(autor, p.id, perfis.get("Suporte – N2")!)).rejects.toThrow(ErroPermissao);
    expect((await banco.pessoa.findUniqueOrThrow({ where: { id: p.id } })).situacaoAcesso).toBe("AGUARDANDO_APROVACAO");
  });

  it("N1 não aprova cliente; N2 cadastra a empresa e aprova como cliente comum", async () => {
    const p = await novaPessoaGoogle({ agente: false });
    const cnpj = cnpjLivre();
    await concluirPrimeiroAcessoCliente(p.id, { empresa: "Empresa do Cliente", cnpj });
    await expect(aprovarCliente(await agenteAtivo("Suporte – N1"), p.id)).rejects.toThrow(ErroPermissao);

    const n2 = await agenteAtivo("Suporte – N2");
    const fila = await listarFila(n2);
    expect(fila.clientes.some((c) => c.id === p.id)).toBe(true);
    expect(fila.agentes).toHaveLength(0); // N2 não vê agentes aguardando

    await aprovarCliente(n2, p.id);
    const depois = await banco.pessoa.findUniqueOrThrow({ where: { id: p.id }, include: { vinculos: { include: { organizacao: true } } } });
    expect(depois.situacaoAcesso).toBe("ATIVA");
    expect(depois.vinculos[0].organizacao.cnpjCpf).toBe(cnpj);
    expect(depois.vinculos[0].gestor).toBe(false);
  });

  it("novo contato é conferido; recusa exige motivo e leva a RECUSADA", async () => {
    const empresa = await empresaNova();
    const n2 = await agenteAtivo("Suporte – N2");

    const conferido = await novaPessoaGoogle({ agente: false });
    await concluirPrimeiroAcessoCliente(conferido.id, { empresa: "Empresa X", cnpj: empresa.cnpjCpf! });
    expect((await listarFila(n2)).novosContatos.some((c) => c.id === conferido.id)).toBe(true);
    await conferirContato(n2, conferido.id);
    expect((await listarFila(n2)).novosContatos.some((c) => c.id === conferido.id)).toBe(false);

    const recusado = await novaPessoaGoogle({ agente: false });
    await concluirPrimeiroAcessoCliente(recusado.id, { empresa: "Empresa Y", cnpj: empresa.cnpjCpf! });
    await expect(recusar(n2, recusado.id, "")).rejects.toThrow(ErroValidacao);
    await recusar(n2, recusado.id, "Não trabalha nesta empresa");
    const depois = await banco.pessoa.findUniqueOrThrow({ where: { id: recusado.id } });
    expect(depois.situacaoAcesso).toBe("RECUSADA");
    expect(depois.motivoRecusa).toBe("Não trabalha nesta empresa");
  });

  it("N2 não recusa agente (só quem aprova agente)", async () => {
    const p = await novaPessoaGoogle({ agente: true });
    await concluirPrimeiroAcessoAgente(p.id, perfis.get("CS")!);
    await expect(recusar(await agenteAtivo("Suporte – N2"), p.id, "motivo qualquer")).rejects.toThrow(ErroPermissao);
  });
});
