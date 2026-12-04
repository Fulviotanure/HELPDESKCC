// Tickets nas telas da pessoa e da empresa (fase 5, D-061 e D-073): contagem, filtro Todos/Abertos/Concluídos, paginação,
// solicitante adicional, isolamento entre empresas e permissão chamados.ver_todos.
import { randomUUID } from "node:crypto";
import type { StatusChamado } from "@/generated/prisma/enums";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { banco } from "@/lib/banco";
import { ITENS_POR_PAGINA } from "@/lib/busca";
import { inicializarFabrica } from "@/modulos/acesso/inicializacao";
import { carregarPessoaLogada, type PessoaLogada } from "@/modulos/acesso/sessao";
import { completarCnpj } from "@/modulos/documentos/cnpj-cpf";
import { ErroPermissao } from "@/modulos/permissoes/regras";
import { contarTicketsDaEmpresa, contarTicketsDaPessoa, contarTicketsDoAgente, contarTicketsPorPessoaDaEmpresa, ticketsDaEmpresa, ticketsDaPessoa, ticketsDoAgente } from "./ficha";
import { abrirChamado } from "./servico";

const sufixo = () => randomUUID().slice(0, 6);

let n1: PessoaLogada;
let semVerTodos: PessoaLogada;
let cliente: PessoaLogada;
let filaId = "";
let servicoId = "";
let orgA = "";
let orgB = "";
let ana = "";
let bia = "";
let carlos = "";
/** Números dos tickets de teste, por rótulo. */
const nums: Record<string, number> = {};

async function empresa(nome: string) {
  return (
    await banco.organizacao.create({
      data: { tipo: "EMPRESA", nomeFantasia: `${nome} ${sufixo()}`, razaoSocial: `${nome} Ltda`, cnpjCpf: completarCnpj(String(Math.floor(Math.random() * 1e8)).padStart(8, "0") + "0001") },
    })
  ).id;
}

async function pessoaCliente(nome: string, organizacaoId: string) {
  return (
    await banco.pessoa.create({
      data: {
        nome: `${nome} ${sufixo()}`,
        email: `cl-${randomUUID()}@cliente.exemplo`,
        tipo: "CLIENTE",
        perfilAcessoId: (await banco.perfilAcesso.findFirstOrThrow({ where: { nome: "Clientes" } })).id,
        situacaoAcesso: "ATIVA",
        vinculos: { create: { organizacaoId } },
      },
    })
  ).id;
}

async function agenteComPerfil(perfilAcessoId: string, nome: string) {
  const p = await banco.pessoa.create({
    data: { nome: `${nome} ${sufixo()}`, email: `ag-${randomUUID()}@conciliadorcontabil.com.br`, tipo: "AGENTE", perfilAcessoId, situacaoAcesso: "ATIVA", equipes: { create: { equipeId: filaId } } },
  });
  return (await carregarPessoaLogada(p.id))!;
}

/** Abre pelo serviço e leva o ticket ao status pedido direto no banco (o teste só lê). */
async function ticket(rotulo: string, solicitanteId: string, organizacaoId: string, status: StatusChamado = "NOVO", urgencia: "NORMAL" | "URGENTE" = "NORMAL") {
  const r = await abrirChamado(n1, { solicitanteId, organizacaoId, servicoId, assunto: `Ticket ${rotulo} da ficha ${sufixo()}`, descricao: "Descrição fictícia." });
  if (!("id" in r)) throw new Error(JSON.stringify(r.erros));
  await banco.chamado.update({ where: { id: r.id }, data: { status, urgencia } });
  nums[rotulo] = (await banco.chamado.findUniqueOrThrow({ where: { id: r.id } })).numero;
  return r.id;
}

const numeros = (itens: { numero: number }[]) => itens.map((i) => i.numero).sort((a, b) => a - b);
const esperados = (...rotulos: string[]) => rotulos.map((r) => nums[r]).sort((a, b) => a - b);

