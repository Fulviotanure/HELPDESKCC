// Portal do cliente, passo 1 (especificação 03, critérios 1, 2, 3 e 6): regra única de posse, isolamento entre
// empresas, leitura por número e resposta do gestor.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { banco } from "@/lib/banco";
import { inicializarFabrica } from "@/modulos/acesso/inicializacao";
import { carregarPessoaLogada, type PessoaLogada } from "@/modulos/acesso/sessao";
import { completarCnpj } from "@/modulos/documentos/cnpj-cpf";
import { chamadoDoClientePorNumero, chamadoParaCliente, linhaDoTempoDoCliente, papelDoCliente } from "./cliente";
import { abrirChamado, alterarStatus, assumir, registrarMensagemDoCliente, registrarNotaInterna, responder } from "./servico";

const perfis = new Map<string, string>();
let n1: PessoaLogada;
let servicoId = "";
let campoInterno = "";

const sufixo = () => randomUUID().slice(0, 6);

interface Empresa {
  orgId: string;
  comum: string; // cliente comum, solicitante
  colega: string; // cliente comum da mesma empresa, sem relação com o chamado
  observador: string;
  gestor: string;
  chamado: { id: string; numero: number };
  interno: { id: string; numero: number };
}
let A: Empresa;
let B: Empresa;

async function pessoaCliente(orgId: string, opcoes: { perfil?: string; gestor?: boolean } = {}) {
  const p = await banco.pessoa.create({
    data: {
      nome: `Cliente portal ${sufixo()}`,
      email: `cp-${randomUUID()}@cliente.exemplo`,
      tipo: "CLIENTE",
      perfilAcessoId: perfis.get(opcoes.perfil ?? "Clientes")!,
      situacaoAcesso: "ATIVA",
      vinculos: { create: { organizacaoId: orgId, gestor: opcoes.gestor ?? false } },
    },
  });
  return p.id;
}

async function abrir(solicitanteId: string, orgId: string, extra: Partial<Parameters<typeof abrirChamado>[1]> = {}) {
  const r = await abrirChamado(n1, {
    solicitanteId,
    organizacaoId: orgId,
    servicoId,
    assunto: "Chamado do teste do portal",
    descricao: "Descrição fictícia.",
    origem: "TELEFONE",
    ...extra,
  });
  if (!("id" in r)) throw new Error(JSON.stringify(r.erros));
  return r;
}

async function montarEmpresa(): Promise<Empresa> {
  const org = await banco.organizacao.create({
    data: {
      tipo: "EMPRESA",
      nomeFantasia: `Empresa portal ${sufixo()}`,
      razaoSocial: "Empresa Portal Ltda",
      cnpjCpf: completarCnpj(String(Math.floor(Math.random() * 1e8)).padStart(8, "0") + "0001"),
    },
  });
  const comum = await pessoaCliente(org.id);
  const colega = await pessoaCliente(org.id);
  const observador = await pessoaCliente(org.id);
  const gestor = await pessoaCliente(org.id, { perfil: "Clientes Gestores", gestor: true });
  const chamado = await abrir(comum, org.id, { observadorIds: [observador], campos: { [campoInterno]: "CAMPO_INTERNO_SECRETO" } });
  const interno = await abrir(comum, org.id, { origem: "INTERNO" });
  return { orgId: org.id, comum, colega, observador, gestor, chamado, interno };
}

beforeAll(async () => {
  await inicializarFabrica(banco, undefined);
  for (const p of await banco.perfilAcesso.findMany()) perfis.set(p.nome, p.id);
  const equipeN1 = await banco.equipe.findFirstOrThrow({ where: { nome: "Suporte – N1" } });
  const p = await banco.pessoa.create({
    data: {
      nome: `Agente portal ${sufixo()}`,
      email: `ap-${randomUUID()}@conciliadorcontabil.com.br`,
      tipo: "AGENTE",
      perfilAcessoId: perfis.get("Suporte – N1")!,
      situacaoAcesso: "ATIVA",
      equipes: { create: { equipeId: equipeN1.id } },
    },
  });
  n1 = (await carregarPessoaLogada(p.id))!;
  servicoId = (await banco.servico.create({ data: { nome: `Serviço portal ${sufixo()}` } })).id;
  campoInterno = (
    await banco.campoAdicional.create({
      data: { nome: `Interno ${sufixo()}`, tipo: "TEXTO", visivelCliente: false, servicos: { create: { servicoId } } },
    })
  ).id;
  A = await montarEmpresa();
  B = await montarEmpresa();
});
afterAll(() => banco.$disconnect());

