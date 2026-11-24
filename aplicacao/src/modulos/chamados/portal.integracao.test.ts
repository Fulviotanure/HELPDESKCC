// Portal do cliente, passo 1 (especificação 03, critérios 1, 2, 3 e 6): regra única de posse, isolamento entre
// empresas, leitura por número e resposta do gestor.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { banco } from "@/lib/banco";
import { inicializarFabrica } from "@/modulos/acesso/inicializacao";
import { agenteNoPortal, carregarPessoaLogada, type PessoaLogada } from "@/modulos/acesso/sessao";
import { completarCnpj } from "@/modulos/documentos/cnpj-cpf";
import { ErroPermissao } from "@/modulos/permissoes/regras";
import {
  chamadoDoClientePorNumero,
  chamadoParaCliente,
  inicioDoCliente,
  linhaDoTempoDoCliente,
  listarChamadosDoCliente,
  papelDoCliente,
  pessoaDoPortal,
} from "./cliente";
import {
  abrirChamado,
  abrirChamadoPeloCliente,
  alterarDados,
  alterarStatus,
  aprovarSolucao,
  assumir,
  recusarSolucao,
  registrarMensagemDoCliente,
  editarNotaInterna,
  registrarNotaInterna,
  responder,
} from "./servico";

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

// ─── Passo 2: ações do cliente, lista e Início (critérios 4, 5, 7, 8 e 10) ──

async function resolvido(solicitanteId: string, orgId: string, extra: Partial<Parameters<typeof abrirChamado>[1]> = {}) {
  const c = await abrir(solicitanteId, orgId, extra);
  await assumir(n1, c.id);
  await responder(n1, c.id, "Está resolvido.", "RESOLVER");
  return c;
}

