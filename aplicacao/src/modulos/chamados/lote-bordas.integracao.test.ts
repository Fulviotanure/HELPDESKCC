// Testador independente (Etapa 2): bordas das ações em lote e do CSV (critérios 11, 12 e 13).
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { StatusChamado } from "@/generated/prisma/enums";
import { banco } from "@/lib/banco";
import { ErroValidacao } from "@/lib/erros";
import { inicializarFabrica } from "@/modulos/acesso/inicializacao";
import { carregarPessoaLogada, type PessoaLogada } from "@/modulos/acesso/sessao";
import { completarCnpj } from "@/modulos/documentos/cnpj-cpf";
import { ErroPermissao } from "@/modulos/permissoes/regras";
import { celulaCsv, executarEmLote, exportarCsv } from "./lote";
import { abrirChamado, assumir } from "./servico";

let adm: PessoaLogada;
let n1: PessoaLogada;
let n2: PessoaLogada;
let filaN2 = "";
let filaCS = "";
let clienteId = "";
let servicoId = "";
let perfilClientes = "";

async function agente(perfil: string, fila?: string) {
  const perfilId = (await banco.perfilAcesso.findUniqueOrThrow({ where: { nome: perfil } })).id;
  const equipe = fila ? await banco.equipe.findUniqueOrThrow({ where: { nome: fila } }) : null;
  const p = await banco.pessoa.create({
    data: {
      nome: `${perfil} lote ${randomUUID().slice(0, 4)}`,
      email: `ag-${randomUUID()}@conciliadorcontabil.com.br`,
      tipo: "AGENTE",
      perfilAcessoId: perfilId,
      situacaoAcesso: "ATIVA",
      ...(equipe ? { equipes: { create: { equipeId: equipe.id } } } : {}),
    },
  });
  return (await carregarPessoaLogada(p.id))!;
}

async function clienteDe(nome: string, nomeEmpresa: string) {
  const org = await banco.organizacao.create({
    data: {
      tipo: "EMPRESA",
      nomeFantasia: nomeEmpresa,
      razaoSocial: "Empresa CSV Ltda",
      cnpjCpf: completarCnpj(String(Math.floor(Math.random() * 1e8)).padStart(8, "0") + "0001"),
    },
  });
  return (
    await banco.pessoa.create({
      data: {
        nome,
        email: `cl-${randomUUID()}@cliente.exemplo`,
        tipo: "CLIENTE",
        perfilAcessoId: perfilClientes,
        situacaoAcesso: "ATIVA",
        vinculos: { create: { organizacaoId: org.id } },
      },
    })
  ).id;
}

beforeAll(async () => {
  await inicializarFabrica(banco, undefined);
  perfilClientes = (await banco.perfilAcesso.findUniqueOrThrow({ where: { nome: "Clientes" } })).id;
  adm = await agente("Administradores");
  n1 = await agente("Suporte – N1", "Suporte – N1");
  n2 = await agente("Suporte – N2", "Suporte – N2");
  filaN2 = (await banco.equipe.findUniqueOrThrow({ where: { nome: "Suporte – N2" } })).id;
  filaCS = (await banco.equipe.findUniqueOrThrow({ where: { nome: "CS" } })).id;
  clienteId = await clienteDe("Cliente Lote Bordas", `Empresa lote ${randomUUID().slice(0, 6)}`);
  servicoId = (await banco.servico.create({ data: { nome: `Serviço lote bordas ${randomUUID().slice(0, 6)}` } })).id;
});
afterAll(() => banco.$disconnect());

async function abrir(extra: Partial<Parameters<typeof abrirChamado>[1]> = {}) {
  const r = await abrirChamado(n1, { solicitanteId: clienteId, servicoId, assunto: "Chamado de lote do testador", descricao: "x", ...extra });
  if (!("id" in r)) throw new Error(JSON.stringify(r.erros));
  return r;
}
const ler = (id: string) => banco.chamado.findUniqueOrThrow({ where: { id } });

