// Novo ticket pelo agente (D-119): só assunto e descrição; "como agente" (o próprio agente, interno) ou "para um cliente"
// (empresa e cliente dela). Sem serviço na abertura; entra em Novos na fila de entrada.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { banco } from "@/lib/banco";
import { inicializarFabrica } from "@/modulos/acesso/inicializacao";
import { carregarPessoaLogada, type PessoaLogada } from "@/modulos/acesso/sessao";
import { completarCnpj } from "@/modulos/documentos/cnpj-cpf";
import { FILA_DE_ENTRADA } from "@/modulos/permissoes/fabrica";
import { abrirChamado } from "./servico";

const sufixo = () => randomUUID().slice(0, 6);
let agente: PessoaLogada;
let orgA = "";
let orgB = "";
let clienteA = "";

async function empresa(): Promise<string> {
  return (
    await banco.organizacao.create({
      data: { tipo: "EMPRESA", nomeFantasia: `Empresa abertura ${sufixo()}`, razaoSocial: "Empresa Abertura Ltda", cnpjCpf: completarCnpj(String(Math.floor(Math.random() * 1e8)).padStart(8, "0") + "0001") },
    })
  ).id;
}

beforeAll(async () => {
  await inicializarFabrica(banco, undefined);
  const filaId = (await banco.equipe.findFirstOrThrow({ where: { nome: "Suporte – N1" } })).id;
  const p = await banco.pessoa.create({
    data: {
      nome: `Agente abertura ${sufixo()}`,
      email: `ag-${randomUUID()}@conciliadorcontabil.com.br`,
      tipo: "AGENTE",
      perfilAcessoId: (await banco.perfilAcesso.findFirstOrThrow({ where: { nome: "Suporte – N1" } })).id,
      situacaoAcesso: "ATIVA",
      equipes: { create: { equipeId: filaId } },
    },
  });
  agente = (await carregarPessoaLogada(p.id))!;
  orgA = await empresa();
  orgB = await empresa();
  clienteA = (
    await banco.pessoa.create({
      data: {
        nome: `Cliente abertura ${sufixo()}`,
        email: `cl-${randomUUID()}@cliente.exemplo`,
        tipo: "CLIENTE",
        perfilAcessoId: (await banco.perfilAcesso.findFirstOrThrow({ where: { nome: "Clientes" } })).id,
        situacaoAcesso: "ATIVA",
        vinculos: { create: { organizacaoId: orgA } },
      },
    })
  ).id;
});
afterAll(() => banco.$disconnect());

describe("abertura só com assunto e descrição (D-119)", () => {
  it("como agente: o solicitante é quem está logado, ticket interno, sem serviço, em Novos na fila de entrada", async () => {
    const r = await abrirChamado(agente, { paraMim: true, solicitanteId: clienteA, assunto: `Pedido interno ${sufixo()}`, descricao: "Descrição fictícia." });
    if (!("id" in r)) throw new Error(JSON.stringify(r.erros));
    const c = await banco.chamado.findUniqueOrThrow({ where: { id: r.id }, include: { equipe: true } });
    expect(c).toMatchObject({ solicitanteId: agente.id, interno: true, servicoId: null, status: "NOVO", responsavelId: null, origem: "INTERNO" });
    expect(c.equipe.nome).toBe(FILA_DE_ENTRADA);
  });

  it("para um cliente: empresa e cliente dela; sem serviço; cliente de outra empresa é recusado", async () => {
    const r = await abrirChamado(agente, { solicitanteId: clienteA, organizacaoId: orgA, assunto: `Pedido do cliente ${sufixo()}`, descricao: "Descrição fictícia." });
    if (!("id" in r)) throw new Error(JSON.stringify(r.erros));
    expect(await banco.chamado.findUniqueOrThrow({ where: { id: r.id } })).toMatchObject({ solicitanteId: clienteA, organizacaoId: orgA, interno: false, servicoId: null, status: "NOVO" });
    const errado = await abrirChamado(agente, { solicitanteId: clienteA, organizacaoId: orgB, assunto: `Pedido do cliente ${sufixo()}`, descricao: "Descrição fictícia." });
    expect(errado).toMatchObject({ erros: { organizacaoId: expect.stringMatching(/não está vinculado/) } });
  });

  it("serviço, se vier, ainda passa pelas regras do catálogo", async () => {
    const r = await abrirChamado(agente, { solicitanteId: clienteA, organizacaoId: orgA, servicoId: randomUUID(), assunto: `Pedido do cliente ${sufixo()}`, descricao: "Descrição." });
    expect(r).toMatchObject({ erros: { servicoId: expect.any(String) } });
  });
});