describe("abertura pelo portal (critérios 4 e 5)", () => {
  let servicoComCampos = "";
  let campoVisivel = "";
  let campoInternoObrigatorio = "";
  let pai = "";

  beforeAll(async () => {
    servicoComCampos = (await banco.servico.create({ data: { nome: `Serviço portal campos ${sufixo()}` } })).id;
    campoVisivel = (
      await banco.campoAdicional.create({
        data: { nome: `Banco ${sufixo()}`, tipo: "TEXTO", visivelCliente: true, servicos: { create: { servicoId: servicoComCampos, obrigatorio: true } } },
      })
    ).id;
    campoInternoObrigatorio = (
      await banco.campoAdicional.create({
        data: { nome: `DB ${sufixo()}`, tipo: "TEXTO", visivelCliente: false, servicos: { create: { servicoId: servicoComCampos, obrigatorio: true } } },
      })
    ).id;
    pai = (await banco.servico.create({ data: { nome: `Serviço pai ${sufixo()}` } })).id;
    await banco.servico.create({ data: { nome: `Serviço filho ${sufixo()}`, paiId: pai } });
  });

  const dados = (extra: Record<string, unknown> = {}) => ({
    servicoId,
    assunto: "Abertura pelo portal do cliente",
    descricao: "Descrição fictícia do portal.",
    ...extra,
  });

  it("cria Novo na fila de entrada, origem Portal, solicitante = o cliente, aguardando agente", async () => {
    const r = await abrirChamadoPeloCliente(A.colega, dados());
    if (!("id" in r)) throw new Error(JSON.stringify(r.erros));
    const c = await banco.chamado.findUniqueOrThrow({ where: { id: r.id }, include: { equipe: true } });
    expect(c).toMatchObject({
      status: "NOVO",
      origem: "PORTAL",
      interno: false,
      solicitanteId: A.colega,
      organizacaoId: A.orgId,
      criadoPorId: A.colega,
      responsavelId: null,
      urgencia: "NORMAL",
    });
    expect(c.equipe.nome).toBe("Suporte – N1");
    expect(c.novoNaFilaDesde).not.toBeNull();
    expect(c.aguardandoAgenteDesde).not.toBeNull();
    expect(await papelDoCliente(A.colega, r.id)).toBe("SOLICITANTE");
  });

  it("ignora tags, observadores, equipe, responsável, interno e solicitante enviados pelo cliente", async () => {
    const extra = {
      interno: true,
      tags: ["vip"],
      observadorIds: [B.comum],
      equipeId: randomUUID(),
      responsavelId: n1.id,
      solicitanteId: B.comum,
      origem: "INTERNO",
      assunto: "Tentativa de campos proibidos no portal",
    };
    const r = await abrirChamadoPeloCliente(A.colega, dados(extra) as never);
    if (!("id" in r)) throw new Error(JSON.stringify(r.erros));
    const c = await banco.chamado.findUniqueOrThrow({ where: { id: r.id }, include: { tags: true, observadores: true, equipe: true } });
    expect(c).toMatchObject({ interno: false, origem: "PORTAL", solicitanteId: A.colega, responsavelId: null });
    expect(c.tags).toEqual([]);
    expect(c.observadores).toEqual([]);
    expect(c.equipe.nome).toBe("Suporte – N1");
  });

  it("recusa empresa de que o cliente não faz parte", async () => {
    const r = await abrirChamadoPeloCliente(A.colega, dados({ organizacaoId: B.orgId }));
    expect(r).toEqual({ erros: expect.objectContaining({ organizacaoId: expect.any(String) }) });
  });

  it("cliente com duas empresas escolhe uma delas", async () => {
    const duplo = await banco.pessoa.create({
      data: {
        nome: `Cliente duas empresas ${sufixo()}`,
        email: `c2-${randomUUID()}@cliente.exemplo`,
        tipo: "CLIENTE",
        perfilAcessoId: perfis.get("Clientes")!,
        situacaoAcesso: "ATIVA",
        vinculos: { create: [{ organizacaoId: A.orgId }, { organizacaoId: B.orgId }] },
      },
    });
    expect(await abrirChamadoPeloCliente(duplo.id, dados())).toEqual({ erros: expect.objectContaining({ organizacaoId: "Escolha a empresa." }) });
    const r = await abrirChamadoPeloCliente(duplo.id, dados({ organizacaoId: B.orgId }));
    if (!("id" in r)) throw new Error(JSON.stringify(r.erros));
    expect((await banco.chamado.findUniqueOrThrow({ where: { id: r.id } })).organizacaoId).toBe(B.orgId);
  });

  it("valida assunto, descrição e serviço folha ativo", async () => {
    const r = await abrirChamadoPeloCliente(A.colega, { servicoId: pai, assunto: "curto", descricao: "" });
    expect(r).toEqual({
      erros: expect.objectContaining({ assunto: expect.any(String), descricao: expect.any(String), servicoId: expect.any(String) }),
    });
  });

  it("cliente não define urgência (D-050): mesmo enviando Urgente, entra Normal", async () => {
    const r = await abrirChamadoPeloCliente(A.colega, { ...dados(), urgencia: "URGENTE" } as never);
    if (!("id" in r)) throw new Error(JSON.stringify(r.erros));
    expect((await banco.chamado.findUniqueOrThrow({ where: { id: r.id } })).urgencia).toBe("NORMAL");
  });

  it("exige o campo visível obrigatório, não cobra o interno e recusa valor para campo interno", async () => {
    const semVisivel = await abrirChamadoPeloCliente(A.colega, dados({ servicoId: servicoComCampos }));
    expect(semVisivel).toEqual({ erros: { [`campo_${campoVisivel}`]: "Campo obrigatório." } });
    const comInterno = await abrirChamadoPeloCliente(
      A.colega,
      dados({ servicoId: servicoComCampos, campos: { [campoVisivel]: "Banco X", [campoInternoObrigatorio]: "invasão" } }),
    );
    expect(comInterno).toEqual({ erros: expect.objectContaining({ campos: expect.any(String) }) });
    const ok = await abrirChamadoPeloCliente(
      A.colega,
      dados({ servicoId: servicoComCampos, assunto: "Abertura com campo visível", campos: { [campoVisivel]: "Banco X" } }),
    );
    if (!("id" in ok)) throw new Error(JSON.stringify(ok.erros));
    expect(await banco.chamadoValorCampo.count({ where: { chamadoId: ok.id } })).toBe(1);
  });

  it("envio duplo (inclusive simultâneo) em 10 s devolve o mesmo chamado", async () => {
    const d = dados({ assunto: `Envio duplo ${sufixo()} do portal` });
    const [r1, r2] = await Promise.all([abrirChamadoPeloCliente(A.colega, d), abrirChamadoPeloCliente(A.colega, d)]);
    const r3 = await abrirChamadoPeloCliente(A.colega, d);
    expect(r1).toEqual(r2);
    expect(r1).toEqual(r3);
    expect(await banco.chamado.count({ where: { solicitanteId: A.colega, assunto: d.assunto as string } })).toBe(1);
  });

  it("agente, cliente bloqueado e id inválido não abrem pelo portal", async () => {
    await expect(abrirChamadoPeloCliente(n1.id, dados())).rejects.toBeInstanceOf(ErroPermissao);
    const bloqueado = await pessoaCliente(A.orgId);
    await banco.pessoa.update({ where: { id: bloqueado }, data: { situacaoAcesso: "BLOQUEADA" } });
    await expect(abrirChamadoPeloCliente(bloqueado, dados())).rejects.toBeInstanceOf(ErroPermissao);
    await expect(abrirChamadoPeloCliente("x", dados())).rejects.toThrow();
  });
});

