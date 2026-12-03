// Retorno agendado ao cliente (fase 4, D-054 e D-070): regras no servidor, fila Agendamentos, sino e isolamento do portal.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { banco } from "@/lib/banco";
import { inicializarFabrica } from "@/modulos/acesso/inicializacao";
import { carregarPessoaLogada, type PessoaLogada } from "@/modulos/acesso/sessao";
import { completarCnpj } from "@/modulos/documentos/cnpj-cpf";
import { ErroPermissao } from "@/modulos/permissoes/regras";
import { avisosDeAgendamento, contarAgendamentos } from "./agendamento-leitura";
import { chamadoParaCliente, linhaDoTempoDoCliente } from "./cliente";
import { abrirChamado, agendarRetorno, alterarStatus, assumir, aprovarSolucao, encaminhar, MENSAGEM_VERSAO, responder } from "./servico";
import { listarChamadosDaVisao } from "./visoes/consulta";
import { VISOES_DE_FABRICA } from "./visoes/definicoes";
import { validarFiltro } from "./visoes/validacao";

const sufixo = () => randomUUID().slice(0, 6);
const daqui = (horas: number) => new Date(Date.now() + horas * 3_600_000);

let n1: PessoaLogada;
let n2: PessoaLogada;
let filaId = "";
let servicoId = "";
let orgId = "";
let clienteId = "";

async function agente(equipeId: string): Promise<PessoaLogada> {
  const perfil = await banco.perfilAcesso.findFirstOrThrow({ where: { nome: "Suporte – N1" } });
  const p = await banco.pessoa.create({
    data: {
      nome: `Agente agenda ${sufixo()}`,
      email: `ag-${randomUUID()}@conciliadorcontabil.com.br`,
      tipo: "AGENTE",
      perfilAcessoId: perfil.id,
      situacaoAcesso: "ATIVA",
      equipes: { create: { equipeId } },
    },
  });
  return (await carregarPessoaLogada(p.id))!;
}

/** Ticket aberto, assumido por `quem` (default n1), pronto para agendar. */
async function ticket(quem: PessoaLogada = n1, assumido = true) {
  const r = await abrirChamado(n1, {
    solicitanteId: clienteId,
    organizacaoId: orgId,
    servicoId,
    assunto: `Ticket da agenda ${sufixo()}`,
    descricao: "Descrição fictícia.",
    origem: "TELEFONE",
  });
  if (!("id" in r)) throw new Error(JSON.stringify(r.erros));
  if (assumido) await assumir(quem, r.id);
  return r;
}

const ler = (id: string) => banco.chamado.findUniqueOrThrow({ where: { id } });
const eventos = (id: string, evento: string) => banco.interacao.findMany({ where: { chamadoId: id, evento }, orderBy: { criadoEm: "asc" } });

beforeAll(async () => {
  await inicializarFabrica(banco, undefined);
  filaId = (await banco.equipe.findFirstOrThrow({ where: { nome: "Suporte – N1" } })).id;
  n1 = await agente(filaId);
  n2 = await agente(filaId);
  servicoId = (await banco.servico.create({ data: { nome: `Serviço agenda ${sufixo()}` } })).id;
  orgId = (
    await banco.organizacao.create({
      data: { tipo: "EMPRESA", nomeFantasia: `Empresa agenda ${sufixo()}`, razaoSocial: "Empresa Agenda Ltda", cnpjCpf: completarCnpj(String(Math.floor(Math.random() * 1e8)).padStart(8, "0") + "0001") },
    })
  ).id;
  clienteId = (
    await banco.pessoa.create({
      data: {
        nome: `Cliente agenda ${sufixo()}`,
        email: `cl-${randomUUID()}@cliente.exemplo`,
        tipo: "CLIENTE",
        perfilAcessoId: (await banco.perfilAcesso.findFirstOrThrow({ where: { nome: "Clientes" } })).id,
        situacaoAcesso: "ATIVA",
        vinculos: { create: { organizacaoId: orgId } },
      },
    })
  ).id;
});
afterAll(() => banco.$disconnect());