beforeAll(async () => {
  await inicializarFabrica(banco, undefined);
  filaId = (await banco.equipe.findFirstOrThrow({ where: { nome: "Suporte – N1" } })).id;
  n1 = await agenteComPerfil((await banco.perfilAcesso.findFirstOrThrow({ where: { nome: "Suporte – N1" } })).id, "Agente ficha");
  const semPermissao = await banco.perfilAcesso.create({
    data: { nome: `Sem ver todos ${randomUUID()}`, tipo: "AGENTE", permissoes: { create: [{ chave: "pessoas.ver" }, { chave: "organizacoes.ver" }] } },
  });
  semVerTodos = await agenteComPerfil(semPermissao.id, "Agente sem ver todos");
  servicoId = (await banco.servico.create({ data: { nome: `Serviço ficha ${sufixo()}` } })).id;

  orgA = await empresa("Empresa ficha A");
  orgB = await empresa("Empresa ficha B");
  ana = await pessoaCliente("Ana ficha", orgA);
  bia = await pessoaCliente("Bia ficha", orgA);
  carlos = await pessoaCliente("Carlos ficha", orgB);
  cliente = (await carregarPessoaLogada(ana))!;

  // Ana: dois abertos, um resolvido, dois fechados. Bia abre um (aguardando cliente) e põe Ana como solicitante adicional.
  await ticket("A1", ana, orgA, "NOVO", "URGENTE");
  await ticket("A2", ana, orgA, "EM_ATENDIMENTO");
  await ticket("A3", ana, orgA, "RESOLVIDO");
  await ticket("A4", ana, orgA, "FECHADO");
  await ticket("A5", ana, orgA, "FECHADO");
  const idB1 = await ticket("B1", bia, orgA, "AGUARDANDO_CLIENTE");
  await banco.chamadoSolicitante.create({ data: { chamadoId: idB1, pessoaId: ana } });
  await ticket("C1", carlos, orgB, "NOVO");
  // O último a mexer sobe para o topo (ordem por atualização).
  await banco.chamado.update({ where: { numero: nums.A2 }, data: { justificativa: "tocado por último" } });
});

afterAll(async () => {
  await banco.$disconnect();
});

describe("tickets da pessoa", () => {
  it("conta e lista os tickets em que ela é solicitante, principal ou adicional, por filtro", async () => {
    expect(await contarTicketsDaPessoa(n1, ana)).toEqual({ todos: 6, abertos: 3, concluidos: 3 });

    const todos = await ticketsDaPessoa(n1, ana, { filtro: "todos" });
    expect(todos.total).toBe(6);
    expect(numeros(todos.itens)).toEqual(esperados("A1", "A2", "A3", "A4", "A5", "B1"));

    const abertos = await ticketsDaPessoa(n1, ana, { filtro: "abertos" });
    expect(abertos.total).toBe(3);
    expect(numeros(abertos.itens)).toEqual(esperados("A1", "A2", "B1")); // B1: Ana é adicional e está aguardando cliente

    const concluidos = await ticketsDaPessoa(n1, ana, { filtro: "concluidos" });
    expect(concluidos.total).toBe(3);
    expect(numeros(concluidos.itens)).toEqual(esperados("A3", "A4", "A5")); // resolvido e dois fechados
  });

  it("quem só aparece como solicitante adicional vê o ticket na ficha dela, e o principal também", async () => {
    const daBia = await ticketsDaPessoa(n1, bia, { filtro: "todos" });
    expect(numeros(daBia.itens)).toEqual(esperados("B1"));
    const deAna = await ticketsDaPessoa(n1, ana, { filtro: "todos" });
    expect(deAna.itens.find((t) => t.numero === nums.B1)?.solicitante.nome).toMatch(/^Bia ficha/);
  });

  it("não traz ticket de outra pessoa nem de outra empresa", async () => {
    const deCarlos = await ticketsDaPessoa(n1, carlos, { filtro: "todos" });
    expect(numeros(deCarlos.itens)).toEqual(esperados("C1"));
    const deAna = await ticketsDaPessoa(n1, ana, { filtro: "todos" });
    expect(deAna.itens.some((t) => t.numero === nums.C1)).toBe(false);
  });

  it("pessoa sem ticket: contagens zeradas e lista vazia", async () => {
    const nova = await pessoaCliente("Sem ticket", orgA);
    expect(await contarTicketsDaPessoa(n1, nova)).toEqual({ todos: 0, abertos: 0, concluidos: 0 });
    const r = await ticketsDaPessoa(n1, nova, { filtro: "abertos" });
    expect(r).toMatchObject({ total: 0, itens: [], pagina: 1, paginas: 1 });
  });

  it("o mais recentemente atualizado vem primeiro e cada linha traz o que a tabela mostra", async () => {
    const r = await ticketsDaPessoa(n1, ana, { filtro: "todos" });
    expect(r.itens[0].numero).toBe(nums.A2);
    const a1 = r.itens.find((t) => t.numero === nums.A1)!;
    expect(a1).toMatchObject({ status: "NOVO", urgencia: "URGENTE", responsavel: null });
    expect(a1.organizacao?.nomeFantasia).toMatch(/^Empresa ficha A/);
  });
});