describe("aprovar solução (critério 7)", () => {
  it("solicitante aprova: Resolvido → Fechado, com evento e datas", async () => {
    const c = await resolvido(A.comum, A.orgId);
    await aprovarSolucao(A.comum, c.id, 9);
    const depois = await banco.chamado.findUniqueOrThrow({ where: { id: c.id } });
    expect(depois.status).toBe("FECHADO");
    expect(depois.fechadoEm).not.toBeNull();
    expect(depois.resolvidoEm).not.toBeNull();
    const evento = await banco.interacao.findFirstOrThrow({ where: { chamadoId: c.id, evento: "STATUS_ALTERADO" }, orderBy: { criadoEm: "desc" } });
    expect(evento).toMatchObject({ autorId: A.comum, depois: { status: "FECHADO", motivo: "Solução aprovada pelo cliente" } });
    const linha = await linhaDoTempoDoCliente(A.comum, c.id);
    expect(linha?.at(-1)).toMatchObject({ tipo: "status", rotulo: "Fechado" });
  });

  it("grava a avaliação (D-049): nota e comentário; nota baixa sem comentário é recusada", async () => {
    const c = await resolvido(A.comum, A.orgId);
    await expect(aprovarSolucao(A.comum, c.id, 6, "  ")).rejects.toThrow(/notas de 0 a 6/);
    await expect(aprovarSolucao(A.comum, c.id, "")).rejects.toThrow(/nota de 0 a 10/);
    await expect(aprovarSolucao(A.comum, c.id, 11)).rejects.toThrow(/nota de 0 a 10/);
    await expect(aprovarSolucao(A.comum, c.id, "7.5")).rejects.toThrow(/nota de 0 a 10/);
    expect((await banco.chamado.findUniqueOrThrow({ where: { id: c.id } })).status).toBe("RESOLVIDO");
    await aprovarSolucao(A.comum, c.id, "3", "Demorou para responder.");
    const depois = await banco.chamado.findUniqueOrThrow({ where: { id: c.id } });
    expect(depois).toMatchObject({ status: "FECHADO", avaliacaoNota: 3, avaliacaoComentario: "Demorou para responder." });
    expect(depois.avaliadoEm).not.toBeNull();
  });

  it("nota alta dispensa comentário; o banco recusa nota fora de 0 a 10", async () => {
    const c = await resolvido(A.comum, A.orgId);
    await aprovarSolucao(A.comum, c.id, 10);
    expect(await banco.chamado.findUniqueOrThrow({ where: { id: c.id } })).toMatchObject({ avaliacaoNota: 10, avaliacaoComentario: null });
    await expect(banco.chamado.update({ where: { id: c.id }, data: { avaliacaoNota: 11 } })).rejects.toThrow();
  });

  it("observador e gestor não aprovam; outra empresa recebe 'não encontrado'", async () => {
    const c = await resolvido(A.comum, A.orgId, { observadorIds: [A.observador] });
    await expect(aprovarSolucao(A.observador, c.id, 9)).rejects.toThrow(/Só quem abriu/);
    await expect(aprovarSolucao(A.gestor, c.id, 9)).rejects.toThrow(/Só quem abriu/);
    await expect(aprovarSolucao(B.gestor, c.id, 9)).rejects.toThrow(/não encontrado/);
    await expect(aprovarSolucao(A.comum, randomUUID(), 9)).rejects.toThrow(/não encontrado/);
    expect((await banco.chamado.findUniqueOrThrow({ where: { id: c.id } })).status).toBe("RESOLVIDO");
  });

  it("fora de Resolvido é recusado (ex.: o agente reabriu enquanto o cliente olhava)", async () => {
    const c = await resolvido(A.comum, A.orgId);
    await responder(n1, c.id, "Reabrindo para conferir.");
    await expect(aprovarSolucao(A.comum, c.id, 9)).rejects.toThrow(/não está mais aguardando/);
    const novo = await abrir(A.comum, A.orgId);
    await expect(aprovarSolucao(A.comum, novo.id, 9)).rejects.toThrow(/não está mais aguardando/);
  });
});

describe("não resolvido (critério 8)", () => {
  it("comentário vira mensagem pública; volta a Em atendimento e aguardando agente", async () => {
    const c = await resolvido(A.comum, A.orgId);
    await recusarSolucao(A.comum, c.id, "O saldo continua divergente.");
    const depois = await banco.chamado.findUniqueOrThrow({ where: { id: c.id } });
    expect(depois.status).toBe("EM_ATENDIMENTO");
    expect(depois.resolvidoEm).toBeNull();
    expect(depois.aguardandoAgenteDesde).not.toBeNull();
    const msg = await banco.interacao.findFirstOrThrow({ where: { chamadoId: c.id, tipo: "MENSAGEM_PUBLICA" }, orderBy: { criadoEm: "desc" } });
    expect(msg).toMatchObject({ autorId: A.comum, texto: "O saldo continua divergente." });
    const evento = await banco.interacao.findFirstOrThrow({ where: { chamadoId: c.id, evento: "STATUS_ALTERADO" }, orderBy: { criadoEm: "desc" } });
    expect(evento.depois).toMatchObject({ status: "EM_ATENDIMENTO", motivo: "Cliente informou que não foi resolvido" });
  });

  it("comentário obrigatório; só o solicitante; só em Resolvido", async () => {
    const c = await resolvido(A.comum, A.orgId, { observadorIds: [A.observador] });
    await expect(recusarSolucao(A.comum, c.id, "   ")).rejects.toThrow(/Conte o que/);
    await expect(recusarSolucao(A.observador, c.id, "Não resolveu.")).rejects.toThrow(/Só quem abriu/);
    await expect(recusarSolucao(A.gestor, c.id, "Não resolveu.")).rejects.toThrow(/Só quem abriu/);
    await expect(recusarSolucao(B.comum, c.id, "Não resolveu.")).rejects.toThrow(/não encontrado/);
    await aprovarSolucao(A.comum, c.id, 9);
    await expect(recusarSolucao(A.comum, c.id, "Mudei de ideia.")).rejects.toThrow(/não está mais aguardando/);
    expect(await banco.interacao.count({ where: { chamadoId: c.id, tipo: "MENSAGEM_PUBLICA", autorId: { not: n1.id } } })).toBe(0);
  });
});