describe("agendar e retirar", () => {
  it("agenda, troca o horário e retira, com evento em cada passo", async () => {
    const c = await ticket();
    const primeiro = daqui(5);
    const { versao } = await agendarRetorno(n1, c.id, primeiro);
    expect((await ler(c.id)).agendadoPara?.getTime()).toBe(primeiro.getTime());
    expect(versao).toBeGreaterThan(1);
    const definido = (await eventos(c.id, "AGENDAMENTO_DEFINIDO"))[0];
    expect(definido).toMatchObject({ autorId: n1.id, tipo: "EVENTO", antes: null, depois: { agendadoPara: primeiro.toISOString() } });

    const segundo = daqui(30);
    await agendarRetorno(n1, c.id, segundo);
    const trocas = await eventos(c.id, "AGENDAMENTO_DEFINIDO");
    expect(trocas).toHaveLength(2);
    expect(trocas[1]).toMatchObject({ antes: { agendadoPara: primeiro.toISOString() }, depois: { agendadoPara: segundo.toISOString() } });

    // o mesmo horário de novo não mexe em nada
    const antes = await ler(c.id);
    expect((await agendarRetorno(n1, c.id, segundo)).versao).toBe(antes.versao);
    expect(await eventos(c.id, "AGENDAMENTO_DEFINIDO")).toHaveLength(2);

    await agendarRetorno(n1, c.id, null);
    expect((await ler(c.id)).agendadoPara).toBeNull();
    expect((await eventos(c.id, "AGENDAMENTO_REMOVIDO"))[0]).toMatchObject({ antes: { agendadoPara: segundo.toISOString() }, depois: { motivo: "retirado pelo agente" } });
    // retirar quando não há nada também não faz nada
    const depois = await ler(c.id);
    expect((await agendarRetorno(n1, c.id, null)).versao).toBe(depois.versao);
  });

  it("recusa sem agente, no passado, depois de um ano, ticket encerrado, sem permissão e com versão velha", async () => {
    const semAgente = await ticket(n1, false);
    await expect(agendarRetorno(n1, semAgente.id, daqui(5))).rejects.toThrow(/Defina o agente/);

    const c = await ticket();
    await expect(agendarRetorno(n1, c.id, daqui(-2))).rejects.toThrow(/ainda não passaram/);
    await expect(agendarRetorno(n1, c.id, daqui(24 * 400))).rejects.toThrow(/um ano/);
    await expect(agendarRetorno(n1, c.id, new Date(Number.NaN))).rejects.toThrow(/inválidas/);
    await expect(agendarRetorno({ ...n1, permissoes: new Set<string>() } as PessoaLogada, c.id, daqui(5))).rejects.toBeInstanceOf(ErroPermissao);
    await expect(agendarRetorno({ ...n1, permissoes: new Set(["chamados.editar"]) } as PessoaLogada, c.id, daqui(5))).rejects.toBeInstanceOf(ErroPermissao);
    await expect(agendarRetorno(n1, c.id, daqui(5), 99)).rejects.toThrow(MENSAGEM_VERSAO);
    await expect(agendarRetorno(n1, "nao-e-uuid", daqui(5))).rejects.toThrow(/não encontrado/);
    expect((await ler(c.id)).agendadoPara).toBeNull();

    const cancelado = await ticket();
    await assumir(n1, cancelado.id); // D-079: o status só muda com agente
    await alterarStatus(n1, cancelado.id, "CANCELADO", { motivo: "Cancelado no teste da agenda." });
    await expect(agendarRetorno(n1, cancelado.id, daqui(5))).rejects.toThrow(/Só ticket aberto/);
  });
});