describe("tickets da empresa", () => {
  it("conta e lista só os tickets da empresa, por filtro", async () => {
    expect(await contarTicketsDaEmpresa(n1, orgA)).toEqual({ todos: 6, abertos: 3, concluidos: 3 });
    expect(numeros((await ticketsDaEmpresa(n1, orgA, { filtro: "todos" })).itens)).toEqual(esperados("A1", "A2", "A3", "A4", "A5", "B1"));
    expect(numeros((await ticketsDaEmpresa(n1, orgA, { filtro: "abertos" })).itens)).toEqual(esperados("A1", "A2", "B1"));
    expect(numeros((await ticketsDaEmpresa(n1, orgA, { filtro: "concluidos" })).itens)).toEqual(esperados("A3", "A4", "A5"));
  });

  it("isolamento: a empresa B não vê ticket da A e a A não vê o da B", async () => {
    expect(numeros((await ticketsDaEmpresa(n1, orgB, { filtro: "todos" })).itens)).toEqual(esperados("C1"));
    expect((await ticketsDaEmpresa(n1, orgA, { filtro: "todos" })).itens.some((t) => t.numero === nums.C1)).toBe(false);
  });

  it("conta os tickets de cada pessoa da empresa (principal e adicional) e só da empresa", async () => {
    const daA = await contarTicketsPorPessoaDaEmpresa(n1, orgA);
    expect(daA.get(ana)).toBe(6); // cinco como principal e um como adicional no ticket da Bia
    expect(daA.get(bia)).toBe(1);
    expect(daA.has(carlos)).toBe(false);
    const daB = await contarTicketsPorPessoaDaEmpresa(n1, orgB);
    expect(daB.get(carlos)).toBe(1);
    expect(daB.has(ana)).toBe(false);
    expect((await contarTicketsPorPessoaDaEmpresa(n1, await empresa("Empresa ficha sem ninguém"))).size).toBe(0);
  });

  it("empresa sem ticket: vazia", async () => {
    const vazia = await empresa("Empresa ficha vazia");
    expect(await contarTicketsDaEmpresa(n1, vazia)).toEqual({ todos: 0, abertos: 0, concluidos: 0 });
    expect((await ticketsDaEmpresa(n1, vazia, { filtro: "todos" })).itens).toEqual([]);
  });

  it("pagina de ITENS_POR_PAGINA em ITENS_POR_PAGINA; página fora do limite cai na última e valor ruim na primeira", async () => {
    const org = await empresa("Empresa ficha paginada");
    const quem = await pessoaCliente("Cliente paginada", org);
    const total = ITENS_POR_PAGINA + 2;
    await banco.chamado.createMany({
      data: Array.from({ length: total }, (_, i) => ({ solicitanteId: quem, organizacaoId: org, equipeId: filaId, assunto: `Paginado ${i}`, descricao: "x", origem: "INTERNO" as const })),
    });
    const p1 = await ticketsDaEmpresa(n1, org, { filtro: "todos", pagina: 1 });
    expect(p1).toMatchObject({ total, pagina: 1, paginas: 2 });
    expect(p1.itens).toHaveLength(ITENS_POR_PAGINA);
    const p2 = await ticketsDaEmpresa(n1, org, { filtro: "todos", pagina: 2 });
    expect(p2.itens).toHaveLength(2);
    expect(numeros(p1.itens).some((n) => numeros(p2.itens).includes(n))).toBe(false);

    expect(await ticketsDaEmpresa(n1, org, { filtro: "todos", pagina: 99 })).toMatchObject({ pagina: 2 });
    expect(await ticketsDaEmpresa(n1, org, { filtro: "todos", pagina: 0 })).toMatchObject({ pagina: 1 });
    expect(await ticketsDaEmpresa(n1, org, { filtro: "todos", pagina: Number.NaN })).toMatchObject({ pagina: 1 });
    // Os mesmos tickets pela ficha da pessoa
    expect((await ticketsDaPessoa(n1, quem, { filtro: "abertos" })).total).toBe(total);
    expect((await ticketsDaPessoa(n1, quem, { filtro: "concluidos" })).total).toBe(0);
  });
});