describe("lista e Início (critério 10)", () => {
  let E: Empresa;
  beforeAll(async () => {
    E = await montarEmpresa();
  });

  const numeros = (itens: { numero: number }[] | undefined) => (itens ?? []).map((i) => i.numero).sort((a, b) => a - b);

  it("cliente comum lista só os seus (solicitante ou observador), nunca interno", async () => {
    const doColega = await abrir(E.colega, E.orgId);
    const comoObservador = await abrir(E.colega, E.orgId, { observadorIds: [E.comum] });
    const lista = await listarChamadosDoCliente(E.comum);
    expect(lista?.ehGestor).toBe(false);
    expect(numeros(lista?.itens)).toEqual(numeros([E.chamado, comoObservador]));
    expect(numeros(lista?.itens)).not.toContain(doColega.numero);
    expect(numeros(lista?.itens)).not.toContain(E.interno.numero);
    // pedir "empresa" sem ser gestor não amplia nada
    expect(numeros((await listarChamadosDoCliente(E.comum, { escopo: "empresa" }))?.itens)).toEqual(numeros(lista?.itens));
  });

  it("gestor: 'meus' só os dele; 'empresa' todos da empresa, sem internos e sem outra empresa", async () => {
    const doGestor = await abrir(E.gestor, E.orgId);
    const meus = await listarChamadosDoCliente(E.gestor);
    expect(meus?.ehGestor).toBe(true);
    expect(numeros(meus?.itens)).toEqual([doGestor.numero]);
    const empresa = await listarChamadosDoCliente(E.gestor, { escopo: "empresa" });
    expect(empresa?.escopo).toBe("empresa");
    const todos = await banco.chamado.findMany({ where: { organizacaoId: E.orgId, interno: false }, select: { numero: true } });
    expect(numeros(empresa?.itens)).toEqual(numeros(todos));
    expect(empresa?.itens.some((i) => i.numero === A.chamado.numero || i.numero === E.interno.numero)).toBe(false);
    expect(empresa?.itens.find((i) => i.numero === E.chamado.numero)?.solicitante).toBeTruthy();
  });

  it("busca por número e por assunto; filtro de status; valores estranhos não quebram", async () => {
    const c = await abrir(E.comum, E.orgId, { assunto: `Assunto buscável ${sufixo()}` });
    expect(numeros((await listarChamadosDoCliente(E.comum, { busca: `#${c.numero}` }))?.itens)).toEqual([c.numero]);
    expect(numeros((await listarChamadosDoCliente(E.comum, { busca: "assunto BUSCÁVEL" }))?.itens)).toEqual([c.numero]);
    // número de outra empresa não aparece
    expect((await listarChamadosDoCliente(E.comum, { busca: String(A.chamado.numero) }))?.itens).toEqual([]);
    await alterarStatus(n1, c.id, "CANCELADO", { motivo: "Cancelado no teste." });
    const cancelados = await listarChamadosDoCliente(E.comum, { status: "cancelados" });
    expect(numeros(cancelados?.itens)).toEqual([c.numero]);
    expect(cancelados?.itens[0].status).toBe("Cancelado");
    const total = (await listarChamadosDoCliente(E.comum))?.total;
    for (const status of ["toString", "__proto__", "x"]) {
      expect((await listarChamadosDoCliente(E.comum, { status }))?.total).toBe(total);
    }
    expect((await listarChamadosDoCliente(E.comum, { busca: "9".repeat(40), pagina: -3 }))?.pagina).toBe(1);
  });

  it("paginação de 20 em 20", async () => {
    const muito = await pessoaCliente(E.orgId);
    for (let i = 0; i < 21; i++) await abrir(muito, E.orgId, { assunto: `Chamado da paginação ${i}` });
    const p1 = await listarChamadosDoCliente(muito);
    const p2 = await listarChamadosDoCliente(muito, { pagina: 2 });
    expect([p1?.itens.length, p1?.paginas, p1?.total]).toEqual([20, 2, 21]);
    expect(p2?.itens.length).toBe(1);
    expect((await listarChamadosDoCliente(muito, { pagina: 99 }))?.pagina).toBe(2);
  });

  it("Início: aguardando (Aguardando cliente + Resolvido do solicitante), abertos e resolvidos recentes", async () => {
    const quem = await pessoaCliente(E.orgId);
    const aberto = await abrir(quem, E.orgId);
    const aguardando = await abrir(quem, E.orgId);
    await assumir(n1, aguardando.id);
    await responder(n1, aguardando.id, "Preciso do extrato.", "AGUARDAR_CLIENTE");
    const paraAprovar = await resolvido(quem, E.orgId);
    const fechado = await resolvido(quem, E.orgId);
    await aprovarSolucao(quem, fechado.id, 9);
    const observado = await resolvido(E.colega, E.orgId, { observadorIds: [quem] });

    const inicio = await inicioDoCliente(quem);
    expect(numeros(inicio?.aguardando)).toEqual(numeros([aguardando, paraAprovar]));
    expect(numeros(inicio?.abertos)).toEqual([aberto.numero]);
    expect(numeros(inicio?.resolvidosRecentes)).toEqual(numeros([fechado, observado]));
  });

  it("agente, cliente bloqueado e id inválido não têm lista nem Início", async () => {
    expect(await listarChamadosDoCliente(n1.id)).toBeNull();
    expect(await inicioDoCliente(n1.id)).toBeNull();
    expect(await listarChamadosDoCliente("x")).toBeNull();
    const bloqueado = await pessoaCliente(E.orgId);
    await banco.pessoa.update({ where: { id: bloqueado }, data: { situacaoAcesso: "BLOQUEADA" } });
    expect(await inicioDoCliente(bloqueado)).toBeNull();
  });
});