describe("papel do cliente (critério 2)", () => {
  it("solicitante, observador e gestor têm o papel certo; colega comum não vê", async () => {
    expect(await papelDoCliente(A.comum, A.chamado.id)).toBe("SOLICITANTE");
    expect(await papelDoCliente(A.observador, A.chamado.id)).toBe("OBSERVADOR");
    expect(await papelDoCliente(A.gestor, A.chamado.id)).toBe("GESTOR");
    expect(await papelDoCliente(A.colega, A.chamado.id)).toBeNull();
  });

  it("perfil de gestor sem vínculo de gestor não vê os chamados de colegas", async () => {
    const semVinculo = await pessoaCliente(A.orgId, { perfil: "Clientes Gestores", gestor: false });
    expect(await papelDoCliente(semVinculo, A.chamado.id)).toBeNull();
  });

  it("vínculo de gestor com perfil de escopo próprio não vê os chamados de colegas", async () => {
    const semPerfil = await pessoaCliente(A.orgId, { perfil: "Clientes", gestor: true });
    expect(await papelDoCliente(semPerfil, A.chamado.id)).toBeNull();
  });

  it("cliente bloqueado ou excluído perde o acesso, mesmo sendo solicitante", async () => {
    const outro = await pessoaCliente(A.orgId);
    const c = await abrir(outro, A.orgId);
    await banco.pessoa.update({ where: { id: outro }, data: { situacaoAcesso: "BLOQUEADA" } });
    expect(await papelDoCliente(outro, c.id)).toBeNull();
    await banco.pessoa.update({ where: { id: outro }, data: { situacaoAcesso: "ATIVA", excluidoEm: new Date() } });
    expect(await papelDoCliente(outro, c.id)).toBeNull();
  });

  it("agente nunca tem papel de cliente", async () => {
    expect(await papelDoCliente(n1.id, A.chamado.id)).toBeNull();
  });
});

describe("isolamento entre empresas (critério 1)", () => {
  it("ninguém da empresa B lê o chamado da empresa A, por id ou por número", async () => {
    for (const quem of [B.comum, B.colega, B.observador, B.gestor]) {
      expect(await papelDoCliente(quem, A.chamado.id)).toBeNull();
      expect(await chamadoParaCliente(quem, A.chamado.id)).toBeNull();
      expect(await linhaDoTempoDoCliente(quem, A.chamado.id)).toBeNull();
      expect(await chamadoDoClientePorNumero(quem, String(A.chamado.numero))).toBeNull();
    }
  });

  it("ninguém da empresa B responde no chamado da empresa A; a mensagem é a mesma de chamado inexistente", async () => {
    const inexistente = await registrarMensagemDoCliente(B.gestor, randomUUID(), "Oi").catch((e: Error) => e.message);
    for (const quem of [B.comum, B.observador, B.gestor]) {
      const alheio = await registrarMensagemDoCliente(quem, A.chamado.id, "Tentativa de outra empresa.").catch((e: Error) => e.message);
      expect(alheio).toBe(inexistente);
    }
    expect(await banco.interacao.count({ where: { chamadoId: A.chamado.id, texto: "Tentativa de outra empresa." } })).toBe(0);
  });

  it("cliente com vínculo nas duas empresas, gestor só em B, não vê o chamado de A de outra pessoa", async () => {
    const duplo = await banco.pessoa.create({
      data: {
        nome: `Cliente duplo ${sufixo()}`,
        email: `cd-${randomUUID()}@cliente.exemplo`,
        tipo: "CLIENTE",
        perfilAcessoId: perfis.get("Clientes Gestores")!,
        situacaoAcesso: "ATIVA",
        vinculos: { create: [{ organizacaoId: A.orgId, gestor: false }, { organizacaoId: B.orgId, gestor: true }] },
      },
    });
    expect(await papelDoCliente(duplo.id, A.chamado.id)).toBeNull();
    expect(await papelDoCliente(duplo.id, B.chamado.id)).toBe("GESTOR");
  });
});