describe("tickets do agente (aba Atendimentos, D-110)", () => {
  it("conta e lista só os tickets em que ele é o responsável, por filtro; os de outro agente e os sem agente ficam de fora", async () => {
    const atendente = await agenteComPerfil((await banco.perfilAcesso.findFirstOrThrow({ where: { nome: "Suporte – N1" } })).id, "Atendente ficha");
    const outro = await agenteComPerfil((await banco.perfilAcesso.findFirstOrThrow({ where: { nome: "Suporte – N1" } })).id, "Outro atendente ficha");
    for (const [rotulo, status, quem] of [
      ["G1", "EM_ATENDIMENTO", atendente.id],
      ["G2", "RESOLVIDO", atendente.id],
      ["G3", "AGUARDANDO_CLIENTE", atendente.id],
      ["G4", "EM_ATENDIMENTO", outro.id],
      ["G5", "NOVO", null],
    ] as const) {
      const id = await ticket(rotulo, ana, orgA, status);
      await banco.chamado.update({ where: { id }, data: { responsavelId: quem } });
    }
    expect(await contarTicketsDoAgente(n1, atendente.id)).toEqual({ todos: 3, abertos: 2, concluidos: 1 });
    expect(numeros((await ticketsDoAgente(n1, atendente.id, { filtro: "todos" })).itens)).toEqual(esperados("G1", "G2", "G3"));
    expect(numeros((await ticketsDoAgente(n1, atendente.id, { filtro: "abertos" })).itens)).toEqual(esperados("G1", "G3"));
    expect(numeros((await ticketsDoAgente(n1, atendente.id, { filtro: "concluidos" })).itens)).toEqual(esperados("G2"));
    expect(await contarTicketsDoAgente(n1, outro.id)).toEqual({ todos: 1, abertos: 1, concluidos: 0 });
    // Ser responsável não entra na aba Tickets dele (essa é a de solicitante).
    expect((await contarTicketsDaPessoa(n1, atendente.id)).todos).toBe(0);
  });
});

describe("permissão: só chamados.ver_todos", () => {
  it("agente sem a permissão e cliente são recusados em todas as leituras", async () => {
    for (const quem of [semVerTodos, cliente]) {
      await expect(contarTicketsDaPessoa(quem, ana)).rejects.toThrow(ErroPermissao);
      await expect(ticketsDaPessoa(quem, ana, { filtro: "todos" })).rejects.toThrow(ErroPermissao);
      await expect(contarTicketsDaEmpresa(quem, orgA)).rejects.toThrow(ErroPermissao);
      await expect(contarTicketsPorPessoaDaEmpresa(quem, orgA)).rejects.toThrow(ErroPermissao);
      await expect(ticketsDaEmpresa(quem, orgA, { filtro: "todos" })).rejects.toThrow(ErroPermissao);
      await expect(contarTicketsDoAgente(quem, n1.id)).rejects.toThrow(ErroPermissao);
      await expect(ticketsDoAgente(quem, n1.id, { filtro: "todos" })).rejects.toThrow(ErroPermissao);
    }
  });

  it("agente bloqueado também é recusado, na hora", async () => {
    const bloqueado = await agenteComPerfil((await banco.perfilAcesso.findFirstOrThrow({ where: { nome: "Suporte – N1" } })).id, "Agente bloqueado");
    await banco.pessoa.update({ where: { id: bloqueado.id }, data: { situacaoAcesso: "BLOQUEADA" } });
    // A sessão real relê a pessoa a cada pedido; aqui o autor já carregado passa a constar como bloqueado.
    await expect(ticketsDaEmpresa({ ...bloqueado, situacaoAcesso: "BLOQUEADA" }, orgA, { filtro: "todos" })).rejects.toThrow(ErroPermissao);
  });
});

describe("abertura com solicitantes adicionais (auditoria da fase 5, M1)", () => {
  it("quem só tem chamados.editar não acrescenta solicitante na abertura; com chamados.ver_todos acrescenta", async () => {
    const perfil = await banco.perfilAcesso.create({ data: { nome: `Só edita ${randomUUID()}`, tipo: "AGENTE", permissoes: { create: [{ chave: "chamados.editar" }] } } });
    const soEdita = await agenteComPerfil(perfil.id, "Agente só edita");
    const base = { solicitanteId: ana, organizacaoId: orgA, servicoId, descricao: "Descrição fictícia." };
    const antes = await banco.chamado.count({ where: { organizacaoId: orgA } });

    await expect(abrirChamado(soEdita, { ...base, assunto: `Ticket com adicional ${sufixo()}`, solicitantesAdicionaisIds: [bia] })).rejects.toThrow(ErroPermissao);
    expect(await banco.chamado.count({ where: { organizacaoId: orgA } })).toBe(antes); // a tentativa recusada não criou nada

    // sem solicitante adicional, o mesmo agente abre normalmente
    expect("id" in (await abrirChamado(soEdita, { ...base, assunto: `Ticket sem adicional ${sufixo()}` }))).toBe(true);

    // com as duas permissões, o solicitante adicional entra
    const r = await abrirChamado(n1, { ...base, assunto: `Ticket com adicional ${sufixo()}`, solicitantesAdicionaisIds: [bia] });
    if (!("id" in r)) throw new Error(JSON.stringify(r.erros));
    expect((await banco.chamadoSolicitante.findMany({ where: { chamadoId: r.id } })).map((x) => x.pessoaId)).toEqual([bia]);
  });
});
