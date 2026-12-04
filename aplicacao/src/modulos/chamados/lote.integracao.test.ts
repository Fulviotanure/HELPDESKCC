// Etapa 2, passo 8: ações em lote e exportação CSV (critérios 11 e 12).
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { banco } from "@/lib/banco";
import { ErroValidacao } from "@/lib/erros";
import { inicializarFabrica } from "@/modulos/acesso/inicializacao";
import { carregarPessoaLogada, type PessoaLogada } from "@/modulos/acesso/sessao";
import { ErroPermissao } from "@/modulos/permissoes/regras";
import { celulaCsv, executarEmLote, exportarCsv, MENSAGEM_VERSAO_LOTE } from "./lote";
import { abrirChamado, assumir, registrarNotaInterna } from "./servico";

let adm: PessoaLogada;
let n1: PessoaLogada;
let clienteId = "";
let servicoId = "";
let filaN2 = "";

async function agente(perfil: string, fila?: string) {
  const perfilId = (await banco.perfilAcesso.findUniqueOrThrow({ where: { nome: perfil } })).id;
  const equipe = fila ? await banco.equipe.findUniqueOrThrow({ where: { nome: fila } }) : null;
  const p = await banco.pessoa.create({
    data: {
      nome: `${perfil} ${randomUUID().slice(0, 4)}`,
      email: `ag-${randomUUID()}@conciliadorcontabil.com.br`,
      tipo: "AGENTE",
      perfilAcessoId: perfilId,
      situacaoAcesso: "ATIVA",
      ...(equipe ? { equipes: { create: { equipeId: equipe.id } } } : {}),
    },
  });
  return (await carregarPessoaLogada(p.id))!;
}

beforeAll(async () => {
  await inicializarFabrica(banco, undefined);
  adm = await agente("Administradores");
  n1 = await agente("Suporte – N1", "Suporte – N1");
  filaN2 = (await banco.equipe.findUniqueOrThrow({ where: { nome: "Suporte – N2" } })).id;
  const org = await banco.organizacao.findFirstOrThrow({ where: { tipo: "EMPRESA", excluidoEm: null, empresaDosAgentes: false } });
  clienteId = (
    await banco.pessoa.create({
      data: {
        nome: "Cliente Lote",
        email: `cl-${randomUUID()}@cliente.exemplo`,
        tipo: "CLIENTE",
        perfilAcessoId: (await banco.perfilAcesso.findUniqueOrThrow({ where: { nome: "Clientes" } })).id,
        situacaoAcesso: "ATIVA",
        vinculos: { create: { organizacaoId: org.id } },
      },
    })
  ).id;
  servicoId = (await banco.servico.create({ data: { nome: `Serviço lote ${randomUUID().slice(0, 6)}` } })).id;
});
afterAll(() => banco.$disconnect());

async function abrir(assunto = "Chamado para o teste de lote") {
  const r = await abrirChamado(n1, { solicitanteId: clienteId, servicoId, assunto, descricao: "x" });
  if (!("id" in r)) throw new Error(JSON.stringify(r.erros));
  return r;
}