describe("quando o agendamento acaba (D-070)", () => {
  it("responder ao cliente NÃO tira o agendamento", async () => {
    const c = await ticket();
    const quando = daqui(8);
    await agendarRetorno(n1, c.id, quando);
    await responder(n1, c.id, "Estou olhando o seu caso.");
    expect((await ler(c.id)).agendadoPara?.getTime()).toBe(quando.getTime());
    expect(await eventos(c.id, "AGENDAMENTO_REMOVIDO")).toHaveLength(0);
  });

  it("resolver, cancelar ou fechar tiram, com o motivo no histórico", async () => {
    const resolvido = await ticket();
    await agendarRetorno(n1, resolvido.id, daqui(8));
    await responder(n1, resolvido.id, "Pronto, resolvido.", "RESOLVER");
    expect((await ler(resolvido.id)).agendadoPara).toBeNull();
    expect((await eventos(resolvido.id, "AGENDAMENTO_REMOVIDO"))[0]).toMatchObject({ depois: { motivo: "ticket resolvido" } });

    const cancelado = await ticket();
    await agendarRetorno(n1, cancelado.id, daqui(8));
    await assumir(n1, cancelado.id); // D-079: o status só muda com agente
    await alterarStatus(n1, cancelado.id, "CANCELADO", { motivo: "Cancelado a pedido do cliente." });
    expect((await ler(cancelado.id)).agendadoPara).toBeNull();
    expect((await eventos(cancelado.id, "AGENDAMENTO_REMOVIDO"))[0]).toMatchObject({ depois: { motivo: "ticket cancelado" } });

    // fechado: o cliente aprova a solução; qualquer resquício do agendamento sai (aqui forçado direto no banco)
    const fechado = await ticket();
    await responder(n1, fechado.id, "Resolvido.", "RESOLVER");
    await banco.chamado.update({ where: { id: fechado.id }, data: { agendadoPara: daqui(8) } });
    await aprovarSolucao(clienteId, fechado.id, 10);
    expect((await ler(fechado.id)).agendadoPara).toBeNull();
    expect((await eventos(fechado.id, "AGENDAMENTO_REMOVIDO"))[0]).toMatchObject({ depois: { motivo: "ticket fechado" } });
  });

  it("encaminhar para outra pessoa mantém; encaminhar só para a fila (sem agente) tira", async () => {
    const c = await ticket();
    const quando = daqui(8);
    await agendarRetorno(n1, c.id, quando);
    await encaminhar(n1, c.id, { equipeId: filaId, responsavelId: n2.id });
    const comOutro = await ler(c.id);
    expect(comOutro.responsavelId).toBe(n2.id);
    expect(comOutro.agendadoPara?.getTime()).toBe(quando.getTime());

    await encaminhar(n1, c.id, { equipeId: filaId });
    const semAgente = await ler(c.id);
    expect(semAgente.responsavelId).toBeNull();
    expect(semAgente.agendadoPara).toBeNull();
    expect((await eventos(c.id, "AGENDAMENTO_REMOVIDO"))[0]).toMatchObject({ depois: { motivo: "ticket sem agente" } });
  });
});

describe("sino e fila Agendamentos", () => {
  it("o sino traz só os meus, abertos, de atrasados até o fim de amanhã, do mais antigo ao mais novo", async () => {
    const agente = await agente_(filaId);
    const atrasado = await ticket(agente);
    const hoje = await ticket(agente);
    const depoisDeAmanha = await ticket(agente);
    const doOutro = await ticket(n2);
    const resolvido = await ticket(agente);
    await banco.chamado.update({ where: { id: atrasado.id }, data: { agendadoPara: daqui(-3) } });
    await agendarRetorno(agente, hoje.id, daqui(1));
    await agendarRetorno(agente, depoisDeAmanha.id, daqui(24 * 4));
    await agendarRetorno(n2, doOutro.id, daqui(1));
    await agendarRetorno(agente, resolvido.id, daqui(2));
    await responder(agente, resolvido.id, "Resolvido.", "RESOLVER");

    const avisos = await avisosDeAgendamento(agente.id);
    expect(avisos.map((a) => a.numero)).toEqual([atrasado.numero, hoje.numero]);
    expect(avisos[0]).toMatchObject({ assunto: expect.stringContaining("Ticket da agenda"), empresa: expect.stringContaining("Empresa agenda") });
    // o contador conta também o que está mais adiante (a fila Agendamentos mostra todos os meus abertos)
    expect(await contarAgendamentos(agente.id)).toBe(3);
    expect((await avisosDeAgendamento(n2.id)).map((a) => a.numero)).toEqual([doOutro.numero]);
  });

  it("a visão de fábrica Agendamentos existe, tem filtro válido e lista só os meus, do mais próximo ao mais distante", async () => {
    const visao = await banco.visaoChamados.findFirstOrThrow({ where: { chaveFabrica: "agendamentos" } });
    expect(visao.colunas).toEqual(["numero", "assunto", "status", "responsavel", "agendadoPara"]);
    expect(validarFiltro(visao.filtros)).toHaveProperty("ok");
    // A migração escreveu a visão à mão; ela tem de ser igual à definição do código (auditoria da fase 5, B4).
    const definicao = VISOES_DE_FABRICA.find((v) => v.chave === "agendamentos")!;
    expect(visao).toMatchObject({ nome: definicao.nome, filtros: definicao.filtros, colunas: definicao.colunas, ordenarPor: definicao.ordenarPor, ordemDescendente: definicao.ordemDescendente, ordem: definicao.ordem });

    const agente = await agente_(filaId);
    const longe = await ticket(agente);
    const perto = await ticket(agente);
    const atrasado = await ticket(agente);
    const doOutro = await ticket(n2);
    const semAgendamento = await ticket(agente);
    await agendarRetorno(agente, longe.id, daqui(24 * 10));
    await agendarRetorno(agente, perto.id, daqui(2));
    await banco.chamado.update({ where: { id: atrasado.id }, data: { agendadoPara: daqui(-5) } });
    await agendarRetorno(n2, doOutro.id, daqui(2));

    const r = await listarChamadosDaVisao(agente, visao.id, {});
    const numeros = r!.itens.map((i) => i.numero);
    expect(numeros).toEqual([atrasado.numero, perto.numero, longe.numero]);
    expect(numeros).not.toContain(doOutro.numero);
    expect(numeros).not.toContain(semAgendamento.numero);
    expect(r!.itens[0].agendadoPara).toBeInstanceOf(Date);

    // D-081: agendado continua nas visões de status da lista de Tickets (aqui, no Todos do agente).
    const todos = await banco.visaoChamados.findFirstOrThrow({ where: { chaveFabrica: "todos" } });
    const daLista = (await listarChamadosDaVisao(agente, todos.id, {}))!.itens.map((i) => i.numero);
    for (const t of [atrasado, perto, longe, semAgendamento]) expect(daLista).toContain(t.numero);
  });
});