// ─── Visão de cliente para agente (D-048) ──────────────────────────────────

describe("agente com portal.usar_como_cliente (D-048)", () => {
  let adminId = "";
  let conciliador = "";

  beforeAll(async () => {
    conciliador = (
      await banco.organizacao.create({
        data: {
          tipo: "EMPRESA",
          nomeFantasia: `Empresa dos agentes ${sufixo()}`,
          razaoSocial: "Empresa dos Agentes Ltda",
          cnpjCpf: completarCnpj(String(Math.floor(Math.random() * 1e8)).padStart(8, "0") + "0001"),
        },
      })
    ).id;
    adminId = (
      await banco.pessoa.create({
        data: {
          nome: `Admin portal ${sufixo()}`,
          email: `adm-${randomUUID()}@conciliadorcontabil.com.br`,
          tipo: "AGENTE",
          perfilAcessoId: perfis.get("Administradores")!,
          situacaoAcesso: "ATIVA",
          vinculos: { create: { organizacaoId: conciliador } },
        },
      })
    ).id;
  });

  const dados = { servicoId: "", assunto: "Teste da visão de cliente", descricao: "Chamado de teste aberto por agente." };

  it("Administradores tem a permissão; N1 não", async () => {
    expect(await pessoaDoPortal(adminId)).toEqual({ id: adminId, tipo: "AGENTE", empresasGestor: [] });
    expect(await pessoaDoPortal(n1.id)).toBeNull();
  });

  it("abre pelo portal: origem Portal, público, empresa dos agentes, fila de entrada", async () => {
    const r = await abrirChamadoPeloCliente(adminId, { ...dados, servicoId });
    if (!("id" in r)) throw new Error(JSON.stringify(r.erros));
    const c = await banco.chamado.findUniqueOrThrow({ where: { id: r.id }, include: { equipe: true } });
    expect(c).toMatchObject({ origem: "PORTAL", interno: false, solicitanteId: adminId, organizacaoId: conciliador, status: "NOVO" });
    expect(c.equipe.nome).toBe("Suporte – N1");
    expect(await papelDoCliente(adminId, r.id)).toBe("SOLICITANTE");
    expect(numerosDe((await listarChamadosDoCliente(adminId))?.itens)).toContain(r.numero);
  });

  it("nunca é gestor: não vê chamados de outros da empresa dos agentes nem de clientes", async () => {
    const colega = await abrirChamado(n1, {
      solicitanteId: n1.id,
      servicoId,
      assunto: "Interno de outro agente",
      descricao: "x",
      origem: "INTERNO",
    });
    if (!("id" in colega)) throw new Error(JSON.stringify(colega.erros));
    expect(await papelDoCliente(adminId, colega.id)).toBeNull();
    expect(await papelDoCliente(adminId, A.chamado.id)).toBeNull();
    expect((await listarChamadosDoCliente(adminId, { escopo: "empresa" }))?.ehGestor).toBe(false);
  });

  it("na conversa do portal, a mensagem do agente solicitante aparece do lado do cliente", async () => {
    const r = await abrirChamadoPeloCliente(adminId, { ...dados, servicoId, assunto: "Conversa da visão de cliente" });
    if (!("id" in r)) throw new Error(JSON.stringify(r.erros));
    await registrarMensagemDoCliente(adminId, r.id, "Mensagem como cliente.");
    await assumir(n1, r.id);
    await responder(n1, r.id, "Resposta do suporte.");
    const linha = (await linhaDoTempoDoCliente(adminId, r.id)) ?? [];
    const msgs = linha.filter((i) => i.tipo === "mensagem") as { texto: string; daEquipe: boolean }[];
    expect(msgs.map((m) => [m.texto, m.daEquipe])).toEqual([
      ["Mensagem como cliente.", false],
      ["Resposta do suporte.", true],
    ]);
  });

  it("perdendo a permissão (perfil sem ela), perde o portal na hora", async () => {
    const semPermissao = await banco.pessoa.create({
      data: {
        nome: `Agente sem portal ${sufixo()}`,
        email: `asp-${randomUUID()}@conciliadorcontabil.com.br`,
        tipo: "AGENTE",
        perfilAcessoId: perfis.get("Supervisor")!,
        situacaoAcesso: "ATIVA",
        vinculos: { create: { organizacaoId: conciliador } },
      },
    });
    await expect(abrirChamadoPeloCliente(semPermissao.id, { ...dados, servicoId })).rejects.toBeInstanceOf(ErroPermissao);
    expect(await listarChamadosDoCliente(semPermissao.id)).toBeNull();
    expect(await inicioDoCliente(semPermissao.id)).toBeNull();
  });
});

function numerosDe(itens: { numero: number }[] | undefined) {
  return (itens ?? []).map((i) => i.numero);
}

// ─── Texto formatado (D-052) ────────────────────────────────────────────────