describe("leitura por número", () => {
  it("devolve o id só para quem pode ver; número inválido, inexistente ou interno dá null", async () => {
    expect(await chamadoDoClientePorNumero(A.comum, String(A.chamado.numero))).toBe(A.chamado.id);
    expect(await chamadoDoClientePorNumero(A.gestor, String(A.chamado.numero))).toBe(A.chamado.id);
    expect(await chamadoDoClientePorNumero(A.comum, String(A.interno.numero))).toBeNull();
    expect(await chamadoDoClientePorNumero(A.gestor, String(A.interno.numero))).toBeNull();
    for (const n of ["", "abc", "-1", "1.5", "#1", "1; DROP", "9".repeat(10), "999999999"]) {
      expect(await chamadoDoClientePorNumero(A.comum, n)).toBeNull();
    }
  });
});

describe("vazamento (critério 3)", () => {
  it("chamado interno não aparece nem para o solicitante nem para o gestor", async () => {
    for (const quem of [A.comum, A.gestor]) {
      expect(await chamadoParaCliente(quem, A.interno.id)).toBeNull();
      expect(await linhaDoTempoDoCliente(quem, A.interno.id)).toBeNull();
      await expect(registrarMensagemDoCliente(quem, A.interno.id, "Oi")).rejects.toThrow(/não encontrado/);
    }
  });

  it("gestor e observador não recebem nota interna nem campo interno", async () => {
    await registrarNotaInterna(n1, A.chamado.id, "NOTA_INTERNA_SECRETA");
    for (const quem of [A.gestor, A.observador]) {
      const tudo = JSON.stringify(await chamadoParaCliente(quem, A.chamado.id)) + JSON.stringify(await linhaDoTempoDoCliente(quem, A.chamado.id));
      expect(tudo).not.toContain("NOTA_INTERNA_SECRETA");
      expect(tudo).not.toContain("CAMPO_INTERNO_SECRETO");
    }
  });
});

describe("resposta do cliente (critério 6)", () => {
  it("solicitante, observador e gestor respondem; a mensagem fica com o autor certo", async () => {
    const c = await abrir(A.comum, A.orgId, { observadorIds: [A.observador] });
    await registrarMensagemDoCliente(A.comum, c.id, "Do solicitante.");
    await registrarMensagemDoCliente(A.observador, c.id, "Do observador.");
    await registrarMensagemDoCliente(A.gestor, c.id, "Do gestor.");
    const msgs = await banco.interacao.findMany({ where: { chamadoId: c.id, tipo: "MENSAGEM_PUBLICA" }, orderBy: { criadoEm: "asc" } });
    expect(msgs.map((m) => [m.texto, m.autorId])).toEqual([
      ["Do solicitante.", A.comum],
      ["Do observador.", A.observador],
      ["Do gestor.", A.gestor],
    ]);
  });

  it("resposta do gestor em Aguardando cliente volta a Em atendimento e marca aguardando agente", async () => {
    const c = await abrir(A.comum, A.orgId);
    await assumir(n1, c.id);
    await responder(n1, c.id, "Aguardo retorno.", "AGUARDAR_CLIENTE");
    await registrarMensagemDoCliente(A.gestor, c.id, "Retorno do gestor.");
    const depois = await banco.chamado.findUniqueOrThrow({ where: { id: c.id } });
    expect(depois.status).toBe("EM_ATENDIMENTO");
    expect(depois.aguardandoAgenteDesde).not.toBeNull();
  });

  it("colega comum não responde; ninguém responde em chamado cancelado", async () => {
    const c = await abrir(A.comum, A.orgId);
    await expect(registrarMensagemDoCliente(A.colega, c.id, "Oi")).rejects.toThrow(/não encontrado/);
    await alterarStatus(n1, c.id, "CANCELADO", { motivo: "Cancelado no teste." });
    for (const quem of [A.comum, A.gestor]) {
      await expect(registrarMensagemDoCliente(quem, c.id, "Oi")).rejects.toThrow(/encerrado/);
    }
  });
});