describe("o cliente não vê o agendamento", () => {
  it("nem na tela do chamado nem na conversa", async () => {
    const c = await ticket();
    const quando = daqui(8);
    await agendarRetorno(n1, c.id, quando);
    await agendarRetorno(n1, c.id, daqui(9));
    await agendarRetorno(n1, c.id, null);
    const lido = JSON.stringify(await chamadoParaCliente(clienteId, c.id));
    const conversa = JSON.stringify(await linhaDoTempoDoCliente(clienteId, c.id));
    for (const texto of [lido, conversa]) {
      expect(texto).not.toMatch(/agendadoPara|AGENDAMENTO|retorno agendado/i);
      expect(texto).not.toContain(quando.toISOString());
    }
  });
});

/** Agente novo e sem outros tickets, para os testes do sino e da fila (contagens exatas). */
async function agente_(equipeId: string) {
  return agente(equipeId);
}

describe("sino: limites (auditoria da fase 5, B8)", () => {
  it("muitos atrasados não escondem os retornos de hoje e de amanhã", async () => {
    const agente = await agente_(filaId);
    const comum = { solicitanteId: clienteId, organizacaoId: orgId, equipeId: filaId, responsavelId: agente.id, status: "EM_ATENDIMENTO" as const, descricao: "x", origem: "TELEFONE" as const };
    await banco.chamado.createMany({
      data: Array.from({ length: 25 }, (_, i) => ({ ...comum, assunto: `Atrasado do sino ${i} ${sufixo()}`, agendadoPara: daqui(-(i + 1)) })),
    });
    const amanha = await banco.chamado.create({ data: { ...comum, assunto: `Retorno de amanhã ${sufixo()}`, agendadoPara: daqui(20) } });

    const avisos = await avisosDeAgendamento(agente.id);
    expect(avisos.filter((a) => new Date(a.quando).getTime() <= Date.now())).toHaveLength(20); // os atrasados continuam limitados
    expect(avisos.map((a) => a.numero)).toContain(amanha.numero); // mas o de amanhã aparece
  });

  it("o fim de amanhã vai até 23:59:59 (um retorno às 23:59:30 ainda entra)", async () => {
    const { fimDeAmanha } = await import("./agendamento");
    const agora = new Date("2026-12-01T15:00:00.000Z"); // 12:00 em Brasília
    const ultimo = fimDeAmanha(agora);
    expect(ultimo.toISOString()).toBe("2026-12-03T02:59:59.999Z");
    expect(new Date("2026-12-03T02:59:30.000Z").getTime()).toBeLessThanOrEqual(ultimo.getTime());
  });
});