describe("mensagem formatada do agente (D-052)", () => {
  it("grava o HTML limpo e o texto puro; o portal recebe a versão limpa; nota formatada não vaza", async () => {
    const c = await abrir(A.comum, A.orgId);
    await assumir(n1, c.id);
    await responder(n1, c.id, { html: '<p><strong>Olá</strong><script>alert(1)</script></p><ul><li>passo um</li></ul><a href="javascript:x()">link</a>' });
    await registrarNotaInterna(n1, c.id, { html: "<p><em>NOTA_FORMATADA_SECRETA</em></p>" });
    const [msg] = await banco.interacao.findMany({ where: { chamadoId: c.id, tipo: "MENSAGEM_PUBLICA" } });
    expect(msg.html).toBe("<p><strong>Olá</strong></p><ul><li>passo um</li></ul>link");
    expect(msg.texto).toBe("Olá\n- passo um\nlink");
    const linha = (await linhaDoTempoDoCliente(A.comum, c.id)) ?? [];
    expect(linha.find((i) => i.tipo === "mensagem")).toMatchObject({ html: msg.html, daEquipe: true });
    expect(JSON.stringify(linha)).not.toContain("NOTA_FORMATADA_SECRETA");
  });

  it("HTML sem texto (só marcação ou script) é recusado como mensagem vazia", async () => {
    const c = await abrir(A.comum, A.orgId);
    await expect(responder(n1, c.id, { html: "<p><script>alert(1)</script></p>" })).rejects.toThrow(/Escreva a resposta/);
    await expect(registrarNotaInterna(n1, c.id, { html: "<p> </p>" })).rejects.toThrow(/Escreva a nota/);
  });
});

// ─── Critério 9: cliente fora do atendimento; agente sem permissão fora do portal ─────────────

describe("acesso cruzado (critério 9, com a D-048)", () => {
  it("cliente logado é recusado por todo serviço do atendimento", async () => {
    const cliente = (await carregarPessoaLogada(A.comum))!;
    const id = A.chamado.id;
    const tentativas: [string, () => Promise<unknown>][] = [
      ["abrir", () => abrirChamado(cliente, { solicitanteId: A.comum, servicoId, assunto: "Tentativa do cliente", descricao: "x", origem: "TELEFONE" })],
      ["responder", () => responder(cliente, id, "Resposta como se fosse agente")],
      ["nota interna", () => registrarNotaInterna(cliente, id, "Nota como se fosse agente")],
      ["assumir", () => assumir(cliente, id)],
      ["status", () => alterarStatus(cliente, id, "RESOLVIDO")],
    ];
    for (const [nome, tentar] of tentativas) {
      await expect(tentar(), nome).rejects.toBeInstanceOf(ErroPermissao);
    }
    expect(await banco.interacao.count({ where: { chamadoId: id, autorId: A.comum, tipo: "NOTA_INTERNA" } })).toBe(0);
  });

  it("agente sem portal.usar_como_cliente não responde, não aprova nem recusa pelo portal", async () => {
    expect(agenteNoPortal(n1)).toBe(false);
    const c = await abrir(A.comum, A.orgId);
    await expect(registrarMensagemDoCliente(n1.id, c.id, "Como se fosse o cliente")).rejects.toThrow();
    await expect(aprovarSolucao(n1.id, c.id, 10)).rejects.toThrow(/não encontrado/);
    await expect(recusarSolucao(n1.id, c.id, "Como se fosse o cliente")).rejects.toThrow(/não encontrado/);
    expect(await banco.interacao.count({ where: { chamadoId: c.id, autorId: n1.id, tipo: { not: "EVENTO" } } })).toBe(0);
  });

  it("agenteNoPortal: só agente ativo, não excluído e com a permissão", () => {
    const base = { tipo: "AGENTE" as const, situacaoAcesso: "ATIVA" as const, excluida: false, permissoes: new Set(["portal.usar_como_cliente"]) };
    expect(agenteNoPortal(base)).toBe(true);
    expect(agenteNoPortal({ ...base, tipo: "CLIENTE" })).toBe(false);
    expect(agenteNoPortal({ ...base, situacaoAcesso: "BLOQUEADA" })).toBe(false);
    expect(agenteNoPortal({ ...base, excluida: true })).toBe(false);
    expect(agenteNoPortal({ ...base, permissoes: new Set<string>() })).toBe(false);
  });
});

// ─── Verificação independente do testador (24/11/2026): bordas dos critérios 1, 5, 6, 7, 10 e D-048/D-050 ──────