/** Separa um CSV com aspas (";" e quebras de linha dentro de aspas). */
function lerCsv(texto: string): string[][] {
  const linhas: string[][] = [];
  let linha: string[] = [];
  let campo = "";
  let aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const ch = texto[i];
    if (aspas) {
      if (ch === '"' && texto[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (ch === '"') aspas = false;
      else campo += ch;
    } else if (ch === '"') aspas = true;
    else if (ch === ";") {
      linha.push(campo);
      campo = "";
    } else if (ch === "\r" && texto[i + 1] === "\n") {
      linha.push(campo);
      linhas.push(linha);
      linha = [];
      campo = "";
      i++;
    } else campo += ch;
  }
  return linhas;
}

describe("ações em lote: bordas (critério 11)", () => {
  it("ids repetidos contam uma vez", async () => {
    const [a, b] = [await abrir(), await abrir()];
    const r = await executarEmLote(n1, [a.id, a.id, b.id, a.id], { tipo: "assumir" });
    expect(r).toEqual({ alterados: 2, falhas: [] });
    const s = await executarEmLote(n1, [a.id, a.id], { tipo: "status", status: "AGUARDANDO_CLIENTE" });
    expect(s.alterados).toBe(1);
    expect(await banco.interacao.count({ where: { chamadoId: a.id, evento: "STATUS_ALTERADO", depois: { path: ["status"], equals: "AGUARDANDO_CLIENTE" } } })).toBe(1);
  });

  it("ticket inexistente vira falha sem número; os outros seguem", async () => {
    const a = await abrir();
    const r = await executarEmLote(n1, [randomUUID(), a.id], { tipo: "assumir" });
    expect(r.alterados).toBe(1);
    expect(r.falhas).toEqual([{ numero: null, motivo: "Ticket não encontrado." }]);
  });

  it("resolver em lote: com responsável passa, sem responsável falha com o número", async () => {
    const [com, sem] = [await abrir(), await abrir()];
    await assumir(n1, com.id);
    const r = await executarEmLote(n1, [com.id, sem.id], { tipo: "status", status: "RESOLVIDO" });
    expect(r.alterados).toBe(1);
    expect(r.falhas).toEqual([{ numero: sem.numero, motivo: expect.stringMatching(/Assuma o ticket/) }]); // D-079
    expect((await ler(com.id)).status).toBe("RESOLVIDO");
  });

  it("D-117: Cancelado em lote é recusado em todos e nada muda", async () => {
    const [a, b] = [await abrir(), await abrir()];
    const r = await executarEmLote(n1, [a.id, b.id], { tipo: "status", status: "CANCELADO" as StatusChamado });
    expect(r.alterados).toBe(0);
    expect(r.falhas.map((f) => f.numero).sort()).toEqual([a.numero, b.numero].sort());
    expect((await ler(a.id)).status).toBe("NOVO");
  });

  it("transferir para pessoa que não é da fila: todos falham; para pessoa da fila: Novos da fila + aguardando agente", async () => {
    const [a, b] = [await abrir(), await abrir()];
    const errado = await executarEmLote(n1, [a.id, b.id], { tipo: "encaminhar", destino: { equipeId: filaCS, responsavelId: n2.id } });
    expect(errado.alterados).toBe(0);
    expect(errado.falhas).toHaveLength(2);
    const certo = await executarEmLote(n1, [a.id, b.id], { tipo: "encaminhar", destino: { equipeId: filaN2, responsavelId: n2.id } });
    expect(certo.alterados).toBe(2);
    const d = await ler(a.id);
    expect(d.responsavelId).toBe(n2.id);
    expect(d.equipeId).toBe(filaN2);
    expect(d.novoNaFilaDesde).not.toBeNull();
    expect(d.aguardandoAgenteDesde).not.toBeNull();
    expect(d.status).toBe("EM_ATENDIMENTO");
  });

  it("status desconhecido em lote: falha por ticket, sem derrubar", async () => {
    const a = await abrir();
    const r = await executarEmLote(n1, [a.id], { tipo: "status", status: "PERDIDO" as never });
    expect(r.alterados).toBe(0);
    expect(r.falhas[0].motivo).toMatch(/Status inválido/);
  });

  it("cliente e agente sem ver_todos não executam lote (critério 13)", async () => {
    const a = await abrir();
    const cliente = (await carregarPessoaLogada(clienteId))!;
    await expect(executarEmLote(cliente, [a.id], { tipo: "assumir" })).rejects.toThrow(ErroPermissao);
    const soEditar = { ...n1, permissoes: new Set(["chamados.editar"]) } as PessoaLogada;
    await expect(executarEmLote(soEditar, [a.id], { tipo: "assumir" })).rejects.toThrow(ErroPermissao);
    expect((await ler(a.id)).responsavelId).toBeNull();
  });
});

describe("exportação CSV: caracteres especiais (critério 12)", () => {
  it("';', aspas, quebra de linha, acentos e fórmulas em qualquer coluna ficam numa célula só e escapadas", async () => {
    const nomeCliente = '@SOMA(1;2) "Zé" da Conciliação\nSegunda linha';
    const nomeEmpresa = `=HYPERLINK("http://exemplo.invalido";"x") ${randomUUID().slice(0, 4)}`;
    const solicitanteId = await clienteDe(nomeCliente, nomeEmpresa);
    const a = await abrir({ solicitanteId, assunto: '-2+3; "Divergência" de saldo ação' });
    const b = await abrir({ solicitanteId, assunto: "+cmd|' /C calc'!A0 no extrato" });
    const csv = await exportarCsv(adm, [b.id, a.id, a.id]);
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv.endsWith("\r\n")).toBe(true);
    const linhas = lerCsv(csv.slice(1));
    expect(linhas).toHaveLength(3); // cabeçalho + 2 (o id repetido sai uma vez)
    for (const l of linhas) expect(l).toHaveLength(14);
    const [, la, lb] = linhas;
    expect(la[0]).toBe(`#${a.numero}`); // ordenado por número
    expect(la[1]).toBe(`'-2+3; "Divergência" de saldo ação`);
    expect(lb[1]).toBe(`'+cmd|' /C calc'!A0 no extrato`);
    expect(la[5]).toBe(`'${nomeCliente}`);
    expect(la[6]).toBe(`'${nomeEmpresa}`);
  });

  it("célula: tabulação e retorno no início também são protegidos; número e texto comum não mudam", () => {
    expect(celulaCsv("\t=1")).toBe(`"'\t=1"`);
    expect(celulaCsv("\r=1")).toBe(`"'\r=1"`);
    expect(celulaCsv(123)).toBe('"123"');
    expect(celulaCsv("Saldo 1-2")).toBe('"Saldo 1-2"');
    expect(celulaCsv("")).toBe('""');
    expect(celulaCsv(undefined)).toBe('""');
  });

  it("seleção vazia, inválida ou grande demais é recusada; cliente e sem ver_todos não exportam", async () => {
    await expect(exportarCsv(adm, [])).rejects.toThrow(ErroValidacao);
    await expect(exportarCsv(adm, "abc")).rejects.toThrow(ErroValidacao);
    await expect(exportarCsv(adm, [1, 2])).rejects.toThrow(ErroValidacao);
    await expect(exportarCsv(adm, Array.from({ length: 101 }, () => randomUUID()))).rejects.toThrow(/No máximo/);
    const cliente = (await carregarPessoaLogada(clienteId))!;
    await expect(exportarCsv(cliente, [randomUUID()])).rejects.toThrow(ErroPermissao);
    const soExportar = { ...adm, permissoes: new Set(["chamados.exportar"]) } as PessoaLogada;
    await expect(exportarCsv(soExportar, [randomUUID()])).rejects.toThrow(ErroPermissao);
  });

  it("ids que não existem só ficam de fora (cabeçalho apenas)", async () => {
    const csv = await exportarCsv(adm, [randomUUID()]);
    expect(lerCsv(csv.slice(1))).toHaveLength(1);
  });
});