describe("ações em lote (critério 11)", () => {
  it("aplica as regras por chamado e informa as falhas", async () => {
    const [a, b, c] = [await abrir(), await abrir(), await abrir()];
    await banco.chamado.update({ where: { id: c.id }, data: { status: "FECHADO", fechadoEm: new Date() } });
    const r = await executarEmLote(n1, [a.id, b.id, c.id], { tipo: "assumir" });
    expect(r.alterados).toBe(2);
    expect(r.falhas).toEqual([{ numero: c.numero, motivo: expect.stringMatching(/abertos/) }]);
    expect((await banco.chamado.findUniqueOrThrow({ where: { id: a.id } })).responsavelId).toBe(n1.id);

    const enc = await executarEmLote(n1, [a.id, b.id], { tipo: "encaminhar", destino: { equipeId: filaN2 } });
    expect(enc.alterados).toBe(2);
    expect((await banco.chamado.findUniqueOrThrow({ where: { id: b.id } })).equipeId).toBe(filaN2);
  });

  it("D-107: ticket alterado depois que a lista foi aberta fica de fora; os outros seguem (03/12/2026)", async () => {
    const [a, b] = [await abrir(), await abrir()];
    const versao = async (id: string) => (await banco.chamado.findUniqueOrThrow({ where: { id } })).versao;
    const lista = { [a.id]: await versao(a.id), [b.id]: await versao(b.id) }; // o que a tela mostrou
    await assumir(n1, b.id); // outra alteração em b nesse meio-tempo
    const equipeAntes = (await banco.chamado.findUniqueOrThrow({ where: { id: b.id } })).equipeId;

    const r = await executarEmLote(n1, [a.id, b.id], { tipo: "encaminhar", destino: { equipeId: filaN2 } }, lista);
    expect(r.alterados).toBe(1);
    expect(r.falhas).toEqual([{ numero: b.numero, motivo: MENSAGEM_VERSAO_LOTE }]);
    expect((await banco.chamado.findUniqueOrThrow({ where: { id: a.id } })).equipeId).toBe(filaN2);
    expect((await banco.chamado.findUniqueOrThrow({ where: { id: b.id } })).equipeId).toBe(equipeAntes);

    // Com a versão atual, passa.
    const deNovo = await executarEmLote(n1, [b.id], { tipo: "encaminhar", destino: { equipeId: filaN2 } }, { [b.id]: await versao(b.id) });
    expect(deNovo).toEqual({ alterados: 1, falhas: [] });
  });

  it("D-107: versões faltando ou inválidas recusam o lote inteiro sem alterar nada", async () => {
    const a = await abrir();
    const antes = await banco.chamado.findUniqueOrThrow({ where: { id: a.id } });
    for (const v of [{}, { [a.id]: -1 }, { [a.id]: 1.5 }, { [a.id]: "1" }, [antes.versao], null]) {
      await expect(executarEmLote(n1, [a.id], { tipo: "assumir" }, v)).rejects.toThrow(ErroValidacao);
    }
    expect((await banco.chamado.findUniqueOrThrow({ where: { id: a.id } })).versao).toBe(antes.versao);
  });

  it("recusa seleção vazia, inválida ou grande demais; sem chamados.editar não altera", async () => {
    await expect(executarEmLote(n1, [], { tipo: "assumir" })).rejects.toThrow(ErroValidacao);
    await expect(executarEmLote(n1, ["x'; DROP"], { tipo: "assumir" })).rejects.toThrow(ErroValidacao);
    await expect(executarEmLote(n1, Array.from({ length: 101 }, () => randomUUID()), { tipo: "assumir" })).rejects.toThrow(/No máximo/);
    const leitor = { ...n1, permissoes: new Set(["chamados.ver_todos"]) };
    await expect(executarEmLote(leitor, [randomUUID()], { tipo: "assumir" })).rejects.toThrow(ErroPermissao);
  });
});

describe("exportação CSV (critério 12)", () => {
  it("só com chamados.exportar; fórmula escapada; nota interna não sai", async () => {
    const perigoso = await abrir("=HYPERLINK(\"http://x\",\"clique\")");
    await registrarNotaInterna(n1, perigoso.id, "NOTA_SECRETA_DO_LOTE");
    await expect(exportarCsv(n1, [perigoso.id])).rejects.toThrow(ErroPermissao);
    const csv = await exportarCsv(adm, [perigoso.id]);
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv).toContain(`"'=HYPERLINK(""http://x"",""clique"")"`);
    expect(csv).not.toContain("NOTA_SECRETA_DO_LOTE");
    expect(csv).toContain(`"#${perigoso.numero}"`);
  });

  it("célula CSV: aspas dobradas e proteção para =, +, -, @", () => {
    expect(celulaCsv('a "b"')).toBe('"a ""b"""');
    for (const inicio of ["=", "+", "-", "@"]) expect(celulaCsv(`${inicio}1`)).toBe(`"'${inicio}1"`);
    expect(celulaCsv(null)).toBe('""');
  });
});