describe("testador: bordas do portal", () => {
  it("critério 1: aprovar, recusar e responder no chamado de outra empresa dão exatamente a mensagem de inexistente", async () => {
    const c = await resolvido(A.comum, A.orgId);
    const msg = (p: Promise<unknown>) => p.then(() => "aceito", (e: Error) => e.message);
    const inexistente = {
      aprovar: await msg(aprovarSolucao(B.comum, randomUUID(), 9)),
      recusar: await msg(recusarSolucao(B.comum, randomUUID(), "Não resolveu.")),
      responder: await msg(registrarMensagemDoCliente(B.comum, randomUUID(), "Oi")),
    };
    for (const quem of [B.comum, B.observador, B.gestor]) {
      expect(await msg(aprovarSolucao(quem, c.id, 9))).toBe(inexistente.aprovar);
      expect(await msg(recusarSolucao(quem, c.id, "Não resolveu."))).toBe(inexistente.recusar);
      expect(await msg(registrarMensagemDoCliente(quem, c.id, "Oi"))).toBe(inexistente.responder);
    }
    expect((await banco.chamado.findUniqueOrThrow({ where: { id: c.id } })).status).toBe("RESOLVIDO");
  });

  it("critério 1: gestor de B não encontra o chamado de A pela lista da empresa, pela busca nem no Início", async () => {
    const porNumero = await listarChamadosDoCliente(B.gestor, { escopo: "empresa", busca: String(A.chamado.numero) });
    expect(porNumero?.itens).toEqual([]);
    const porAssunto = await listarChamadosDoCliente(B.gestor, { escopo: "empresa", busca: "Chamado do teste do portal" });
    expect(porAssunto?.itens.some((i) => i.numero === A.chamado.numero)).toBe(false);
    const inicio = await inicioDoCliente(B.gestor);
    const todos = [...(inicio?.aguardando ?? []), ...(inicio?.abertos ?? []), ...(inicio?.resolvidosRecentes ?? [])];
    expect(todos.some((i) => i.numero === A.chamado.numero)).toBe(false);
  });

  it("critério 10: o Início do gestor mostra só os chamados dele (não os da empresa inteira)", async () => {
    const doColega = await abrir(A.colega, A.orgId);
    const doGestor = await abrir(A.gestor, A.orgId);
    const abertos = ((await inicioDoCliente(A.gestor))?.abertos ?? []).map((i) => i.numero);
    expect(abertos).toContain(doGestor.numero);
    expect(abertos).not.toContain(doColega.numero);
    expect(abertos).not.toContain(A.chamado.numero);
  });

  it("critério 5: assunto com 10 e 150 caracteres passa; 9 e 151 são recusados; serviço inativo é recusado", async () => {
    const base = { servicoId, descricao: "Descrição fictícia de limite." };
    for (const assunto of ["a".repeat(9), "b".repeat(151)]) {
      expect(await abrirChamadoPeloCliente(A.colega, { ...base, assunto })).toEqual({ erros: expect.objectContaining({ assunto: expect.any(String) }) });
    }
    for (const assunto of [`L${sufixo()}`.padEnd(10, "x"), `M${sufixo()}`.padEnd(150, "y")]) {
      const r = await abrirChamadoPeloCliente(A.colega, { ...base, assunto });
      expect("id" in r, `assunto com ${assunto.length}`).toBe(true);
    }
    const inativo = (await banco.servico.create({ data: { nome: `Serviço inativo ${sufixo()}`, ativo: false } })).id;
    expect(await abrirChamadoPeloCliente(A.colega, { ...base, servicoId: inativo, assunto: "Serviço inativo no portal" })).toEqual({
      erros: expect.objectContaining({ servicoId: expect.any(String) }),
    });
  });

  it("critério 5: passado o intervalo de 10 s, o mesmo envio cria um chamado novo", async () => {
    const d = { servicoId, assunto: `Reenvio tardio ${sufixo()} portal`, descricao: "Mesmo texto." };
    const r1 = await abrirChamadoPeloCliente(A.colega, d);
    if (!("id" in r1)) throw new Error(JSON.stringify(r1.erros));
    await banco.$executeRaw`UPDATE chamado SET "criadoEm" = now() - interval '11 seconds' WHERE id = ${r1.id}::uuid`;
    const r2 = await abrirChamadoPeloCliente(A.colega, d);
    if (!("id" in r2)) throw new Error(JSON.stringify(r2.erros));
    expect(r2.id).not.toBe(r1.id);
    expect(await banco.chamado.count({ where: { solicitanteId: A.colega, assunto: d.assunto } })).toBe(2);
  });

  it("critério 6: observador responde em Resolvido (volta a Em atendimento); ninguém responde em Fechado", async () => {
    const c = await resolvido(A.comum, A.orgId, { observadorIds: [A.observador] });
    await registrarMensagemDoCliente(A.observador, c.id, "Do observador, ainda com dúvida.");
    const depois = await banco.chamado.findUniqueOrThrow({ where: { id: c.id } });
    expect(depois.status).toBe("EM_ATENDIMENTO");
    expect(depois.aguardandoAgenteDesde).not.toBeNull();

    const f = await resolvido(A.comum, A.orgId, { observadorIds: [A.observador] });
    await aprovarSolucao(A.comum, f.id, 10);
    for (const quem of [A.comum, A.observador, A.gestor]) {
      await expect(registrarMensagemDoCliente(quem, f.id, "Depois de fechado")).rejects.toThrow(/encerrado/);
    }
    expect(await banco.interacao.count({ where: { chamadoId: f.id, texto: "Depois de fechado" } })).toBe(0);
  });

  it("critério 7: duas aprovações simultâneas fecham uma vez só; aprovar e recusar juntos têm um único efeito", async () => {
    const c = await resolvido(A.comum, A.orgId);
    const duas = await Promise.allSettled([aprovarSolucao(A.comum, c.id, 9), aprovarSolucao(A.comum, c.id, 8)]);
    expect(duas.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await banco.interacao.count({ where: { chamadoId: c.id, evento: "STATUS_ALTERADO", depois: { path: ["status"], equals: "FECHADO" } } })).toBe(1);

    const d = await resolvido(A.comum, A.orgId);
    const mistas = await Promise.allSettled([aprovarSolucao(A.comum, d.id, 9), recusarSolucao(A.comum, d.id, "Ainda com erro.")]);
    expect(mistas.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const recusou = mistas[1].status === "fulfilled";
    expect((await banco.chamado.findUniqueOrThrow({ where: { id: d.id } })).status).toBe(recusou ? "EM_ATENDIMENTO" : "FECHADO");
    expect(await banco.interacao.count({ where: { chamadoId: d.id, texto: "Ainda com erro." } })).toBe(recusou ? 1 : 0);
  });

  it("D-050: chamado marcado Urgente pelo agente não expõe urgência ao cliente (tela, conversa, lista e Início)", async () => {
    const c = await abrir(A.comum, A.orgId, { assunto: "Chamado marcado pelo agente" });
    await alterarDados(n1, c.id, { urgencia: "URGENTE" });
    expect((await banco.chamado.findUniqueOrThrow({ where: { id: c.id } })).urgencia).toBe("URGENTE");
    const lista = await listarChamadosDoCliente(A.comum, { busca: String(c.numero) });
    expect(lista?.itens.map((i) => i.numero)).toEqual([c.numero]);
    for (const parte of [await chamadoParaCliente(A.comum, c.id), await linhaDoTempoDoCliente(A.comum, c.id), lista, await inicioDoCliente(A.comum)]) {
      expect(JSON.stringify(parte)).not.toMatch(/urgen/i);
    }
  });

  it("D-048: agente com a permissão, mas bloqueado ou excluído, perde o portal", async () => {
    const adm = await banco.pessoa.create({
      data: {
        nome: `Admin bloqueado ${sufixo()}`,
        email: `admb-${randomUUID()}@conciliadorcontabil.com.br`,
        tipo: "AGENTE",
        perfilAcessoId: perfis.get("Administradores")!,
        situacaoAcesso: "ATIVA",
        vinculos: { create: { organizacaoId: A.orgId } },
      },
    });
    expect(await pessoaDoPortal(adm.id)).not.toBeNull();
    await banco.pessoa.update({ where: { id: adm.id }, data: { situacaoAcesso: "BLOQUEADA" } });
    expect(await pessoaDoPortal(adm.id)).toBeNull();
    await expect(abrirChamadoPeloCliente(adm.id, { servicoId, assunto: "Admin bloqueado no portal", descricao: "x" })).rejects.toBeInstanceOf(ErroPermissao);
    await banco.pessoa.update({ where: { id: adm.id }, data: { situacaoAcesso: "ATIVA", excluidoEm: new Date() } });
    expect(await pessoaDoPortal(adm.id)).toBeNull();
    expect(await listarChamadosDoCliente(adm.id)).toBeNull();
  });
});

// ─── Correções da revisão do auditor e do testador (24/11/2026) ─────────────

describe("correções da revisão", () => {
  it("M1: agente com a permissão do portal e observador de chamado de cliente não o vê nem responde pelo portal", async () => {
    const admin = await banco.pessoa.create({
      data: {
        nome: `Admin observador ${sufixo()}`,
        email: `ao-${randomUUID()}@conciliadorcontabil.com.br`,
        tipo: "AGENTE",
        perfilAcessoId: perfis.get("Administradores")!,
        situacaoAcesso: "ATIVA",
      },
    });
    const c = await abrir(A.comum, A.orgId, { observadorIds: [admin.id] });
    expect(await pessoaDoPortal(admin.id)).not.toBeNull();
    expect(await papelDoCliente(admin.id, c.id)).toBeNull();
    expect((await listarChamadosDoCliente(admin.id))?.itens.map((i) => i.numero)).not.toContain(c.numero);
    const inicio = await inicioDoCliente(admin.id);
    expect([...inicio!.abertos, ...inicio!.aguardando].map((i) => i.numero)).not.toContain(c.numero);
    await expect(registrarMensagemDoCliente(admin.id, c.id, "Pelo caminho do cliente")).rejects.toThrow("Chamado não encontrado.");
  });

  it("mensagens do portal dizem 'chamado' (D-013, D-017)", async () => {
    const c = await abrir(A.comum, A.orgId);
    await alterarStatus(n1, c.id, "CANCELADO", { motivo: "Cancelado no teste." });
    await expect(registrarMensagemDoCliente(A.comum, c.id, "x")).rejects.toThrow("Este chamado já foi encerrado. Abra um novo chamado.");
    await expect(registrarMensagemDoCliente(B.comum, A.chamado.id, "x")).rejects.toThrow("Chamado não encontrado.");
    await expect(aprovarSolucao(A.comum, randomUUID(), 10)).rejects.toThrow("Chamado não encontrado.");
  });

  it("editar ação interna formatada apaga a versão formatada e guarda o texto anterior", async () => {
    const c = await abrir(A.comum, A.orgId);
    await registrarNotaInterna(n1, c.id, { html: "<p><strong>Versão 1</strong></p>" });
    const nota = await banco.interacao.findFirstOrThrow({ where: { chamadoId: c.id, tipo: "NOTA_INTERNA" } });
    expect(nota.html).toBe("<p><strong>Versão 1</strong></p>");
    await editarNotaInterna(n1, nota.id, "Versão 2");
    const depois = await banco.interacao.findUniqueOrThrow({ where: { id: nota.id }, include: { versoes: true } });
    expect(depois).toMatchObject({ texto: "Versão 2", html: null });
    expect(depois.versoes.map((v) => v.textoAnterior)).toEqual(["Versão 1"]);
  });
});
