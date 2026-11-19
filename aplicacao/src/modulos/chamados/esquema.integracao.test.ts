// Etapa 2, passo 1: proteções do esquema (gatilhos, restrições, numeração) e configuração de fábrica.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { banco } from "@/lib/banco";
import { inicializarFabrica } from "@/modulos/acesso/inicializacao";
import { EQUIPES_DE_FABRICA, FILA_DE_ENTRADA } from "@/modulos/permissoes/fabrica";
import { VISOES_DE_FABRICA } from "./visoes/definicoes";

let filaEntradaId = "";
let agenteId = "";
let clienteId = "";

beforeAll(async () => {
  await inicializarFabrica(banco, undefined);
  filaEntradaId = (await banco.equipe.findUniqueOrThrow({ where: { nome: FILA_DE_ENTRADA } })).id;
  const n1 = await banco.perfilAcesso.findUniqueOrThrow({ where: { nome: "Suporte – N1" } });
  const clientes = await banco.perfilAcesso.findUniqueOrThrow({ where: { nome: "Clientes" } });
  agenteId = (
    await banco.pessoa.create({
      data: { nome: "Agente", email: `ag-${randomUUID()}@conciliadorcontabil.com.br`, tipo: "AGENTE", perfilAcessoId: n1.id, situacaoAcesso: "ATIVA" },
    })
  ).id;
  clienteId = (
    await banco.pessoa.create({
      data: { nome: "Cliente", email: `cl-${randomUUID()}@cliente.exemplo`, tipo: "CLIENTE", perfilAcessoId: clientes.id, situacaoAcesso: "ATIVA" },
    })
  ).id;
});
afterAll(() => banco.$disconnect());

const novoChamado = (assunto = "Assunto de teste válido") =>
  banco.chamado.create({
    data: { solicitanteId: clienteId, equipeId: filaEntradaId, assunto, descricao: "Descrição.", origem: "TELEFONE" },
  });

describe("chamado", () => {
  it("número sequencial e único mesmo com aberturas simultâneas", async () => {
    const criados = await Promise.all(Array.from({ length: 10 }, () => novoChamado()));
    const numeros = criados.map((c) => c.numero);
    expect(new Set(numeros).size).toBe(10);
    expect(numeros.every((n) => Number.isInteger(n) && n > 0)).toBe(true);
  });

  it("assunto fora de 10 a 150 caracteres é recusado pelo banco", async () => {
    await expect(novoChamado("curto")).rejects.toThrow();
    await expect(novoChamado("x".repeat(151))).rejects.toThrow();
  });
});

describe("linha do tempo protegida no banco (critério 7)", () => {
  it("evento e mensagem pública não mudam nem são apagados", async () => {
    const c = await novoChamado();
    const evento = await banco.interacao.create({ data: { chamadoId: c.id, tipo: "EVENTO", evento: "CHAMADO_ABERTO" } });
    const mensagem = await banco.interacao.create({
      data: { chamadoId: c.id, tipo: "MENSAGEM_PUBLICA", autorId: agenteId, texto: "Olá" },
    });
    await expect(banco.interacao.update({ where: { id: evento.id }, data: { evento: "OUTRO" } })).rejects.toThrow();
    await expect(banco.interacao.update({ where: { id: mensagem.id }, data: { texto: "Alterado" } })).rejects.toThrow();
    await expect(banco.interacao.delete({ where: { id: mensagem.id } })).rejects.toThrow();
  });

  it("nota interna: só o texto muda; não é apagada; versão anterior é imutável", async () => {
    const c = await novoChamado();
    const nota = await banco.interacao.create({ data: { chamadoId: c.id, tipo: "NOTA_INTERNA", autorId: agenteId, texto: "v1" } });
    await expect(banco.interacao.update({ where: { id: nota.id }, data: { texto: "v2", editadoEm: new Date() } })).resolves.toBeTruthy();
    await expect(banco.interacao.update({ where: { id: nota.id }, data: { tipo: "MENSAGEM_PUBLICA" } })).rejects.toThrow();
    await expect(banco.interacao.update({ where: { id: nota.id }, data: { autorId: clienteId } })).rejects.toThrow();
    await expect(banco.interacao.delete({ where: { id: nota.id } })).rejects.toThrow();

    const versao = await banco.interacaoVersao.create({ data: { interacaoId: nota.id, textoAnterior: "v1", editadoPorId: agenteId } });
    await expect(banco.interacaoVersao.update({ where: { id: versao.id }, data: { textoAnterior: "x" } })).rejects.toThrow();
    await expect(banco.interacaoVersao.delete({ where: { id: versao.id } })).rejects.toThrow();
  });

  it("mensagem sem autor ou evento sem código é recusado", async () => {
    const c = await novoChamado();
    await expect(banco.interacao.create({ data: { chamadoId: c.id, tipo: "MENSAGEM_PUBLICA", texto: "x" } })).rejects.toThrow();
    await expect(banco.interacao.create({ data: { chamadoId: c.id, tipo: "EVENTO" } })).rejects.toThrow();
  });

  it("tag só minúscula", async () => {
    await expect(banco.tag.create({ data: { nome: `Maiuscula-${randomUUID()}` } })).rejects.toThrow();
  });
});

describe("configuração de fábrica da Etapa 2", () => {
  it("visões de fábrica existem, uma por chave", async () => {
    const visoes = await banco.visaoChamados.findMany({ where: { chaveFabrica: { not: null } } });
    expect(visoes.map((v) => v.chaveFabrica).sort()).toEqual(VISOES_DE_FABRICA.map((v) => v.chave).sort());
  });

  it("filas visíveis e permissões de fábrica (D-038)", async () => {
    const perfil = (nome: string) =>
      banco.perfilAcesso.findUniqueOrThrow({
        where: { nome },
        include: { filas: { include: { equipe: true } }, permissoes: true },
      });
    const n1 = await perfil("Suporte – N1");
    expect(n1.filas.map((f) => f.equipe.nome)).toEqual(["Suporte – N1"]);
    expect(n1.permissoes.map((p) => p.chave)).toContain("chamados.ver_todos");
    const n2 = await perfil("Suporte – N2");
    expect(n2.filas.map((f) => f.equipe.nome)).toEqual(expect.arrayContaining([...EQUIPES_DE_FABRICA]));
    expect((await perfil("CS")).filas.map((f) => f.equipe.nome)).toEqual(["CS"]);
    const adm = await perfil("Administradores");
    expect(adm.permissoes.map((p) => p.chave)).toEqual(expect.arrayContaining(["visoes.gerenciar", "chamados.exportar"]));
  });
});
